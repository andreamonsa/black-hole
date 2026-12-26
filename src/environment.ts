import * as THREE from "three";
import { SUN } from "./sky";

/**
 * Metal has almost no colour of its own: you mostly see what it reflects. Real
 * space is black, so metal would look black too. We cheat like a photographer
 * and place a few lamps around the ships that only reflections can see.
 */
export function addLights(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x05070b);
  const lamp = (color: number, size: number, x: number, y: number, z: number) => {
    const material = new THREE.MeshBasicMaterial({ color });
    const box = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material);
    box.position.set(x, y, z);
    studio.add(box);
  };
  lamp(0xffffff, 5, 9, 6, 6);
  lamp(0x8fa8d8, 4, -9, 3, 2);
  lamp(0x9aa7c4, 4, 2, 2, -10);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, 0.03).texture;
  scene.environmentIntensity = 0.6;

  // One strong sun, as in space; the weak light keeps the dark side readable.
  const sun = new THREE.DirectionalLight(0xfff1df, 7.5);
  sun.position.copy(SUN);
  scene.add(sun, new THREE.AmbientLight(0x6a7c9c, 0.9));
}
