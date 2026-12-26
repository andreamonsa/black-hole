import { expect, test } from "vitest";
import { brightness } from "./blackHole";
import { generateLevel } from "./level";

const fromAfar = (level: number) => brightness(generateLevel(1, level).glow, 0);

test("the hole is faint on level 1 and hidden from level 2 on", () => {
  expect(fromAfar(1)).toBeGreaterThan(0.01);
  expect(fromAfar(1)).toBeLessThan(0.1);
  expect(fromAfar(2)).toBeLessThan(0.01);
});

test("on every level the hole lights up once you are close", () => {
  const { glow } = generateLevel(1, 5);
  expect(brightness(glow, 0.5)).toBeCloseTo(0.25);
  expect(brightness(glow, 1)).toBe(1);
});
