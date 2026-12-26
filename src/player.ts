import * as THREE from "three";
import type { Controls } from "./stick";
import { hasCrashed, move, thrustFrom, type Moving } from "./movement";
import type { Planet } from "./planet";
import { createShip } from "./ship";
import { View } from "./view";

/** Everything that belongs to one player: ship, camera, view and controls. */
export class Player {
  readonly ship: THREE.Group;
  readonly camera = new THREE.PerspectiveCamera(
    60, // vertical field of view, in degrees
    1, // aspect ratio, set when the window size is known
    0.1, // anything closer than this isn't drawn
    5000, // anything farther than this isn't drawn
  );
  private readonly view = new View();
  private readonly flight: Moving;

  constructor(
    color: number,
    private readonly controls: Controls,
    private readonly start: Moving,
  ) {
    this.ship = createShip(color);
    // Sharing the position means moving the flight also moves the drawn ship.
    this.flight = { position: this.ship.position, velocity: new THREE.Vector3() };
    this.respawn();
  }

  update(planets: Planet[], dt: number) {
    this.view.turn(this.controls.look(), dt);
    this.view.aim(this.ship);

    const thrust = thrustFrom(this.controls.thrust(), this.ship.quaternion);
    move(this.flight, planets, thrust, dt);
    if (hasCrashed(this.flight, planets)) this.respawn();

    this.view.follow(this.ship, this.camera);
  }

  private respawn() {
    this.flight.position.copy(this.start.position);
    this.flight.velocity.copy(this.start.velocity); // or it keeps its crash speed
    this.view.reset();
    this.view.aim(this.ship);
  }
}
