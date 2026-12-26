import { Vector3 } from "three";
import { expect, test } from "vitest";
import { canNotice, generateLevel, MAP_HEIGHT, reachFrom } from "./level";
import { checkedRadius } from "./searchMap";

test("a checked place really is checked, at every height", () => {
  const reach = 120;
  for (const shipHeight of [0, 30, -70]) {
    const radius = checkedRadius(shipHeight, reach);
    for (const holeHeight of [-MAP_HEIGHT, 0, MAP_HEIGHT]) {
      expect(Math.hypot(radius, shipHeight - holeHeight)).toBeLessThanOrEqual(reach + 1e-9);
    }
  }
});

test("flying in the middle checks the widest area", () => {
  expect(checkedRadius(0, 120)).toBeGreaterThan(checkedRadius(50, 120));
  expect(checkedRadius(200, 120)).toBe(0);
});

test("the map never marks the hole's place without it being noticeable", () => {
  for (let seed = 0; seed < 50; seed++) {
    const { hole, planets } = generateLevel(seed, 4);
    for (let x = -400; x <= 400; x += 50) {
      for (let z = -400; z <= 400; z += 50) {
        const ship = new Vector3(x, 20, z);
        const radius = checkedRadius(ship.y, reachFrom(ship, hole.gm, planets));
        const { position } = hole;
        const marked = Math.hypot(position.x - x, position.z - z) < radius;
        if (marked) expect(canNotice(ship, hole, planets)).toBe(true);
      }
    }
  }
});
