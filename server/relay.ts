import { randomBytes } from "node:crypto";
import type { IncomingMessage, Server } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { WebSocket, WebSocketServer } from "ws";
import { parseSticks } from "../src/stick.ts";

const PLAYERS = 2;
const SILENCE_LIMIT = 3000; // ms without a message before we drop a phone

/** Reasons for closing that tell a phone not to try again by itself. */
const WRONG_CODE = 4001;
const REPLACED = 4002;

/**
 * Passes stick positions from the phones to the game.
 * Web pages can't receive connections, so both sides connect to this instead.
 */
export function attachRelay(httpServer: Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const games = new Set<WebSocket>();
  const phones: (WebSocket | null)[] = Array(PLAYERS).fill(null);
  // One secret per player, only shown in the QR code. Without it, anyone on
  // the same Wi-Fi could steer your ship.
  const codes = phones.map(() => randomBytes(8).toString("hex"));

  const tellGames = (message: object) => {
    for (const game of games) game.send(JSON.stringify(message));
  };
  const tellStatus = () => {
    if (httpServer.listening) tellGames(status()); // not while shutting down
  };

  const status = () => {
    const { port } = httpServer.address() as AddressInfo;
    const base = `http://${wifiAddress()}:${port}/controller.html`;
    return {
      type: "status",
      players: codes.map((code, i) => ({
        connected: phones[i] !== null,
        url: `${base}?player=${i + 1}&code=${code}`,
      })),
    };
  };

  function addGame(socket: WebSocket) {
    games.add(socket);
    socket.on("close", () => games.delete(socket));
    socket.send(JSON.stringify(status()));
  }

  function addPhone(socket: WebSocket, player: number) {
    phones[player]?.close(REPLACED, "Another phone took over");
    phones[player] = socket;
    tellStatus();

    // A phone that leaves the Wi-Fi doesn't say goodbye; it just goes quiet.
    const hangUp = () => socket.terminate();
    let silence = setTimeout(hangUp, SILENCE_LIMIT);

    socket.on("message", (raw) => {
      clearTimeout(silence);
      silence = setTimeout(hangUp, SILENCE_LIMIT);
      if (phones[player] !== socket) return;

      const message = parseJson(raw.toString());
      if (typeof message?.ping === "number") {
        socket.send(JSON.stringify({ pong: message.ping }));
        return;
      }
      const sticks = parseSticks(message);
      if (sticks) tellGames({ type: "sticks", player, sticks });
    });

    socket.on("close", () => {
      clearTimeout(silence);
      if (phones[player] !== socket) return; // already replaced
      phones[player] = null;
      tellStatus();
    });
  }

  httpServer.on("upgrade", (request: IncomingMessage, socket, head) => {
    const url = new URL(request.url ?? "/", "http://relay");
    if (url.pathname !== "/controllers") return; // Vite's own live reload

    wss.handleUpgrade(request, socket, head, (ws) => {
      ws.on("error", () => ws.terminate());
      if (url.searchParams.get("role") === "game") {
        // The game is told the secret codes, so it must be a page on this Mac.
        if (isLocalGame(request)) addGame(ws);
        else ws.close(WRONG_CODE, "The game must run on localhost");
        return;
      }
      const player = Number(url.searchParams.get("player")) - 1;
      const code = url.searchParams.get("code");
      if (codes[player] !== undefined && codes[player] === code) addPhone(ws, player);
      else ws.close(WRONG_CODE, "Wrong code");
    });
  });
}

/** From this Mac, and from our own page rather than some other website. */
function isLocalGame(request: IncomingMessage): boolean {
  const from = request.socket.remoteAddress ?? "";
  const { origin = "", host } = request.headers;
  const sameMac = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(from);
  return sameMac && origin === `http://${host}` && /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(origin);
}

function parseJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The Mac's address on the local network, such as 192.168.1.20. */
function wifiAddress(): string {
  const networks = Object.entries(networkInterfaces())
    .filter(([name]) => name.startsWith("en")) // Wi-Fi or cable, not a VPN
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [, addresses = []] of networks) {
    const found = addresses.find((a) => a.family === "IPv4" && !a.internal);
    if (found) return found.address;
  }
  return "localhost"; // not on a network: only the keyboard will work
}
