/**
 * One stick, as two numbers from -1 to 1.
 * The iPhone will send the same numbers later, so the rest of the game won't
 * need to know which device they came from.
 */
export interface Stick {
  x: number; // -1 = left, 1 = right
  y: number; // -1 = down/back, 1 = up/forward
}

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

/** Right stick: where to look. */
export function readLook(): Stick {
  return { x: axis("ArrowLeft", "ArrowRight"), y: axis("ArrowDown", "ArrowUp") };
}

/** Left stick: where to push the ship. */
export function readThrust(): Stick {
  return { x: axis("KeyA", "KeyD"), y: axis("KeyS", "KeyW") };
}
