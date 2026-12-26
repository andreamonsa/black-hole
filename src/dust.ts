import * as THREE from "three";

const BOX = 90; // the dust fills a cube this wide around the ship
const COUNT = 350;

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
      new THREE.PointsMaterial({ color: 0x93a4cc, size: 0.22 }),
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
