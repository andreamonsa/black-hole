import * as THREE from "three";
import { MAP_HEIGHT, reachFrom, START } from "./level";
import type { Planet } from "./planet";
import { EDGE } from "./player";

const SIZE = 440; // pixels, drawn at half that size so it's sharp on Retina

/**
 * How wide an area a ship checks around itself, seen from above.
 *
 * It only counts places where a hole would have been noticeable at ANY height,
 * even the farthest one. That's Pythagoras: `reach` is the long side, and the
 * greatest possible height difference is one of the short sides.
 */
export function checkedRadius(shipHeight: number, reach: number): number {
  const tallest = Math.abs(shipHeight) + MAP_HEIGHT;
  return Math.sqrt(Math.max(0, reach ** 2 - tallest ** 2));
}

/**
 * One player's map, seen from above with the start at the bottom. It lights up
 * where the player has been. The black hole is never drawn, on purpose.
 */
export class SearchMap {
  private readonly picture: CanvasRenderingContext2D;
  /** The explored area, kept apart so we only ever add to it. */
  private readonly explored: CanvasRenderingContext2D;
  private readonly found = new Set<Planet>();
  private readonly foundFuel = new Set<THREE.Object3D>();
  private readonly bolt = drawBolt();

  constructor(canvas: HTMLCanvasElement, private readonly color: string) {
    canvas.width = canvas.height = SIZE;
    this.picture = canvas.getContext("2d")!;
    const layer = document.createElement("canvas");
    layer.width = layer.height = SIZE;
    this.explored = layer.getContext("2d")!;
  }

  clear() {
    this.explored.clearRect(0, 0, SIZE, SIZE);
    this.found.clear();
    this.foundFuel.clear();
  }

  /** Adds everything the ship can check from where it is now. */
  explore(
    ship: THREE.Vector3,
    holeGm: number,
    planets: Planet[],
    canisters: THREE.Object3D[],
  ) {
    const radius = checkedRadius(ship.y, reachFrom(ship, holeGm, planets));
    this.explored.fillStyle = "#ffffff";
    circle(this.explored, ship, radius);
    const inside = ({ position }: { position: THREE.Vector3 }) =>
      Math.hypot(position.x - ship.x, position.z - ship.z) < radius;
    for (const planet of planets) if (inside(planet)) this.found.add(planet);
    for (const c of canisters) if (inside(c)) this.foundFuel.add(c);
  }

  /** The glass and the round shape come from the page's CSS. */
  draw(ship: THREE.Object3D, canisters: THREE.Object3D[]) {
    const { picture } = this;
    picture.clearRect(0, 0, SIZE, SIZE);
    picture.fillStyle = "rgba(8, 12, 20, 0.45)";
    picture.fillRect(0, 0, SIZE, SIZE);
    picture.globalAlpha = 0.34;
    picture.drawImage(this.explored.canvas, 0, 0);
    picture.globalAlpha = 1;

    picture.lineWidth = 2;
    picture.strokeStyle = "rgba(255, 255, 255, 0.13)"; // rings, to judge distance
    for (const share of [1 / 3, 2 / 3]) {
      ring(picture, SIZE / 2, SIZE / 2, (share * SIZE) / 2);
    }
    for (const planet of this.found) {
      picture.fillStyle = planet.color;
      circle(picture, planet.position, planet.radius);
      picture.strokeStyle = "rgba(255, 255, 255, 0.45)";
      picture.stroke();
    }
    picture.strokeStyle = "rgba(255, 255, 255, 0.8)"; // the start, where crashes send you back
    ring(picture, toMap(START.x), toMap(START.z), 6);
    for (const canister of canisters) {
      if (!this.foundFuel.has(canister)) continue;
      const { x, z } = canister.position;
      picture.drawImage(this.bolt, toMap(x) - BOLT / 2, toMap(z) - BOLT / 2);
    }
    this.drawShip(ship);
  }

  /** A dot in the player's colour, with a beam towards where the ship faces. */
  private drawShip(ship: THREE.Object3D) {
    const { picture, color } = this;
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(ship.quaternion);
    picture.save();
    picture.translate(toMap(ship.position.x), toMap(ship.position.z));
    picture.rotate(Math.atan2(ahead.x, -ahead.z));
    const beam = picture.createLinearGradient(0, 0, 0, -60);
    beam.addColorStop(0, `${color}b0`); // the last two digits are transparency
    beam.addColorStop(1, `${color}00`);
    picture.fillStyle = beam;
    picture.beginPath();
    picture.moveTo(0, 0);
    picture.lineTo(-28, -60);
    picture.lineTo(28, -60);
    picture.fill();
    for (const [radius, fill] of [[13, "#ffffff"], [9, color]] as const) {
      picture.fillStyle = fill;
      picture.beginPath();
      picture.arc(0, 0, radius, 0, 2 * Math.PI);
      picture.fill();
    }
    picture.restore();
  }
}

const BOLT = 48; // pixels, including its glow

/** Drawn once and then copied, because drawing glows every frame is slow. */
function drawBolt(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = BOLT;
  const on = canvas.getContext("2d")!;
  on.translate(BOLT / 2, BOLT / 2);
  on.shadowColor = "#6fb0ff";
  on.shadowBlur = 14;
  on.fillStyle = "#ffffff";
  on.beginPath();
  for (const [x, y] of [[4, -13], [-8, 1.5], [-1, 1.5], [-4, 13], [8, -2.5], [1, -2.5]]) {
    on.lineTo(x, y);
  }
  on.fill();
  on.fill(); // twice, for a stronger glow
  return canvas;
}

function ring(on: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  on.beginPath();
  on.arc(x, y, radius, 0, 2 * Math.PI);
  on.stroke();
}

/** From a place in the world (x or z) to a pixel on the map. */
function toMap(coordinate: number): number {
  return (coordinate / EDGE + 1) * (SIZE / 2);
}

function circle(on: CanvasRenderingContext2D, at: THREE.Vector3, radius: number) {
  on.beginPath();
  on.arc(toMap(at.x), toMap(at.z), (radius / EDGE) * (SIZE / 2), 0, 2 * Math.PI);
  on.fill();
}
