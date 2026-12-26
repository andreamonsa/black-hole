import { expect, test } from "vitest";
import { generateLevel, START } from "./level";
import { sideBySideStart } from "./start";

test("neither player starts meaningfully closer to the hole", () => {
  const [left, right] = sideBySideStart(START, 6);
  for (let seed = 0; seed < 100; seed++) {
    const { position } = generateLevel(seed, 5).hole;
    const ratio = left.distanceTo(position) / right.distanceTo(position);
    expect(Math.abs(ratio - 1)).toBeLessThan(0.03);
  }
});
