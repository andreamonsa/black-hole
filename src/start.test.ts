import { Vector3 } from "three";
import { expect, test } from "vitest";
import { sideBySideStart } from "./start";

test("both players start equally far from the planet, at the same speed", () => {
  const planet = { position: new Vector3(35, 5, -120), gm: 50000 };
  const [left, right] = sideBySideStart(new Vector3(), planet, 6);

  expect(left.position.distanceTo(right.position)).toBeCloseTo(6, 4);
  expect(left.position.distanceTo(planet.position)).toBeCloseTo(
    right.position.distanceTo(planet.position),
    4,
  );
  expect(left.velocity.length()).toBeCloseTo(right.velocity.length(), 4);
  expect(left.position.x).toBeLessThan(right.position.x);
});
