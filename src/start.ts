import { Vector3 } from "three";

/** Two starting places side by side around `center`, left one first. */
export function sideBySideStart(center: Vector3, gap: number): [Vector3, Vector3] {
  // Ships look along -Z at the start, so their left is -X.
  return [
    center.clone().add(new Vector3(-gap / 2, 0, 0)),
    center.clone().add(new Vector3(gap / 2, 0, 0)),
  ];
}
