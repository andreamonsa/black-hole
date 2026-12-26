import * as THREE from "three";
import { readLook, readThrust } from "./keyboard";
import { hasCrashed, move, thrustFrom } from "./movement";
import { createPlanet } from "./planet";
import { createShip } from "./ship";
import { createStars } from "./stars";
import { View } from "./view";

// The three things every 3D program needs:
// a scene (what exists), a camera (where we look from),
// and a renderer (what turns the two into pixels).
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  60, // vertical field of view, in degrees
  1, // aspect ratio, set properly in resize()
  0.1, // anything closer than this isn't drawn
  5000, // anything farther than this isn't drawn
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
document.body.appendChild(renderer.domElement);

scene.add(createStars(3000, 2000));

// One strong light plays the sun; a weak one keeps the dark side visible.
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(1, 0.6, 0.8);
scene.add(sun, new THREE.AmbientLight(0x8899ff, 0.3));

const planet = createPlanet(new THREE.Vector3(35, 5, -120), 25, 50000, 0xc9713f);
scene.add(planet.mesh);

const ship = createShip(0xe8ecf5);
scene.add(ship);
const view = new View();

// Start by flying sideways, at the speed that gives a circular orbit:
// speed = sqrt(gm / distance). Slower falls closer, faster swings farther out.
const toPlanet = planet.position.clone().sub(ship.position);
const orbitSpeed = Math.sqrt(planet.gm / toPlanet.length());
const startPosition = ship.position.clone();
const startVelocity = new THREE.Vector3(0, 1, 0)
  .cross(toPlanet)
  .normalize()
  .multiplyScalar(orbitSpeed);
const flight = { position: ship.position, velocity: startVelocity.clone() };

function respawn() {
  flight.position.copy(startPosition);
  flight.velocity.copy(startVelocity); // or it would keep its crash speed
  view.reset();
  view.aim(ship);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  // Retina screens have several real pixels per CSS pixel. We cap it at 2
  // because the cost grows with the square of this number.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", resize);
resize();

let previousTime: number | undefined;

// Runs once per screen refresh. `now` is in milliseconds.
renderer.setAnimationLoop((now) => {
  const elapsed = previousTime === undefined ? 0 : (now - previousTime) / 1000;
  previousTime = now;
  // After a pause (say, a hidden tab) avoid one enormous jump.
  const dt = Math.min(elapsed, 0.1);

  view.turn(readLook(), dt);
  view.aim(ship);
  move(flight, [planet], thrustFrom(readThrust(), ship.quaternion), dt);
  if (hasCrashed(flight, [planet])) respawn();
  view.follow(ship, camera);

  renderer.render(scene, camera);
});
