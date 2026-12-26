import { Vector3 } from "three";

/** Anything that pulls: a planet, a star, or the black hole. */
export interface Body {
  position: Vector3;
  /** How strongly it pulls: Newton's G times the body's mass, in one number. */
  gm: number;
}

/**
 * The acceleration that `body` gives to something at `shipPosition`.
 * It is a vector: it has a direction (where to) and a length (how strongly).
 */
export function gravityAt(shipPosition: Vector3, body: Body): Vector3 {
  // 1. The arrow from the ship to the body. We clone first because sub()
  //    changes the vector it is called on, and that would move the planet.
  const arrow = body.position.clone().sub(shipPosition);

  // 2. How long it is.
  const distance = arrow.length();

  // 3. How strong the pull is at that distance.
  const strength = body.gm / distance ** 2;

  // 4. Shrink the arrow to length 1, then stretch it to the strength.
  return arrow.normalize().multiplyScalar(strength);
}
