import { expect, test } from "vitest";
import { parseSticks, stickFromDrag } from "./stick";

test("30 right and 40 up on a 50 pixel stick is exactly a full push", () => {
  // Up on a screen is negative y.
  const stick = stickFromDrag(30, -40, 50);
  expect(stick.x).toBeCloseTo(0.6);
  expect(stick.y).toBeCloseTo(0.8);
});

test("past the edge keeps the direction but not the extra length", () => {
  const stick = stickFromDrag(60, -80, 50);
  expect(stick.x).toBeCloseTo(0.6);
  expect(stick.y).toBeCloseTo(0.8);
});

test("rejects broken messages and limits oversized ones", () => {
  const ok = { x: 0, y: 0 };
  expect(parseSticks(null)).toBeNull();
  expect(parseSticks({ thrust: ok })).toBeNull();
  expect(parseSticks({ thrust: { x: "1", y: 0 }, look: ok })).toBeNull();
  expect(parseSticks({ thrust: { x: NaN, y: 0 }, look: ok })).toBeNull();
  expect(parseSticks({ thrust: { x: 0, y: 99 }, look: ok })?.thrust.y).toBe(1);
});
