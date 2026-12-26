import type { Controls, Stick } from "./stick";

const pressed = new Set<string>();
window.addEventListener("keydown", (event) => {
  if (event.code.startsWith("Arrow")) event.preventDefault();
  pressed.add(event.code);
});
window.addEventListener("keyup", (event) => pressed.delete(event.code));
// If the window loses focus we never hear the keyup, so let go of everything.
window.addEventListener("blur", () => pressed.clear());

const axis = (negative: string, positive: string) =>
  Number(pressed.has(positive)) - Number(pressed.has(negative));

/** A stick made of four keys, listed as up, left, down, right. */
const keyStick =
  (up: string, left: string, down: string, right: string) => (): Stick => ({
    x: axis(left, right),
    y: axis(down, up),
  });

// Player 1 gets the left half of the keyboard, player 2 the right half.
export const player1Keys: Controls = {
  thrust: keyStick("KeyW", "KeyA", "KeyS", "KeyD"),
  look: keyStick("KeyT", "KeyF", "KeyG", "KeyH"),
};
export const player2Keys: Controls = {
  thrust: keyStick("KeyI", "KeyJ", "KeyK", "KeyL"),
  look: keyStick("ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"),
};
