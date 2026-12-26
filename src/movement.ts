import { Vector3, type Quaternion } from "three";
import { gravityAt, type Body } from "./gravity";
import type { Stick } from "./keyboard";

const ENGINE_POWER = 12; // acceleration at full thrust
const SHIP_RADIUS = 1.5;

/** What a moving object carries from one frame to the next. */
export interface Moving {
  position: Vector3;
  velocity: Vector3;
}

/** The engine's acceleration, for a ship facing `facing`. */
export function thrustFrom(stick: Stick, facing: Quaternion): Vector3 {
  return new Vector3(stick.x, 0, -stick.y) // forward is -Z
    .clampLength(0, 1) // or W + D together would push 1.4 times harder
    .applyQuaternion(facing) // from "ship's forward" to a direction in space
    .multiplyScalar(ENGINE_POWER);
}

/** Has the ship touched the surface of a planet? */
export function hasCrashed(
  ship: Moving,
  planets: { position: Vector3; radius: number }[],
): boolean {
  return planets.some(
    (planet) =>
      ship.position.distanceTo(planet.position) < planet.radius + SHIP_RADIUS,
  );
}

/** Moves `ship` by `dt` seconds under every body's pull and its own engine. */
export function move(ship: Moving, bodies: Body[], thrust: Vector3, dt: number) {
  // Acceleration changes the velocity. Pulls simply add up, so we work them
  // all out at the ship's current position and add each one.
  for (const body of bodies) {
    ship.velocity.addScaledVector(gravityAt(ship.position, body), dt);
  }
  // The engine is just one more acceleration.
  ship.velocity.addScaledVector(thrust, dt);

  // Velocity changes the position. Using the NEW velocity matters: with the
  // old one, orbits slowly gain energy and spiral outwards.
  ship.position.addScaledVector(ship.velocity, dt);
}
