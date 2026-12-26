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
    this.explored.fillStyle = this.color;
    circle(this.explored, ship, radius);
    const inside = ({ position }: { position: THREE.Vector3 }) =>
      Math.hypot(position.x - ship.x, position.z - ship.z) < radius;
    for (const planet of planets) if (inside(planet)) this.found.add(planet);
    for (const c of canisters) if (inside(c)) this.foundFuel.add(c);
  }

  draw(ship: THREE.Object3D, canisters: THREE.Object3D[]) {
    const { picture } = this;
    picture.clearRect(0, 0, SIZE, SIZE);

    // Everything below stays inside the round map.
    picture.save();
    picture.beginPath();
    picture.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, 2 * Math.PI);
    picture.clip();
    picture.fillStyle = "rgba(8, 12, 26, 0.85)";
    picture.fillRect(0, 0, SIZE, SIZE);
    picture.globalAlpha = 0.35;
    picture.drawImage(this.explored.canvas, 0, 0);
    picture.globalAlpha = 1;

    for (const planet of this.found) {
      picture.fillStyle = planet.color;
      circle(picture, planet.position, planet.radius);
    }
    picture.fillStyle = "#5dff9b";
    for (const canister of canisters) {
      if (this.foundFuel.has(canister)) circle(picture, canister.position, 11);
    }
    picture.strokeStyle = "#c9d1e6"; // the start, where crashes send you back
    picture.lineWidth = 2;
    picture.strokeRect(toMap(START.x) - 5, toMap(START.z) - 5, 10, 10);
    this.drawShip(ship);
    picture.restore();

    picture.strokeStyle = "#39415a";
    picture.lineWidth = 3;
    picture.beginPath();
    picture.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, 2 * Math.PI);
    picture.stroke();
  }

  /** An arrowhead that points where the ship is facing. */
  private drawShip(ship: THREE.Object3D) {
    const { picture } = this;
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(ship.quaternion);
    picture.save();
    picture.translate(toMap(ship.position.x), toMap(ship.position.z));
    picture.rotate(Math.atan2(ahead.x, -ahead.z));
    picture.fillStyle = "#ffffff";
    picture.beginPath();
    picture.moveTo(0, -13);
    picture.lineTo(9, 10);
    picture.lineTo(0, 5);
    picture.lineTo(-9, 10);
    picture.fill();
    picture.restore();
  }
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
