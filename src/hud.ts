import type { Match } from "./match";

/** Everything written on top of the 3D picture. It only shows; it decides nothing. */

export const PLAYER_COLORS = ["#6cb2ff", "#ff8a3c"]; // same as in index.html
const LOW_FUEL = 0.2;

const byId = (id: string) => document.getElementById(id)!;

/** Only touches the page when the text really changed: that's slow work. */
function setText(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

/** Plays an animation from the beginning, even if it was still running. */
function replay(element: HTMLElement, name: string) {
  element.classList.remove(name);
  void element.offsetWidth; // makes the browser notice that it was gone
  element.classList.add(name);
}

const lastFuel = [1, 1];
const lastCrashes = [0, 0];

export function showLobby(visible: boolean) {
  document.body.classList.toggle("lobby", visible);
}

export function showScore({ scores, level }: Match) {
  setText(byId("score-1"), String(scores[0]));
  setText(byId("score-2"), String(scores[1]));
  setText(byId("level"), `Level ${level}`);
}

export function showMessage(text: string) {
  const element = byId("message");
  setText(element, text);
  element.classList.toggle("count", /^\d$/.test(text)); // the 3-2-1 is huge
}

export function showPlayer(
  i: number,
  { fuel, notice, crashes }: { fuel: number; notice: string; crashes: number },
) {
  const capsule = byId(`fuel-${i + 1}`);
  const percent = `${Math.round(fuel * 100)}%`;
  const label = capsule.querySelector("span")!;
  if (label.textContent !== percent) {
    label.textContent = percent;
    capsule.querySelector("b")!.style.width = percent;
    capsule.classList.toggle("low", fuel < LOW_FUEL);
  }
  if (fuel > lastFuel[i]) replay(capsule, "refilled");
  if (crashes > lastCrashes[i]) replay(byId(`flash-${i + 1}`), "on");
  lastFuel[i] = fuel;
  lastCrashes[i] = crashes;
  setText(byId(`notice-${i + 1}`), notice);
}
