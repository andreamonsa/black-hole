import { expect, test } from "vitest";
import { growth, horizonRadius } from "./blackHole";
import { Match } from "./match";

test("a point leads to the next level, and three points win", () => {
  const match = new Match();
  match.award(0);
  match.award(1);
  match.award(0);
  expect(match.level).toBe(4);
  expect(match.winner).toBeNull();
  match.award(0);
  expect(match.winner).toBe(0);
  expect(match.scores).toEqual([3, 1]);
});

test("the hole grows only after the target time, and not forever", () => {
  expect(growth(39, 40)).toBe(1);
  expect(growth(60, 40)).toBeCloseTo(2);
  expect(growth(80, 40)).toBeCloseTo(4);
  expect(growth(9999, 40)).toBe(6);
});

test("twice the mass makes the horizon twice as wide", () => {
  expect(horizonRadius(2000)).toBeCloseTo(2 * horizonRadius(1000));
});
