import * as THREE from "three";
import type { Stick } from "./stick";

const TURN_SPEED = 1.5; // radians per second
const MAX_PITCH = THREE.MathUtils.degToRad(80); // stop before straight up/down
const CAMERA_OFFSET = new THREE.Vector3(0, 4.2, 11.5); // above and behind the ship
const CAMERA_TILT = -0.13; // looks slightly down, so the wings are visible

/** Where a player is looking: yaw is left/right, pitch is up/down. */
export class View {
  private yaw = 0;
  private pitch = 0;

  turn(look: Stick, dt: number) {
    this.yaw -= look.x * TURN_SPEED * dt;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + look.y * TURN_SPEED * dt,
      -MAX_PITCH,
      MAX_PITCH,
    );
  }

  /** Back to looking straight ahead. */
  reset() {
    this.yaw = 0;
    this.pitch = 0;
  }

  /** Points the ship where the player looks. */
  aim(ship: THREE.Object3D) {
    // "YXZ" = yaw first, then pitch. This order keeps the horizon level.
    ship.rotation.set(this.pitch, this.yaw, 0, "YXZ");
  }

  /** Puts the camera behind the ship. */
  follow(ship: THREE.Object3D, camera: THREE.Camera) {
    camera.quaternion.copy(ship.quaternion);
    camera.rotateX(CAMERA_TILT);
    camera.position
      .copy(CAMERA_OFFSET)
      .applyQuaternion(ship.quaternion)
      .add(ship.position);
  }
}
