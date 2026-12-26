import * as THREE from "three";
import type { Body } from "./gravity";
import { NOTICEABLE, type LevelPlan } from "./level";

/** Our universe's speed of light. Tiny, so that black holes come out big. */
const LIGHT_SPEED = 90;
const MAX_GROWTH = 6;
const NEAR_GLOW = 0.5; // how bright the ring gets once you are close

/**
 * The event horizon: the distance at which escaping would take more than the
 * speed of light. This is the real formula (the "Schwarzschild radius").
 */
export function horizonRadius(gm: number): number {
  return (2 * gm) / LIGHT_SPEED ** 2;
}

/**
 * How many times stronger the hole is after `seconds`. It holds steady for the
 * target time, then doubles again and again, so no search lasts forever.
 */
export function growth(seconds: number, targetTime: number): number {
  const late = Math.max(0, seconds - targetTime);
  return Math.min(MAX_GROWTH, 2 ** (late / (targetTime / 2)));
}

export class BlackHole implements Body {
  readonly position: THREE.Vector3;
  gm: number;
  readonly mesh = new THREE.Group();
  private readonly startGm: number;
  private readonly targetTime: number;
  private readonly glow: number;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private age = 0;

  constructor({ hole, targetTime, glow }: LevelPlan) {
    this.startGm = this.gm = hole.gm;
    this.targetTime = targetTime;
    this.glow = glow;

    // Pure black: you can only spot it by the stars it hides...
    const shadow = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.MeshBasicMaterial({ color: 0x000000 }),
    );
    // ...and by the ring of hot matter falling in, dimmer at each level.
    this.ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xffa040,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 3, 64), this.ringMaterial);
    ring.rotation.x = 1.2;
    this.mesh.add(shadow, ring);
    this.mesh.position.copy(hole.position);
    this.position = this.mesh.position;
    this.mesh.scale.setScalar(this.radius);
  }

  get radius(): number {
    return horizonRadius(this.gm);
  }

  /** How far away its pull is still noticeable. */
  get reach(): number {
    return Math.sqrt(this.gm / NOTICEABLE);
  }

  /**
   * The ring brightens as a player gets close, even on levels where it can't be
   * seen from afar. Called for each player just before drawing their view.
   */
  showTo(viewer: THREE.Vector3) {
    const closeness = 1 - viewer.distanceTo(this.position) / this.reach;
    this.ringMaterial.opacity = Math.max(this.glow, NEAR_GLOW * closeness);
  }

  update(dt: number) {
    this.age += dt;
    this.gm = this.startGm * growth(this.age, this.targetTime);
    this.mesh.scale.setScalar(this.radius);
  }
}
