import * as THREE from "three";

/** A simple placeholder ship. Its nose points along -Z, "forward" in Three.js. */
export function createShip(color: number): THREE.Group {
  const ship = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b3040 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x66ccff });

  // Cones are built pointing up (+Y), so we tip this one over to face -Z.
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.2, 16), hull);
  body.rotation.x = -Math.PI / 2;

  const wings = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1), dark);
  wings.position.z = 0.9;

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.8), dark);
  fin.position.set(0, 0.6, 1.1);

  const engine = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), glow);
  engine.position.z = 1.61;

  ship.add(body, wings, fin, engine);
  return ship;
}
