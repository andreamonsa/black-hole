import * as THREE from "three";
import { BlackHole } from "./blackHole";
import { addLights } from "./environment";
import { FuelField } from "./fuel";
import { PLAYER_COLORS, showLobby, showMessage, showPlayer, showScore } from "./hud";
import { player1Keys, player2Keys } from "./keyboard";
import { Lens } from "./lens";
import { generateLevel, START } from "./level";
import { Match } from "./match";
import { listenToPhones, PhoneControls, phoneOrKeys } from "./phones";
import { bakePlanets, createPlanet, type Planet } from "./planet";
import { Player } from "./player";
import { showQrCodes } from "./qr";
import { SearchMap } from "./searchMap";
import { bakeSky, createSky } from "./sky";
import { sideBySideStart } from "./start";
import { StartGate } from "./startGate";

// ---- The world ----

// The three things every 3D program needs:
// a scene (what exists), a camera (where we look from; one per player),
// and a renderer (what turns the two into pixels).
const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ antialias: true });
// Treats brightness like film does: strong light fades to white, not flat colour.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

bakeSky(renderer);
bakePlanets(renderer);
addLights(renderer, scene);
const sky = createSky();
scene.add(sky);
const lens = new Lens();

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
  // The place to change (or let players choose) who flies what.
  new Player("shuttle", phoneOrKeys(phones[0], player1Keys), leftStart, 1),
  new Player("fighter", phoneOrKeys(phones[1], player2Keys), rightStart, 2),
];
for (const player of players) scene.add(player.ship, player.dust.points);

// Each player only gets what they explored themselves.
const maps = PLAYER_COLORS.map(
  (color, i) => new SearchMap(document.querySelector(`#map-${i + 1} canvas`)!, color),
);

// ---- Levels and score ----

const PLANET_SPIN = 0.02; // radians per second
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
  const lastHole = match.level > 1 ? hole?.position : undefined;
  const plan = generateLevel(seed, match.level, lastHole);
  planets = plan.planets.map((p) => createPlanet(p.position, p.radius, p.gm, p.kind));
  hole = new BlackHole(plan);
  // Its own seed, so changing the fuel never changes the planets.
  if (fuel) scene.remove(fuel.group); // canisters share their shape: keep it
  fuel = new FuelField(seed + match.level * 104729, planets, hole);
  scene.add(hole.mesh, fuel.group, ...planets.map((planet) => planet.mesh));

  for (const player of players) player.startLevel();
  for (const map of maps) map.clear(); // a crash keeps the map; a new level doesn't
  gate = new StartGate();
  result = "";
  showScore(match);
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
  showScore(match);
  resultLeft = RESULT_TIME;
  result =
    match.winner === null
      ? `Player ${finder + 1} found the black hole!`
      : `Player ${finder + 1} wins the match!\nPress Space to play again`;
}

// Space starts without phones (for testing on the keyboard), and a new match.
let skipPhones = false;
window.addEventListener("keydown", (event) => {
  if (event.code !== "Space") return;
  if (match.winner !== null) startMatch();
  else skipPhones = true;
});

// ---- Drawing ----

// Retina screens have several real pixels per CSS pixel. More looks sharper, but
// the cost grows with the square of this number. So we start high and step down
// if this Mac can't keep up: a smooth game matters more than a sharp one.
const SHARPNESS = [2, 1.5, 1.25, 1].filter((s) => s <= Math.max(1, devicePixelRatio));
const SLOW_FRAME = 1 / 50; // seconds
let slowFor = 0;

function keepSmooth(elapsed: number) {
  if (elapsed > 0.25) return; // a hidden tab, not a slow Mac
  slowFor = elapsed > SLOW_FRAME ? slowFor + elapsed : Math.max(0, slowFor - elapsed);
  if (slowFor < 1.5 || SHARPNESS.length === 1) return;
  SHARPNESS.shift();
  slowFor = 0;
  resize();
}

function resize() {
  renderer.setPixelRatio(SHARPNESS[0]);
  renderer.setSize(window.innerWidth, window.innerHeight);

  const width = window.innerWidth / players.length;
  lens.resize(width * SHARPNESS[0], window.innerHeight * SHARPNESS[0]);
  for (const { camera } of players) {
    // Each camera fills only its share of the width, or things look stretched.
    camera.aspect = width / window.innerHeight;
    camera.updateProjectionMatrix();
  }
}
window.addEventListener("resize", resize);
resize();

/** Draws the same scene once per player, each in their own part of the screen. */
function render(time: number) {
  const width = window.innerWidth / players.length;
  const height = window.innerHeight;

  renderer.setScissorTest(true);
  players.forEach(({ ship, camera }, i) => {
    lens.capture(renderer, scene, camera, hole!, sky);
    renderer.setViewport(i * width, 0, width, height); // where to draw
    renderer.setScissor(i * width, 0, width, height); // don't touch the rest
    hole!.showTo(ship.position, camera, time);
    renderer.render(scene, camera);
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
  for (const { mesh } of planets) mesh.rotation.y += PLANET_SPIN * dt;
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
  players.forEach((player, i) => {
    const { ship } = player;
    if (flying) maps[i].explore(ship.position, target.gm, planets, field.canisters);
    maps[i].draw(ship, field.canisters);
    showPlayer(i, player);
  });
  if (found.includes(true)) {
    const distance = (i: number) =>
      players[i].ship.position.distanceTo(target.position);
    const both = found[0] && found[1];
    endLevel(both ? (distance(0) <= distance(1) ? 0 : 1) : found.indexOf(true));
  }

  const lobby = gate.waiting && match.level === 1 && !result;
  showLobby(lobby);
  showMessage(lobby ? "" : result || gate.message);
}

startMatch();
let previousTime: number | undefined;

// Runs once per screen refresh. `now` is in milliseconds.
renderer.setAnimationLoop((now) => {
  const elapsed = previousTime === undefined ? 0 : (now - previousTime) / 1000;
  previousTime = now;
  // After a pause (say, a hidden tab) avoid one enormous jump.
  keepSmooth(elapsed);
  update(Math.min(elapsed, 0.1));
  render(now / 1000); // after moving everyone, so both halves show the same moment
});
