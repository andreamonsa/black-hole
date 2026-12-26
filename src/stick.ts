/** One stick, as two numbers from -1 to 1. Together never longer than 1. */
export interface Stick {
  x: number; // -1 = left, 1 = right
  y: number; // -1 = down/back, 1 = up/forward
}

/** The positions of both sticks: this is the message a phone sends. */
export interface Sticks {
  thrust: Stick; // left stick: where to push the ship
  look: Stick; // right stick: where to look
}

/** Anything a player can steer with: the keyboard or a phone. */
export interface Controls {
  thrust(): Stick;
  look(): Stick;
}

export const RELEASED: Stick = { x: 0, y: 0 };

/** Shortens an arrow longer than 1 to exactly 1, keeping its direction. */
function limit(stick: Stick): Stick {
  const length = Math.hypot(stick.x, stick.y);
  return length > 1 ? { x: stick.x / length, y: stick.y / length } : stick;
}

/** Turns "the thumb slid this many pixels" into a stick position. */
export function stickFromDrag(dx: number, dy: number, radius: number): Stick {
  // Screens count y downwards, but pushing up should mean forward: flip it.
  return limit({ x: dx / radius, y: -dy / radius });
}

/**
 * Checks a message from the network. Never trust those: a bug or a stranger
 * could send anything, and one NaN would make a ship vanish for good.
 */
export function parseSticks(data: unknown): Sticks | null {
  const { thrust, look } = (data ?? {}) as Partial<Record<string, unknown>>;
  if (!isStick(thrust) || !isStick(look)) return null;
  return { thrust: limit(thrust), look: limit(look) };
}

function isStick(value: unknown): value is Stick {
  const { x, y } = (value ?? {}) as Partial<Stick>;
  return Number.isFinite(x) && Number.isFinite(y);
}
