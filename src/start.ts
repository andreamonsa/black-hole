import { Vector3 } from "three";
import type { Body } from "./gravity";
import type { Moving } from "./movement";

/**
 * Two starting places side by side around `center`, both orbiting `body`.
 * They are exactly equally far from it, so neither player has an advantage.
 */
export function sideBySideStart(
  center: Vector3,
  body: Body,
  gap: number,
): [Moving, Moving] {
  const up = new Vector3(0, 1, 0);
  // Sideways, seen from the ships: at a right angle to the planet's direction.
  const sideways = up
    .clone()
    .cross(body.position.clone().sub(center))
    .normalize();

  const startAt = (offset: number): Moving => {
    const position = center.clone().addScaledVector(sideways, offset);
    const toBody = body.position.clone().sub(position);
    // The speed that gives a circular orbit: sqrt(gm / distance).
    const speed = Math.sqrt(body.gm / toBody.length());
    const velocity = up.clone().cross(toBody).normalize().multiplyScalar(speed);
    return { position, velocity };
  };

  // `sideways` points to the ships' left, so +gap/2 is the left-hand ship.
  return [startAt(gap / 2), startAt(-gap / 2)];
}
