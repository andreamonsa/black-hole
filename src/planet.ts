import * as THREE from "three";
import type { Body } from "./gravity";

/** A planet you can see (mesh) that also pulls (position + gm). */
export interface Planet extends Body {
  radius: number;
  mesh: THREE.Mesh;
  color: string; // for the map, such as "#c9713f"
}

export function createPlanet(
  position: THREE.Vector3,
  radius: number,
  gm: number,
  color: number,
): Planet {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
  );
  mesh.position.copy(position);
  return {
    position: mesh.position,
    radius,
    gm,
    mesh,
    color: `#${new THREE.Color(color).getHexString()}`,
  };
}
