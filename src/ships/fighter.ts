import * as THREE from "three";
import {
  createFlame, flicker, FORWARD, light, paint, Parts, plate, turned,
  type Point, type ShipModel,
} from "./parts";

/** Player 2: a dark fighter with glowing orange edges and two engines. */
export function createFighter(): ShipModel {
  const parts = new Parts();
  const flames: THREE.Group[] = [];
  const dark = paint(0x24141f, 0.42, 0.55);
  const armor = paint(0xb79c8b, 0.45, 0.25);
  const rust = paint(0x5a1a10, 0.45, 0.55);
  const canopy = paint(0x24103c, 0.06, 0.5);
  const orange = light(0xff7a14);
  const yellow = light(0xffb52e);
  const upright: [number, number, number] = [0, -Math.PI / 2, 0];

  // Only 8 sides, so the hull looks like flat armour plates.
  parts.add(
    turned([[0, 3.7], [0.1, 3.3], [0.34, 2.2], [0.56, 1], [0.64, 0], [0.6, -1.5], [0.5, -1.9], [0, -1.9]], 8),
    dark, [0, 0, 0], FORWARD, [1.05, 1, 0.72],
  );

  for (const side of [-1, 1]) {
    const flip = (outline: Point[]) => outline.map(([x, y]): Point => [x * side, y]);
    const engine = side * 0.52;

    // Nose armour and its light strips.
    parts.add(
      plate(flip([[0.08, 3.35], [0.34, 2.1], [0.6, 0.7], [0.5, 0.55], [0.26, 1.7], [0.05, 2.8]]), 0.1, 0.03),
      armor, [0, 0.2, 0], FORWARD,
    );
    parts.rod([side * 0.05, 0, -3.62], [side * 0.4, 0.03, -2.1], 0.022, orange);
    parts.rod([side * 0.4, 0.03, -2.1], [side * 0.68, 0.03, -0.4], 0.022, orange);

    // Wing, wing armour, glowing front edge and three yellow marks.
    parts.add(
      plate(flip([[0.5, 0.75], [1, 0.35], [2.75, -1.35], [2.75, -1.85], [1.1, -1.35], [0.5, -1.4]]), 0.1, 0.04),
      dark, [0, -0.06, 0], FORWARD,
    );
    parts.add(plate(flip([[0.95, 0.2], [2.5, -1.28], [2.5, -1.5], [1.05, -0.35]]), 0.1, 0.02), armor, [0, 0, 0], FORWARD);
    parts.rod([side * 0.55, 0, -0.8], [side, 0, -0.4], 0.03, orange);
    parts.rod([side, 0, -0.4], [side * 2.78, 0, 1.34], 0.03, orange);
    for (let i = 0; i < 3; i++) {
      const x = 1.25 + i * 0.17;
      const z = 0.72 + i * 0.05;
      parts.rod([side * x, 0.05, z], [side * (x + 0.11), 0.05, z + 0.3], 0.026, yellow);
    }

    // The upright plate at the wing's tip.
    parts.add(
      plate([[-0.95, -0.35], [0.5, -0.5], [0.62, 0.05], [-0.2, 0.62], [-0.42, 0.62]], 0.08, 0.03),
      rust, [side * 2.8, 0, 1.6], [0, -Math.PI / 2, side * -0.25],
    );
    parts.rod([side * 2.86, -0.36, 0.68], [side * 2.66, 0.62, 1.18], 0.03, orange);
    parts.rod([side * 2.66, 0.62, 1.18], [side * 2.66, 0.62, 1.42], 0.03, orange);

    // Engine, its armour, glowing rings and flame.
    parts.add(
      turned([[0, 0.95], [0.2, 0.9], [0.36, 0.6], [0.4, 0.1], [0.4, -0.9], [0.34, -1]], 28),
      dark, [engine, 0.2, 1.45], FORWARD,
    );
    parts.add(plate([[-0.2, 0.5], [0.2, 0.5], [0.24, -0.35], [-0.24, -0.35]], 0.08, 0.05), armor, [engine, 0.6, 1.35], FORWARD);
    parts.add(new THREE.TorusGeometry(0.4, 0.03, 8, 32), orange, [engine, 0.2, 1.9]);
    parts.add(new THREE.TorusGeometry(0.4, 0.03, 8, 32), yellow, [engine, 0.2, 2.2]);
    parts.add(new THREE.TorusGeometry(0.4, 0.05, 8, 32), orange, [engine, 0.2, 2.45]);
    parts.add(new THREE.CircleGeometry(0.34, 28), yellow, [engine, 0.2, 2.4]);
    flames.push(createFlame([engine, 0.2, 2.46], 0.33, 2.3, 0xff4d0d, 0xffd27a));
  }

  // Tail fin and cockpit.
  parts.add(plate([[-1.35, 0], [0.05, 0], [0.7, 1.5], [0.2, 1.55]], 0.09, 0.03), dark, [0, 0.42, 1.35], upright);
  parts.add(plate([[-0.6, 0.12], [0, 0.12], [0.36, 0.75], [0.02, 0.75]], 0.12, 0.02), armor, [0, 0.42, 1.35], upright);
  parts.rod([0, 0.46, -0.02], [0, 1.98, 1.55], 0.035, orange);
  parts.rod([0, 1.98, 1.55], [0, 1.93, 2.05], 0.035, orange);
  parts.add(new THREE.SphereGeometry(0.34, 32, 20), canopy, [0, 0.34, -1.2], [0.1, 0, 0], [0.9, 0.85, 2.5]);

  return {
    group: parts.build(0.78, flames),
    setPower: (power, time) => flicker(flames, power, time),
  };
}
