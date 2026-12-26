import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import { attachRelay } from "./relay";

let server: Server;
let base: string;
let open: WebSocket[];

beforeEach(async () => {
  server = createServer();
  attachRelay(server);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  open = [];
});
afterEach(() => {
  for (const socket of open) socket.terminate();
  server.close();
});

/** Connects and remembers everything received, so tests can wait for it. */
function connect(query: string, origin = `http://${base}`) {
  const socket = new WebSocket(`ws://${base}/controllers?${query}`, { origin });
  open.push(socket);
  const messages: any[] = [];
  socket.on("message", (raw) => messages.push(JSON.parse(raw.toString())));
  const closed = new Promise<number>((done) => socket.on("close", done));
  const opened = new Promise<void>((done) => socket.on("open", () => done()));
  const next = (match: (message: any) => boolean) =>
    expect.poll(() => messages.find(match)).toBeTruthy().then(() => messages.find(match));
  return { socket, messages, closed, opened, next };
}

const phoneQuery = async (game: ReturnType<typeof connect>, player: number) => {
  const status = await game.next((m) => m.type === "status");
  return new URL(status.players[player].url).search.slice(1);
};
const push = { thrust: { x: 0, y: 1 }, look: { x: 0, y: 0 } };

test("passes a phone's sticks to the game, as the right player", async () => {
  const game = connect("role=game");
  const phone = connect(await phoneQuery(game, 1));
  await phone.opened;
  phone.socket.send("not json"); // must not break anything
  phone.socket.send(JSON.stringify(push));
  const message = await game.next((m) => m.type === "sticks");
  expect(message).toEqual({ type: "sticks", player: 1, sticks: push });
});

test("turns away a phone with the wrong code", async () => {
  expect(await connect("player=1&code=guess").closed).toBe(4001);
  expect(await connect("player=1").closed).toBe(4001);
  expect(await connect("player=9").closed).toBe(4001);
});

test("does not give the codes to another website", async () => {
  const spy = connect("role=game", "http://example.com");
  expect(await spy.closed).toBe(4001);
  expect(spy.messages).toEqual([]);
});

test("a second scan replaces the first phone, and leaving is reported", async () => {
  const game = connect("role=game");
  const query = await phoneQuery(game, 0);
  const first = connect(query);
  await first.opened;
  const second = connect(query);
  expect(await first.closed).toBe(4002);

  second.socket.close();
  await expect.poll(() => game.messages.at(-1).players?.[0].connected).toBe(false);
});
