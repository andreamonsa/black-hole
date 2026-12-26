import * as THREE from "three";
import {
  createFlame, flicker, FORWARD, light, paint, Parts, plate, turned,
  type Point, type ShipModel,
} from "./parts";

const BACK = 0.2; // how far the whole body sits behind the ship's centre
const FLAT = 0.92; // the body is slightly lower than it is wide

/** Half of the body seen from above: [half width, distance from the middle]. */
const BODY: Point[] = [
  [0, 2.75], [0.14, 2.69], [0.27, 2.52], [0.38, 2.27], [0.48, 1.9],
  [0.56, 1.45], [0.6, 1], [0.6, -1.8], [0.54, -1.95], [0, -1.95],
];

/** How wide the body is at `y`, measured along its length. */
function bodyRadius(y: number): number {
  const next = BODY.findIndex(([, at]) => at <= y);
  const [r1, y1] = BODY[next - 1];
  const [r2, y2] = BODY[next];
  return THREE.MathUtils.mapLinear(y, y1, y2, r1, r2);
}

/** A place on top of the body, `x` to the side, and the tilt to lie flat there. */
function onBody(x: number, y: number) {
  const radius = bodyRadius(y);
  const slope = Math.atan2(bodyRadius(y - 0.1) - bodyRadius(y + 0.1), 0.2);
  const height = Math.sqrt(Math.max(0, radius ** 2 - x ** 2)) * FLAT;
  const at: [number, number, number] = [x, height, BACK - y];
  const turn: [number, number, number] = [slope, 0, -Math.asin(x / radius)];
  return { at, turn };
}

/** Player 1: a white space shuttle with black edges and blue windows. */
export function createShuttle(): ShipModel {
  const parts = new Parts();
  const white = paint(0xe6e8ee, 0.4);
  const black = paint(0x23262b, 0.55);
  const seam = paint(0xaab0ba, 0.6);
  const steel = paint(0x9a9fa6, 0.3, 0.9);
  steel.side = THREE.DoubleSide;
  const glass = paint(0x0a2a8c, 0.1, 0.3);

  // The body, with a black nose cap that is a touch bigger.
  parts.add(turned(BODY, 56), white, [0, 0, BACK], FORWARD, [1, 1, FLAT]);
  const nose: Point[] = [...BODY.filter(([, y]) => y > 2.2), [bodyRadius(2.06), 2.06]];
  parts.add(turned(nose, 56), black, [0, 0, BACK], FORWARD, [1.03, 1.004, FLAT * 1.03]);
  for (const x of [-0.13, 0, 0.13]) {
    parts.add(new THREE.SphereGeometry(0.042, 16, 12), white, onBody(x, 2.3).at);
  }

  // Two windows on top and one wrapping around each side.
  for (const side of [-1, 1]) {
    for (const [x, y, width, length] of [[0.15, 1.56, 0.22, 0.2], [0.3, 1.88, 0.2, 0.17], [0.42, 1.74, 0.15, 0.2]]) {
      const { at, turn } = onBody(side * x, y);
      parts.add(new THREE.BoxGeometry(width, 0.05, length), glass, at, turn);
    }
  }

  // Panel lines and rivets.
  for (const y of [1.25, 0.55, -0.15, -0.85]) {
    const arch = new THREE.TorusGeometry(bodyRadius(y) + 0.001, 0.009, 6, 48, Math.PI);
    parts.add(arch, seam, [0, 0, BACK - y], [0, 0, 0], [1, FLAT, 1]);
  }
  parts.add(new THREE.BoxGeometry(0.016, 0.014, 2.1), seam, [0, 0.6 * FLAT, BACK - 0.2]);
  for (const side of [-1, 1]) {
    for (const y of [1.0, 0.75, 0.35, 0.05, -0.35, -0.65]) {
      parts.add(new THREE.SphereGeometry(0.032, 12, 8), white, onBody(side * 0.47, y).at);
    }
  }

  // Wings: a black plate with a smaller, slightly higher white one on top.
  const edge: Point[] = [
    [0.45, 1.5], [0.6, 1.44], [0.67, 0.7], [0.76, 0.3], [0.92, -0.05], [1.2, -0.36],
    [1.7, -0.8], [1.98, -1.15], [2.14, -1.6], [2.08, -1.86], [0.8, -2.1], [0.4, -2.1],
  ];
  const top: Point[] = [
    [0.45, 0.4], [0.6, 0.35], [0.72, -0.02], [0.92, -0.3], [1.3, -0.62],
    [1.66, -0.98], [1.95, -1.46], [1.96, -1.74], [0.8, -1.97], [0.4, -1.97],
  ];
  for (const side of [-1, 1]) {
    const flip = (outline: Point[]) => outline.map(([x, y]): Point => [x * side, y]);
    parts.add(plate(flip(edge), 0.1, 0.06), black, [0, -0.14, BACK], FORWARD);
    parts.add(plate(flip(top), 0.1, 0.05), white, [0, -0.1, BACK], FORWARD);
    parts.add(new THREE.BoxGeometry(1.42, 0.03, 0.17), black, [side * 1.23, 0.0, BACK + 1.55]);
    parts.add(new THREE.BoxGeometry(0.02, 0.03, 0.42), black, [side * 1.3, 0.0, BACK + 1.68]);

    // The rounded engine housings beside the tail, with their dark ends.
    parts.add(
      turned([[0, 0.75], [0.12, 0.7], [0.24, 0.45], [0.3, 0.1], [0.3, -0.5], [0.26, -0.56], [0, -0.56]]),
      white, [side * 0.42, 0.34, BACK + 1.45], FORWARD,
    );
    parts.add(new THREE.CylinderGeometry(0.22, 0.24, 0.24, 28), black, [side * 0.42, 0.34, BACK + 2.05], FORWARD);
  }

  // The tail fin, with its black back edge.
  const upright: [number, number, number] = [0, -Math.PI / 2, 0];
  parts.add(plate([[-1.05, 0], [0.05, 0], [0.22, 1.05], [-0.18, 1.05]], 0.09, 0.04), white, [0, 0.48, BACK + 1.75], upright);
  parts.add(plate([[-0.22, 0.05], [0.08, 0.05], [0.24, 1.02], [0.08, 1.02]], 0.11, 0.04), black, [0, 0.48, BACK + 1.78], upright);

  // Three engines, each with its own flame.
  const flames: THREE.Group[] = [];
  const hot = light(0x5fa8ff);
  for (const [x, y] of [[0, 0.2], [-0.33, -0.14], [0.33, -0.14]]) {
    const z = BACK + 2.2;
    parts.add(new THREE.CylinderGeometry(0.14, 0.27, 0.55, 36, 1, true), steel, [x, y, z], FORWARD);
    for (const [back, radius] of [[-0.08, 0.195], [0.08, 0.228], [0.27, 0.27]]) {
      parts.add(new THREE.TorusGeometry(radius, 0.014, 8, 36), steel, [x, y, z + back]);
    }
    parts.add(new THREE.CircleGeometry(0.17, 28), hot, [x, y, z - 0.18]);
    flames.push(createFlame([x, y, BACK + 2.4], 0.24, 2.2, 0x3f8dff, 0xe4f3ff));
  }

  return {
    group: parts.build(1.02, flames),
    setPower: (power, time) => flicker(flames, power, time),
  };
}
