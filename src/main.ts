import * as THREE from "three";
import { player1Keys, player2Keys } from "./keyboard";
import { listenToPhones, PhoneControls, phoneOrKeys } from "./phones";
import { createPlanet } from "./planet";
import { Player } from "./player";
import { showQrCodes } from "./qr";
import { createStars } from "./stars";
import { sideBySideStart } from "./start";

// The three things every 3D program needs:
// a scene (what exists), a camera (where we look from; one per player),
// and a renderer (what turns the two into pixels).
const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ antialias: true });
document.body.appendChild(renderer.domElement);

scene.add(createStars(3000, 2000));

// One strong light plays the sun; a weak one keeps the dark side visible.
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(1, 0.6, 0.8);
scene.add(sun, new THREE.AmbientLight(0x8899ff, 0.3));

const planet = createPlanet(new THREE.Vector3(-20, 5, -120), 25, 50000, 0xc9713f);
scene.add(planet.mesh);

const [leftStart, rightStart] = sideBySideStart(new THREE.Vector3(), planet, 6);
// The phones steer; the keyboard stays as a backup.
const phones = [new PhoneControls(), new PhoneControls()];
listenToPhones(phones, showQrCodes);

const players = [
  new Player(0x5aa9ff, phoneOrKeys(phones[0], player1Keys), leftStart), // blue, left half
  new Player(0xffd24d, phoneOrKeys(phones[1], player2Keys), rightStart), // yellow, right half
];
for (const player of players) scene.add(player.ship);

function resize() {
  // Retina screens have several real pixels per CSS pixel. We cap it at 2
  // because the cost grows with the square of this number.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  for (const { camera } of players) {
    // Each camera fills only its share of the width, or things look stretched.
    camera.aspect = window.innerWidth / players.length / window.innerHeight;
    camera.updateProjectionMatrix();
  }
}
window.addEventListener("resize", resize);
resize();

/** Draws the same scene once per player, each in their own part of the screen. */
function render() {
  const width = window.innerWidth / players.length;
  const height = window.innerHeight;

  renderer.setScissorTest(true);
  players.forEach((player, i) => {
    renderer.setViewport(i * width, 0, width, height); // where to draw
    renderer.setScissor(i * width, 0, width, height); // don't touch the rest
    renderer.render(scene, player.camera);
  });
}

let previousTime: number | undefined;

// Runs once per screen refresh. `now` is in milliseconds.
renderer.setAnimationLoop((now) => {
  const elapsed = previousTime === undefined ? 0 : (now - previousTime) / 1000;
  previousTime = now;
  // After a pause (say, a hidden tab) avoid one enormous jump.
  const dt = Math.min(elapsed, 0.1);

  // Move everyone first, then draw, so both halves show the same moment.
  for (const player of players) player.update([planet], dt);
  render();
});
