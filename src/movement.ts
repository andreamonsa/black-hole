import { Vector3, type Quaternion } from "three";
import { gravityAt, type Body } from "./gravity";
import type { Stick } from "./stick";

const ENGINE_POWER = 12; // acceleration at full thrust
const SHIP_RADIUS = 1.5;
const BRAKE_POWER = 1; // with the stick released, speed drops 63% per second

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

/**
 * How hard the automatic brakes work, from 0 to 1: fully with the stick
 * released, not at all at full push, and in between for a gentle push.
 */
export function brakeFrom(stick: Stick): number {
  return Math.max(0, 1 - Math.hypot(stick.x, stick.y));
}

/** Has the ship touched this planet's surface, or the black hole's edge? */
export function touches(
  ship: Moving,
  ball: { position: Vector3; radius: number },
): boolean {
  return ship.position.distanceTo(ball.position) < ball.radius + SHIP_RADIUS;
}

/**
 * Stops the ship at the edge of the disc-shaped map, or at its top or bottom.
 * Returns true if it was there. Only the speed towards the edge is removed, so
 * the ship can still slide along it.
 */
export function keepInside(ship: Moving, radius: number, height: number): boolean {
  const { position, velocity } = ship;
  let atEdge = false;

  const outward = new Vector3(position.x, 0, position.z);
  const distance = outward.length();
  if (distance > radius) {
    atEdge = true;
    outward.divideScalar(distance);
    position.addScaledVector(outward, radius - distance);
    const speedOut = velocity.dot(outward);
    if (speedOut > 0) velocity.addScaledVector(outward, -speedOut);
  }
  if (Math.abs(position.y) > height) {
    atEdge = true;
    position.y = Math.sign(position.y) * height;
    if (velocity.y * position.y > 0) velocity.y = 0;
  }
  return atEdge;
}

/** Moves `ship` by `dt` seconds under every body's pull, its engine and brakes. */
export function move(
  ship: Moving,
  bodies: Body[],
  thrust: Vector3,
  brake: number,
  dt: number,
) {
  // Acceleration changes the velocity. Pulls simply add up, so we work them
  // all out at the ship's current position and add each one.
  for (const body of bodies) {
    ship.velocity.addScaledVector(gravityAt(ship.position, body), dt);
  }
  // The engine is just one more acceleration.
  ship.velocity.addScaledVector(thrust, dt);

  // Brakes remove a share of the speed, so they never win against gravity: a
  // falling ship slows down but still falls. exp() makes the result the same
  // at 60 and 120 frames per second.
  ship.velocity.multiplyScalar(Math.exp(-BRAKE_POWER * brake * dt));

  // Velocity changes the position. Using the NEW velocity matters: with the
  // old one, orbits slowly gain energy and spiral outwards.
  ship.position.addScaledVector(ship.velocity, dt);
}
