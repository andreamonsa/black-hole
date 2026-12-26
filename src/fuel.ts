import * as THREE from "three";
import type { BlackHole } from "./blackHole";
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

// Every canister looks the same, so they all share one shape and material.
const shape = new THREE.CapsuleGeometry(1.6, 3.2, 6, 12);
const shell = new THREE.MeshStandardMaterial({
  color: 0x3ddc84,
  emissive: 0x1f8f50,
});
const beaconShape = new THREE.BufferGeometry().setAttribute(
  "position",
  new THREE.Float32BufferAttribute([0, 0, 0], 3),
);
// A light that stays the same size on screen, so it's visible from afar.
const beacon = new THREE.PointsMaterial({
  color: 0x5dff9b,
  size: 5,
  sizeAttenuation: false,
});

function createCanister(): THREE.Object3D {
  const canister = new THREE.Group();
  const body = new THREE.Mesh(shape, shell);
  body.rotation.z = 0.5;
  canister.add(body, new THREE.Points(beaconShape, beacon));
  return canister;
}
