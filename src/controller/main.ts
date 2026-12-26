import type { Sticks } from "../stick";
import { TouchStick } from "./touchStick";

const SEND_EVERY = 16; // ms, about 60 times a second
const PING_EVERY = 1000;
const NO_ANSWER = 3000; // ms before we assume the connection is dead

const query = new URLSearchParams(location.search);
const player = query.get("player") === "2" ? 2 : 1;
document.documentElement.style.setProperty(
  "--player",
  player === 1 ? "#6cb2ff" : "#ff8a3c", // same colours as the ships' flames
);

const statusText = document.querySelector<HTMLElement>("#status")!;
const showStatus = (text: string) => {
  statusText.innerHTML = `<b>Player ${player}</b> · `;
  statusText.append(text);
};

// ---- Touch ----

const thrust = new TouchStick(document.querySelector("#thrust-stick")!);
const look = new TouchStick(document.querySelector("#look-stick")!);

// Where the thumb FIRST lands picks the stick. It keeps that stick even if it
// then slides across the middle.
window.addEventListener("pointerdown", (event) => {
  const stick = event.clientX < window.innerWidth / 2 ? thrust : look;
  stick.press(event);
});
for (const stick of [thrust, look]) {
  window.addEventListener("pointermove", (event) => stick.drag(event));
  window.addEventListener("pointerup", (event) => stick.lift(event));
  window.addEventListener("pointercancel", (event) => stick.lift(event));
  document.addEventListener("visibilitychange", () => stick.release());
}
// Safari ignores some of the CSS rules, so also refuse its gestures here.
for (const gesture of ["touchstart", "touchmove", "gesturestart"]) {
  document.addEventListener(gesture, (event) => event.preventDefault(), {
    passive: false,
  });
}

// ---- Connection ----

let socket: WebSocket;
let lastAnswer = 0;
let stopped = false;

function connect() {
  showStatus("Connecting…");
  const current = new WebSocket(`ws://${location.host}/controllers${location.search}`);
  socket = current;
  lastAnswer = performance.now();

  current.addEventListener("message", (event) => {
    if (current !== socket) return;
    const { pong } = JSON.parse(event.data);
    lastAnswer = performance.now();
    showStatus(`Connected · ${Math.round(lastAnswer - pong)} ms`);
  });
  current.addEventListener("close", (event) => {
    if (current !== socket) return;
    if (event.code === 4001 || event.code === 4002) {
      stopped = true;
      showStatus(
        event.code === 4001
          ? "Scan the QR code on the Mac again"
          : "Another phone took over",
      );
      return;
    }
    showStatus("Reconnecting…");
    setTimeout(connect, 1000);
  });
}
connect();

// Always send the full position, even when nothing changed. That way a lost
// message repairs itself, and silence can only mean "disconnected".
setInterval(() => {
  if (socket.readyState !== WebSocket.OPEN) return;
  // Slow network: skip this one instead of queueing up old positions.
  if (socket.bufferedAmount > 0) return;
  const sticks: Sticks = { thrust: thrust.value, look: look.value };
  socket.send(JSON.stringify(sticks));
}, SEND_EVERY);

setInterval(() => {
  if (stopped) return;
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ ping: performance.now() }));
  }
  if (performance.now() - lastAnswer > NO_ANSWER) {
    const dead = socket;
    connect(); // replaces `socket`, so the dead one is ignored from now on
    dead.close();
  }
}, PING_EVERY);
