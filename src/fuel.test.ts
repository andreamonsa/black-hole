import { Vector3 } from "three";
import { expect, test } from "vitest";
import { BlackHole } from "./blackHole";
import { availablePush, burn, FuelField, refill, spawnDelay } from "./fuel";
import { generateLevel } from "./level";
import { createPlanet } from "./planet";

function field(seed = 1) {
  const plan = generateLevel(seed, 3);
  const planets = plan.planets.map((p) => createPlanet(p.position, p.radius, p.gm, 0));
  const hole = new BlackHole(plan);
  return { fuel: new FuelField(seed, planets, hole), planets, hole };
}
const places = (f: FuelField) => f.canisters.map((c) => c.position.toArray());

test("a gentle push burns less, and letting go burns nothing", () => {
  const used = (y: number) => 1 - burn(1, { x: 0, y }, 1);
  expect(used(0.5)).toBeCloseTo(used(1) / 2);
  expect(used(0)).toBe(0);
  expect(burn(0.01, { x: 0, y: 1 }, 10)).toBe(0); // never below empty
  expect(refill(0.9)).toBe(1); // never above full
});

test("an empty ship still moves, but weakly", () => {
  const full = { x: 0, y: 1 };
  expect(availablePush(full, 0.1)).toEqual(full);
  expect(availablePush(full, 0)).toEqual({ x: 0, y: 0.5 });
  expect(availablePush({ x: 0.2, y: 0 }, 0)).toEqual({ x: 0.2, y: 0 });
});

test("canisters appear faster and faster", () => {
  expect(spawnDelay(0)).toBe(15);
  expect(spawnDelay(60)).toBeCloseTo(7.5);
  expect(spawnDelay(9999)).toBe(3);
  const { fuel } = field();
  const before = fuel.canisters.length;
  for (let i = 0; i < 60 * 60; i++) fuel.update(1 / 60); // one minute
  expect(fuel.canisters.length).toBeGreaterThan(before + 3);
});

test("the same seed puts canisters in the same places, clear of planets", () => {
  expect(places(field(5).fuel)).toEqual(places(field(5).fuel));
  for (let seed = 0; seed < 50; seed++) {
    const { fuel, planets } = field(seed);
    expect(fuel.canisters.length).toBe(5);
    for (const canister of fuel.canisters) {
      for (const p of planets) {
        expect(canister.position.distanceTo(p.position)).toBeGreaterThan(p.radius + 50);
      }
    }
  }
});

test("the nearest ship gets the canister, and it is gone for the other", () => {
  const { fuel } = field();
  const target = fuel.canisters[0].position.clone();
  const near = target.clone().add(new Vector3(3, 0, 0));
  const far = target.clone().add(new Vector3(6, 0, 0));
  expect(fuel.collect([far, near])).toEqual([0, 1]);
  expect(fuel.collect([far, near])).toEqual([0, 0]);
});
