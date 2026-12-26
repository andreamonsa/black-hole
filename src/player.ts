import * as THREE from "three";
import type { Controls, Stick } from "./stick";
import type { BlackHole } from "./blackHole";
import { Dust } from "./dust";
import { availablePush, burn, refill } from "./fuel";
import { MAP_HEIGHT, MAP_RADIUS } from "./level";
import { brakeFrom, keepInside, move, thrustFrom, touches, type Moving } from "./movement";
import type { Planet } from "./planet";
import { SHIPS, type ShipModel, type ShipName } from "./ships";
import { View } from "./view";

// How far the ship leans into a turn at full stick, in radians.
const BANK = 0.6; // roll, like a plane
const LEAD = 0.3; // nose points into the turn
const LEAN_SPEED = 7; // higher = snappier

// Some room around the outermost objects.
export const EDGE = MAP_RADIUS * 1.1;
const CEILING = MAP_HEIGHT + 30;
// Near the hole a ship can cross several units per frame and jump right over
// the edge we test for. So we move in small steps, however long the frame is.
const MAX_STEP = 1 / 240;
const CRASH_NOTICE = 1.5; // seconds

/** Everything that belongs to one player: ship, camera, view and controls. */
export class Player {
  /** Position and heading: what the physics and the camera use. */
  readonly ship = new THREE.Group();
  /** What you see. It leans inside `ship`, so looks never affect flying. */
  private readonly model: ShipModel;
  readonly camera = new THREE.PerspectiveCamera(
    60, // vertical field of view, in degrees
    1, // aspect ratio, set when the window size is known
    0.1, // anything closer than this isn't drawn
    5000, // anything farther than this isn't drawn
  );
  /** What this player should be told, or an empty text. */
  notice = "";
  readonly dust: Dust;
  /** From 0 (empty) to 1 (full). */
  fuel = 1;
  /** Counts crashes, so the screen can react to a new one. */
  crashes = 0;
  private crashNotice = 0;
  private power = 0; // how strongly the engine burns, for the flames
  private time = 0;
  private readonly view = new View();
  private readonly flight: Moving;

  constructor(
    shipName: ShipName,
    private readonly controls: Controls,
    private readonly start: THREE.Vector3,
    layer: number,
  ) {
    this.dust = new Dust(layer);
    this.camera.layers.enable(layer);
    this.model = SHIPS[shipName]();
    this.ship.add(this.model.group);
    // Sharing the position means moving the flight also moves the drawn ship.
    this.flight = { position: this.ship.position, velocity: new THREE.Vector3() };
    this.respawn();
  }

  /**
   * Until the level starts you can look around, but nothing moves the ship.
   * Returns true if the ship crossed the black hole's edge.
   */
  update(planets: Planet[], hole: BlackHole, flying: boolean, dt: number): boolean {
    const look = this.controls.look();
    this.view.turn(look, dt);
    this.view.aim(this.ship);
    this.lean(look, dt);
    const found = flying && this.fly(planets, hole, dt);
    this.burnEngine(flying, dt);
    this.view.follow(this.ship, this.camera);
    this.dust.update(this.ship.position);
    return found;
  }

  private fly(planets: Planet[], hole: BlackHole, dt: number): boolean {
    const stick = availablePush(this.controls.thrust(), this.fuel);
    this.fuel = burn(this.fuel, stick, dt);
    const thrust = thrustFrom(stick, this.ship.quaternion);
    const bodies = [...planets, hole];
    this.crashNotice -= dt;
    let atEdge = false;

    const steps = Math.ceil(dt / MAX_STEP);
    for (let i = 0; i < steps; i++) {
      move(this.flight, bodies, thrust, brakeFrom(stick), dt / steps);
      if (touches(this.flight, hole)) return true;
      if (planets.some((planet) => touches(this.flight, planet))) {
        this.respawn();
        this.crashNotice = CRASH_NOTICE;
        this.crashes++;
        break;
      }
      atEdge = keepInside(this.flight, EDGE, CEILING);
    }
    if (this.crashNotice > 0) this.notice = "Crashed";
    else if (atEdge) this.notice = "Edge of the map";
    else if (this.fuel === 0) this.notice = "Out of fuel: emergency engine";
    else this.notice = "";
    return false;
  }

  /** Tilts the drawn ship towards the turn, smoothly rather than at once. */
  private lean(look: Stick, dt: number) {
    const { rotation } = this.model.group;
    const ease = (from: number, to: number) =>
      THREE.MathUtils.damp(from, to, LEAN_SPEED, dt);
    rotation.x = ease(rotation.x, look.y * LEAD);
    rotation.y = ease(rotation.y, -look.x * LEAD);
    rotation.z = ease(rotation.z, -look.x * BANK);
  }

  private burnEngine(flying: boolean, dt: number) {
    const push = flying ? availablePush(this.controls.thrust(), this.fuel) : { x: 0, y: 0 };
    const wanted = Math.min(1, Math.hypot(push.x, push.y));
    this.power = THREE.MathUtils.damp(this.power, wanted, LEAN_SPEED, dt);
    this.time += dt;
    this.model.setPower(this.power, this.time);
  }

  collect(canisters: number) {
    for (let i = 0; i < canisters; i++) this.fuel = refill(this.fuel);
  }

  startLevel() {
    this.fuel = 1;
    this.respawn();
  }

  /** Back to the start, standing still. A crash doesn't change the fuel. */
  private respawn() {
    this.notice = "";
    this.crashNotice = 0;
    this.flight.position.copy(this.start);
    this.flight.velocity.set(0, 0, 0); // or it keeps its crash speed
    this.view.reset();
    this.view.aim(this.ship);
  }
}
