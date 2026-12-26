import { Euler, Quaternion, Vector3 } from "three";
import { expect, test } from "vitest";
import type { Body } from "./gravity";
import { hasCrashed, move, thrustFrom } from "./movement";

const planet: Body = { position: new Vector3(0, 0, 0), gm: 100 };
const engineOff = new Vector3(0, 0, 0);
const shipWithVelocity = (x: number, y: number, z: number) => ({
  position: new Vector3(10, 0, 0),
  velocity: new Vector3(x, y, z),
});

test("matches the paper exercise", () => {
  const ship = shipWithVelocity(0, 3, 0);
  move(ship, [planet], engineOff, 1);
  expect(ship.velocity.toArray()).toEqual([-1, 3, 0]);
  expect(ship.position.toArray()).toEqual([9, 3, 0]);
});

test("a ship flying sideways keeps orbiting, with no engine", () => {
  const ship = shipWithVelocity(0, 3, 0);
  let nearest = Infinity;
  let farthest = 0;
  for (let i = 0; i < 60 * 600; i++) { // 10 minutes at 60 frames per second
    move(ship, [planet], engineOff, 1 / 60);
    const distance = ship.position.length();
    nearest = Math.min(nearest, distance);
    farthest = Math.max(farthest, distance);
  }
  // Orbit theory predicts 8.18 and 10.
  expect(nearest).toBeCloseTo(8.18, 1);
  expect(farthest).toBeCloseTo(10, 1);
});

test("a ship that starts still falls into the planet", () => {
  const ship = shipWithVelocity(0, 0, 0);
  let seconds = 0;
  while (ship.position.length() > 1 && seconds < 60) {
    move(ship, [planet], engineOff, 1 / 60);
    seconds += 1 / 60;
  }
  expect(seconds).toBeLessThan(60);
});

test("thrust pushes where the ship faces", () => {
  const ahead = thrustFrom({ x: 0, y: 1 }, new Quaternion());
  expect(ahead.z).toBeLessThan(0);

  const lookingUp = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0));
  const up = thrustFrom({ x: 0, y: 1 }, lookingUp);
  expect(up.y).toBeCloseTo(ahead.length(), 4);
});

test("diagonal thrust is not stronger", () => {
  const straight = thrustFrom({ x: 0, y: 1 }, new Quaternion()).length();
  const diagonal = thrustFrom({ x: 1, y: 1 }, new Quaternion()).length();
  expect(diagonal).toBeCloseTo(straight, 4);
});

test("with the engine on, a still ship speeds up without any gravity", () => {
  const ship = shipWithVelocity(0, 0, 0);
  move(ship, [], new Vector3(0, 2, 0), 1);
  expect(ship.velocity.toArray()).toEqual([0, 2, 0]);
});

test("crashes at the surface, not at the centre", () => {
  const ship = shipWithVelocity(0, 0, 0); // 10 from the centre
  expect(hasCrashed(ship, [{ position: planet.position, radius: 9 }])).toBe(true);
  expect(hasCrashed(ship, [{ position: planet.position, radius: 5 }])).toBe(false);
});
