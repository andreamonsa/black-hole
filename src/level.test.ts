import { expect, test } from "vitest";
import { canNotice, generateLevel, MAP_HEIGHT, MAP_RADIUS, START } from "./level";

const seeds = Array.from({ length: 100 }, (_, i) => i * 101);
const levels = [1, 2, 3, 4, 5];

test("the same seed gives the same level, another seed a different one", () => {
  expect(generateLevel(42, 3)).toEqual(generateLevel(42, 3));
  expect(generateLevel(43, 3).hole.position).not.toEqual(
    generateLevel(42, 3).hole.position,
  );
});

test("500 generated levels are all playable", () => {
  for (const seed of seeds) {
    for (const level of levels) {
      const { hole, planets } = generateLevel(seed, level);
      expect(hole.position.length()).toBeLessThan(MAP_RADIUS);
      expect(Math.abs(hole.position.y)).toBeLessThanOrEqual(MAP_HEIGHT);
      expect(canNotice(START, hole, [])).toBe(false); // no instant wins
      for (const planet of planets) {
        expect(planet.position.distanceTo(START)).toBeGreaterThan(200);
        expect(planet.position.distanceTo(hole.position)).toBeGreaterThan(
          planet.radius + 80,
        );
      }
    }
  }
});

test("each level is harder: weaker pull, dimmer ring, more planets", () => {
  for (const level of [1, 2, 3, 4]) {
    const easier = generateLevel(7, level);
    const harder = generateLevel(7, level + 1);
    expect(harder.hole.gm).toBeLessThan(easier.hole.gm);
    expect(harder.glow).toBeLessThan(easier.glow);
    expect(harder.planets.length).toBeGreaterThan(easier.planets.length);
  }
});
