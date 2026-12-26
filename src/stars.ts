import * as THREE from "three";

/**
 * Stars scattered over a huge sphere around the origin.
 * They have no gravity: they only give the eye something fixed to compare
 * against, because without a reference you can't tell that you are turning.
 */
export function createStars(count: number, radius: number): THREE.Points {
  const positions = new Float32Array(count * 3); // x, y, z for each star
  const direction = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    direction.randomDirection().multiplyScalar(radius);
    direction.toArray(positions, i * 3);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  // sizeAttenuation: false = same size at any distance, like real stars.
  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2,
    sizeAttenuation: false,
  });
  return new THREE.Points(geometry, material);
}
