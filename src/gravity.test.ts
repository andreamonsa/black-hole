import { Vector3 } from "three";
import { expect, test } from "vitest";
import { gravityAt, type Body } from "./gravity";

const planet: Body = { position: new Vector3(0, 0, 0), gm: 100 };

function expectVector(actual: Vector3, x: number, y: number, z: number) {
  expect(actual.x, "x").toBeCloseTo(x, 4);
  expect(actual.y, "y").toBeCloseTo(y, 4);
  expect(actual.z, "z").toBeCloseTo(z, 4);
}

test("1. pulls towards the planet, not away from it", () => {
  // Ship to the right of the planet, so the pull must point left.
  expect(gravityAt(new Vector3(10, 0, 0), planet).x).toBeLessThan(0);
});

test("2. has the right strength at distance 10", () => {
  expect(gravityAt(new Vector3(10, 0, 0), planet).length()).toBeCloseTo(1, 4);
});

test("3. is four times weaker at twice the distance", () => {
  const near = gravityAt(new Vector3(10, 0, 0), planet).length();
  const far = gravityAt(new Vector3(20, 0, 0), planet).length();
  expect(near / far).toBeCloseTo(4, 4);
});

test("4. works diagonally", () => {
  // Distance is 5 (a 3-4-5 triangle).
  expectVector(gravityAt(new Vector3(3, 4, 0), planet), -2.4, -3.2, 0);
});

test("5. works when the planet is not at the centre of the world", () => {
  const moved: Body = { position: new Vector3(5, 5, 5), gm: 100 };
  expectVector(gravityAt(new Vector3(5, 5, -5), moved), 0, 0, 1);
});

test("6. does not move the ship or the planet while calculating", () => {
  const ship = new Vector3(10, 0, 0);
  gravityAt(ship, planet);
  expectVector(ship, 10, 0, 0);
  expectVector(planet.position, 0, 0, 0);
});
