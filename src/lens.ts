import * as THREE from "three";
import type { BlackHole } from "./blackHole";

/**
 * To bend the view behind the black hole we first need that view. So we draw
 * everything behind the hole into a hidden picture, which the hole's shader
 * then distorts. We only do this while the hole is on screen.
 */
export class Lens {
  private readonly picture = new THREE.WebGLRenderTarget(1, 1);
  private readonly frustum = new THREE.Frustum();
  private readonly area = new THREE.Sphere();
  private readonly matrix = new THREE.Matrix4();

  resize(width: number, height: number) {
    this.picture.setSize(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
  }

  /** `sky` stays out of the picture: the shader works out sharper stars itself. */
  capture(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    hole: BlackHole,
    sky: THREE.Object3D,
  ) {
    camera.updateMatrixWorld();
    const depth = -hole.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.matrix);
    this.area.set(hole.position, hole.lensRadius);
    hole.mesh.visible = depth > camera.near && this.frustum.intersectsSphere(this.area);
    if (!hole.mesh.visible) return;

    // Ignore everything nearer than the hole, such as your own ship.
    const near = camera.near;
    camera.near = depth;
    camera.updateProjectionMatrix();
    hole.mesh.visible = sky.visible = false;
    renderer.setRenderTarget(this.picture);
    renderer.setClearColor(0x000000, 0); // see-through where there's nothing
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    hole.mesh.visible = sky.visible = true;
    camera.near = near;
    camera.updateProjectionMatrix();
    hole.behind.value = this.picture.texture;
  }
}
