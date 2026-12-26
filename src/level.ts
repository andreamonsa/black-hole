import { Vector3 } from "three";
import { gravityAt, type Body } from "./gravity";
import { PLANET_KINDS } from "./planetKinds";
import { seededRandom, type Random } from "./random";

/**
 * The world is a wide, thin disc, like a real solar system. Being thin matters
 * for the players' maps: a flat map can't show whether you missed something far
 * above or below you, so nothing is ever far above or below.
 */
export const MAP_RADIUS = 500;
export const MAP_HEIGHT = 40; // objects sit at most this far above or below 0
/** Where the ships start: near the edge, looking across the whole map. */
export const START = new Vector3(0, 0, 400);

/** The weakest pull we expect a player to notice. A guess: tune by playing. */
export const NOTICEABLE = 2;
/** Near a planet, the hole must pull at least this share as hard to stand out. */
export const NOTICEABLE_SHARE = 0.3;
/** Roughly how fast someone searches, in units per second. Also a guess. */
const SEARCH_SPEED = 40;

/** The first level starts at this difficulty; 1 turned out to be too easy. */
const FIRST_DIFFICULTY = 2;

/** Farthest to the left or right of straight ahead that a hole can be. */
const WIDEST_ANGLE = (78 * Math.PI) / 180;
/** Each hole is at least this far from the one before. */
export const MOVES_AT_LEAST = 200;

/** Closer than this, starting a few units nearer would be a real advantage. */
const MIN_DISTANCE = 250;

export interface PlanetPlan extends Body {
  radius: number;
  kind: number; // which of the PLANET_KINDS
}

export interface LevelPlan {
  /** How long the search should take, in seconds. */
  targetTime: number;
  planets: PlanetPlan[];
  hole: Body;
  /** Brightness of the hot gas around the hole, from 0 to 1. */
  glow: number;
}

/**
 * Makes the same level every time for the same seed, level number and
 * `previousHole`: where the last hole was, so players can't just go back there.
 */
export function generateLevel(
  seed: number,
  level: number,
  previousHole?: Vector3,
): LevelPlan {
  const difficulty = level - 1 + FIRST_DIFFICULTY;
  const random = seededRandom(seed + level * 7919);
  const targetTime = 40 * 1.2 ** (difficulty - 1); // 48, 58, 69, 83, 100 seconds
  const reach = holeReach(targetTime);

  // Try random layouts until one passes every check.
  for (let attempt = 0; attempt < 1000; attempt++) {
    const planets = placePlanets(random, 2 + difficulty, difficulty);
    const hole: Body = {
      position: holePlace(random),
      // Newton again: the pull that is just noticeable at distance `reach`.
      gm: NOTICEABLE * reach ** 2,
    };
    const moved =
      !previousHole || hole.position.distanceTo(previousHole) > MOVES_AT_LEAST;
    if (moved && isFair(hole, planets, reach) && standsOut(hole, planets, reach, random)) {
      return { targetTime, planets, hole, glow: 0.5 * 0.2 ** (difficulty - 1) };
    }
  }
  throw new Error(`No valid level for seed ${seed}, level ${level}`);
}

/**
 * How far away the hole should be noticeable, for a search of `seconds`.
 * Seen on the map, a searching ship paints a stripe twice as wide as the reach.
 * The hole is found once the stripe has covered about the whole map:
 * map area = 2 * reach * speed * seconds.
 */
function holeReach(seconds: number): number {
  const mapArea = Math.PI * MAP_RADIUS ** 2;
  return mapArea / (2 * SEARCH_SPEED * seconds);
}

/** Not noticeable from the start, and not touching a planet. */
function isFair(hole: Body, planets: PlanetPlan[], reach: number): boolean {
  return (
    hole.position.distanceTo(START) > Math.max(reach * 1.5, MIN_DISTANCE) &&
    planets.every((p) => p.position.distanceTo(hole.position) > p.radius + 80)
  );
}

/** Is the hole's pull noticeable among the planets', from most directions? */
function standsOut(
  hole: Body,
  planets: Body[],
  reach: number,
  random: Random,
): boolean {
  const samples = 50;
  let noticed = 0;
  for (let i = 0; i < samples; i++) {
    const angle = 2 * Math.PI * random();
    const place = new Vector3(Math.cos(angle), 0, Math.sin(angle))
      .multiplyScalar(reach * 0.8)
      .add(hole.position);
    if (canNotice(place, hole, planets)) noticed++;
  }
  return noticed / samples > 0.6;
}

export function canNotice(place: Vector3, hole: Body, planets: Body[]): boolean {
  return place.distanceTo(hole.position) < reachFrom(place, hole.gm, planets);
}

/**
 * How far away a hole of strength `gm` could be and still be noticed from
 * `place`. Strong planets nearby drown it out, so there the reach is shorter.
 */
export function reachFrom(place: Vector3, gm: number, planets: Body[]): number {
  const total = new Vector3();
  for (const planet of planets) total.add(gravityAt(place, planet));
  const needed = Math.max(NOTICEABLE, NOTICEABLE_SHARE * total.length());
  return Math.sqrt(gm / needed); // strength = gm / distance^2, turned around
}

function placePlanets(random: Random, count: number, firstKind: number): PlanetPlan[] {
  const planets: PlanetPlan[] = [];
  while (planets.length < count) {
    const radius = 12 + random() * 16;
    const position = randomPlace(random);
    const clear =
      position.distanceTo(START) > 200 &&
      planets.every((p) => p.position.distanceTo(position) > p.radius + radius + 60);
    if (!clear) continue;
    planets.push({
      position,
      radius,
      gm: 1.5 * radius ** 3, // same material, so mass grows with volume
      // All different until we run out, so planets work as landmarks.
      kind: (firstKind + planets.length) % PLANET_KINDS.length,
    });
  }
  return planets;
}

/**
 * A place for the hole, equally likely in every direction AS SEEN FROM THE
 * START. Spreading holes evenly over the map sounds fairer, but ships start at
 * the edge facing the middle, so half of the holes ended up straight ahead.
 */
function holePlace(random: Random): Vector3 {
  const angle = WIDEST_ANGLE * (2 * random() - 1); // 0 is straight ahead
  // Distance from the start to the edge of the map in this direction.
  const edge = MAP_RADIUS * 0.9;
  const start = START.z;
  const farthest =
    start * Math.cos(angle) + Math.sqrt(edge ** 2 - (start * Math.sin(angle)) ** 2);
  // The square root again: farther out there is more room, so more holes.
  const nearest = Math.min(MIN_DISTANCE, farthest);
  const distance = Math.sqrt(
    nearest ** 2 + random() * (farthest ** 2 - nearest ** 2),
  );
  return new Vector3(
    START.x + distance * Math.sin(angle),
    MAP_HEIGHT * (2 * random() - 1),
    START.z - distance * Math.cos(angle),
  );
}

/** Evenly spread over the disc. Without sqrt, points would crowd the centre. */
export function randomPlace(random: Random): Vector3 {
  const angle = 2 * Math.PI * random();
  const distance = MAP_RADIUS * 0.9 * Math.sqrt(random());
  return new Vector3(
    distance * Math.cos(angle),
    MAP_HEIGHT * (2 * random() - 1),
    distance * Math.sin(angle),
  );
}
