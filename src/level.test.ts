import { expect, test } from "vitest";
import {
  canNotice,
  generateLevel,
  MAP_HEIGHT,
  MAP_RADIUS,
  MOVES_AT_LEAST,
  START,
} from "./level";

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

test("holes come from every direction, not mostly from straight ahead", () => {
  const share = { left: 0, ahead: 0, right: 0 };
  const total = seeds.length * levels.length;
  for (const seed of seeds) {
    for (const level of levels) {
      const { x, z } = generateLevel(seed, level).hole.position;
      const degrees = (Math.atan2(x - START.x, START.z - z) * 180) / Math.PI;
      const side = Math.abs(degrees) < 24 ? "ahead" : degrees < 0 ? "left" : "right";
      share[side] += 1 / total;
    }
  }
  expect(share.ahead).toBeLessThan(0.42);
  expect(share.left).toBeGreaterThan(0.25);
  expect(share.right).toBeGreaterThan(0.25);
});

test("in a match, the hole always moves to a new part of the map", () => {
  for (const seed of seeds) {
    let previous = generateLevel(seed, 1).hole.position;
    for (const level of levels.slice(1)) {
      const { position } = generateLevel(seed, level, previous).hole;
      expect(position.distanceTo(previous)).toBeGreaterThan(MOVES_AT_LEAST);
      previous = position;
    }
  }
});
