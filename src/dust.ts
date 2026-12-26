import * as THREE from "three";

const BOX = 90; // the dust fills a cube this wide around the ship
const COUNT = 350;

// Points are square by default. This tiny picture cuts off their corners.
const DOT = 16;
const round = new THREE.DataTexture(
  Uint8Array.from({ length: DOT * DOT * 4 }, (_, i) => {
    const pixel = Math.floor(i / 4);
    const x = (pixel % DOT) - (DOT - 1) / 2;
    const y = Math.floor(pixel / DOT) - (DOT - 1) / 2;
    return i % 4 < 3 || Math.hypot(x, y) < DOT / 2 ? 255 : 0;
  }),
  DOT,
  DOT,
);
round.magFilter = THREE.LinearFilter;
round.needsUpdate = true;

/**
 * Specks floating in space around one ship. They stay still while the ship
 * moves, which is the only way to see a slow drift: the stars are too far away.
 */
export class Dust {
  readonly points: THREE.Points;
  private readonly home = new Float32Array(COUNT * 3);
  private readonly shown = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3);

  /** Only cameras that can see `layer` draw it, so each player has their own. */
  constructor(layer: number) {
    for (let i = 0; i < this.home.length; i++) this.home[i] = Math.random() * BOX;
    const geometry = new THREE.BufferGeometry().setAttribute("position", this.shown);
    this.points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: 0x8d97ab, size: 0.14, map: round, alphaTest: 0.5 }),
    );
    this.points.frustumCulled = false; // it always surrounds the camera
    this.points.layers.set(layer);
  }

  /** Specks that fall behind reappear in front, so a few seem endless. */
  update(center: THREE.Vector3) {
    const middle = center.toArray();
    for (let i = 0; i < this.home.length; i++) {
      const c = middle[i % 3];
      this.shown.array[i] =
        c + THREE.MathUtils.euclideanModulo(this.home[i] - c, BOX) - BOX / 2;
    }
    this.shown.needsUpdate = true;
  }
}
