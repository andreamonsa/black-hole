import * as THREE from "three";
import { BlackHole } from "./blackHole";
import { FuelField } from "./fuel";
import { player1Keys, player2Keys } from "./keyboard";
import { generateLevel, START } from "./level";
import { Match } from "./match";
import { listenToPhones, PhoneControls, phoneOrKeys } from "./phones";
import { createPlanet, type Planet } from "./planet";
import { Player } from "./player";
import { showQrCodes } from "./qr";
import { SearchMap } from "./searchMap";
import { createStars } from "./stars";
import { sideBySideStart } from "./start";
import { StartGate } from "./startGate";

// ---- The world ----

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

// ---- The players ----

// The phones steer; the keyboard stays as a backup.
const phones = [new PhoneControls(), new PhoneControls()];
let everyoneReady = false;
listenToPhones(phones, (status) => {
  showQrCodes(status);
  everyoneReady = status.every((player) => player.connected);
});

const [leftStart, rightStart] = sideBySideStart(START, 6);
const players = [
  new Player(0x5aa9ff, phoneOrKeys(phones[0], player1Keys), leftStart, 1), // blue
  new Player(0xffd24d, phoneOrKeys(phones[1], player2Keys), rightStart, 2), // yellow
];
for (const player of players) scene.add(player.ship, player.dust.points);

// Each player only gets what they explored themselves.
const maps = [
  new SearchMap(document.querySelector("#map-1")!, "#5aa9ff"),
  new SearchMap(document.querySelector("#map-2")!, "#ffd24d"),
];

// ---- Levels and score ----

const RESULT_TIME = 4; // seconds to celebrate before the next level

// Open the game with ?seed=123 to play the same levels again.
const urlSeed = new URLSearchParams(location.search).get("seed");
let match: Match;
let seed: number;
let gate: StartGate;
let planets: Planet[] = [];
let hole: BlackHole | undefined;
let fuel: FuelField | undefined;
let result = ""; // shown once someone finds the hole
let resultLeft = 0;

function startMatch() {
  match = new Match();
  seed = urlSeed ? Number(urlSeed) || 0 : Math.floor(Math.random() * 1e6);
  console.info(`Replay these levels with ?seed=${seed}`);
  startLevel();
}

function startLevel() {
  for (const old of [...planets.map((planet) => planet.mesh), hole?.mesh]) {
    if (old) remove(old);
  }
  const plan = generateLevel(seed, match.level);
  planets = plan.planets.map((p) => createPlanet(p.position, p.radius, p.gm, p.color));
  hole = new BlackHole(plan);
  // Its own seed, so changing the fuel never changes the planets.
  if (fuel) scene.remove(fuel.group); // canisters share their shape: keep it
  fuel = new FuelField(seed + match.level * 104729, planets, hole);
  scene.add(hole.mesh, fuel.group, ...planets.map((planet) => planet.mesh));

  for (const player of players) player.startLevel();
  for (const map of maps) map.clear(); // a crash keeps the map; a new level doesn't
  gate = new StartGate();
  result = "";
  showScore();
}

/** The graphics card doesn't free memory by itself, so we have to ask. */
function remove(object: THREE.Object3D) {
  scene.remove(object);
  object.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    part.geometry.dispose();
    part.material.dispose();
  });
}

function endLevel(finder: number) {
  match.award(finder);
  showScore();
  resultLeft = RESULT_TIME;
  result =
    match.winner === null
      ? `Player ${finder + 1} found the black hole!`
      : `Player ${finder + 1} wins the match! Press Space to play again`;
}

// Space starts without phones (for testing on the keyboard), and a new match.
let skipPhones = false;
window.addEventListener("keydown", (event) => {
  if (event.code !== "Space") return;
  if (match.winner !== null) startMatch();
  else skipPhones = true;
});

// ---- Text on the screen ----

const byId = (id: string) => document.getElementById(id)!;
/** Only touches the page when the text really changed: that's slow work. */
function setText(id: string, text: string) {
  const element = byId(id);
  if (element.textContent !== text) element.textContent = text;
}

function showScore() {
  setText("score-1", String(match.scores[0]));
  setText("score-2", String(match.scores[1]));
  setText("level", `Level ${match.level}`);
}

const fuelBars = [byId("fuel-1"), byId("fuel-2")];
function showFuel(player: number, fuel: number) {
  const bar = fuelBars[player];
  bar.style.transform = `scaleX(${fuel})`;
  bar.classList.toggle("low", fuel < 0.25);
}

// ---- Drawing ----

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
    hole!.showTo(player.ship.position);
    renderer.render(scene, player.camera);
  });
}

// ---- The game loop ----

/** Moves the whole game forward by `dt` seconds. */
function update(dt: number) {
  if (result) {
    resultLeft -= dt;
    if (resultLeft <= 0 && match.winner === null) startLevel(); // clears `result`
  }
  if (!result) gate.update(everyoneReady || skipPhones, dt);

  const flying = gate.started && !result;
  const target = hole!;
  const field = fuel!;
  if (flying) {
    target.update(dt);
    field.update(dt);
  }

  // Everyone moves before we look for a finder, so player 1 has no advantage.
  const found = players.map((player) => player.update(planets, target, flying, dt));
  if (flying) {
    const collected = field.collect(players.map((player) => player.ship.position));
    players.forEach((player, i) => player.collect(collected[i]));
  }
  players.forEach(({ ship, fuel }, i) => {
    if (flying) maps[i].explore(ship.position, target.gm, planets, field.canisters);
    maps[i].draw(ship, field.canisters);
    showFuel(i, fuel);
  });
  if (found.includes(true)) {
    const distance = (i: number) =>
      players[i].ship.position.distanceTo(target.position);
    const both = found[0] && found[1];
    endLevel(both ? (distance(0) <= distance(1) ? 0 : 1) : found.indexOf(true));
  }

  setText("message", result || gate.message);
  players.forEach((player, i) => setText(`notice-${i + 1}`, player.notice));
}

startMatch();
let previousTime: number | undefined;

// Runs once per screen refresh. `now` is in milliseconds.
renderer.setAnimationLoop((now) => {
  const elapsed = previousTime === undefined ? 0 : (now - previousTime) / 1000;
  previousTime = now;
  // After a pause (say, a hidden tab) avoid one enormous jump.
  update(Math.min(elapsed, 0.1));
  render(); // after moving everyone, so both halves show the same moment
});
