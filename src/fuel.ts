import * as THREE from "three";
import type { BlackHole } from "./blackHole";
import { createGlow } from "./glow";
import { randomPlace, START } from "./level";
import type { Planet } from "./planet";
import { seededRandom, type Random } from "./random";
import type { Stick } from "./stick";

// ---- Burning fuel ----

const FULL_TANK_LASTS = 30; // seconds at full thrust
const CANISTER = 0.5; // share of a full tank
const EMERGENCY_PUSH = 0.5; // the most an empty ship's engine responds to

/** Fuel left, from 0 to 1, after pushing the stick like this for `dt` seconds. */
export function burn(fuel: number, push: Stick, dt: number): number {
  const effort = Math.min(1, Math.hypot(push.x, push.y)); // a gentle push burns less
  return Math.max(0, fuel - (effort * dt) / FULL_TANK_LASTS);
}

export function refill(fuel: number): number {
  return Math.min(1, fuel + CANISTER);
}

/**
 * What the engine actually gets. On an empty tank it treats any push as half a
 * push at most: slow and half-braking, but nobody is ever completely stuck.
 */
export function availablePush(stick: Stick, fuel: number): Stick {
  const length = Math.hypot(stick.x, stick.y);
  if (fuel > 0 || length <= EMERGENCY_PUSH) return stick;
  const scale = EMERGENCY_PUSH / length;
  return { x: stick.x * scale, y: stick.y * scale };
}

// ---- Canisters ----

const AT_START = 5;
const MOST_AT_ONCE = 14;
const PICKUP_DISTANCE = 12; // generous, because aiming in 3D is hard

/** Seconds until the next canister: 15 at first, half that every minute. */
export function spawnDelay(age: number): number {
  return Math.max(3, 15 / 2 ** (age / 60));
}

/** The canisters floating around in one level, shared by both players. */
export class FuelField {
  readonly group = new THREE.Group();
  private readonly random: Random;
  private age = 0;
  private nextSpawn = spawnDelay(0);

  constructor(
    seed: number,
    private readonly planets: Planet[],
    private readonly hole: BlackHole,
  ) {
    this.random = seededRandom(seed);
    for (let i = 0; i < AT_START; i++) this.spawn();
  }

  get canisters(): THREE.Object3D[] {
    return this.group.children;
  }

  update(dt: number) {
    this.age += dt;
    if (this.age >= this.nextSpawn) {
      this.nextSpawn = this.age + spawnDelay(this.age);
      if (this.canisters.length < MOST_AT_ONCE) this.spawn();
    }
    for (const canister of [...this.canisters]) {
      canister.rotation.y += dt;
      // A growing black hole swallows canisters too.
      const distance = canister.position.distanceTo(this.hole.position);
      if (distance < this.hole.radius) this.group.remove(canister);
    }
  }

  /**
   * Gives every canister in range to the NEAREST ship, so being player 1 is no
   * advantage. Returns the number of canisters each ship picked up.
   */
  collect(ships: THREE.Vector3[]): number[] {
    const collected = ships.map(() => 0);
    for (const canister of [...this.canisters]) {
      const distances = ships.map((ship) => ship.distanceTo(canister.position));
      const nearest = Math.min(...distances);
      if (nearest > PICKUP_DISTANCE) continue;
      collected[distances.indexOf(nearest)]++;
      this.group.remove(canister);
    }
    return collected;
  }

  private spawn() {
    for (let attempt = 0; attempt < 50; attempt++) {
      const place = randomPlace(this.random);
      const reachable =
        place.distanceTo(START) > 60 &&
        place.distanceTo(this.hole.position) > this.hole.radius + 30 &&
        this.planets.every((p) => p.position.distanceTo(place) > p.radius + 50);
      if (!reachable) continue;
      const canister = createCanister();
      canister.position.copy(place);
      this.group.add(canister);
      return;
    }
  }
}

// Every bolt looks the same, so they all share one shape and material.
const outline = [[0.32, 1], [-0.62, -0.12], [-0.08, -0.12], [-0.38, -1], [0.62, 0.22], [0.08, 0.22]];
const shape = new THREE.ExtrudeGeometry(
  new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))),
  { depth: 0.16, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 3 },
).translate(0, 0, -0.08).scale(3, 3, 3);
const shell = new THREE.MeshStandardMaterial({
  color: 0xf4f6ff,
  roughness: 0.1,
  emissive: 0xcfe2ff,
  emissiveIntensity: 1.5,
});
// Blue, because the black hole's gas is orange. The last number is the smallest
// size they may appear, so you can spot fuel from across the map.
const halos = [
  { color: 0xa8ccff, size: 9, strength: 0.6, least: 0.014 },
  { color: 0x3d8bff, size: 22, strength: 0.55, least: 0.035 },
];
const templates = halos.map((h) => createGlow(h.color, h.size, h.strength, h.least));

function createCanister(): THREE.Object3D {
  const canister = new THREE.Group();
  const copies = templates.map((glow) => glow.clone()); // clones share materials
  canister.add(new THREE.Mesh(shape, shell), ...copies);
  return canister;
}
