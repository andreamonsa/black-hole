import * as THREE from "three";

/**
 * Runs a slow shader once and keeps the result as a picture wrapped around a
 * sphere (a "cube map"). Looking a colour up is far cheaper than working it
 * out again for millions of pixels, 60 times a second.
 *
 * `shader` must fill in `vec4 paint(vec3 direction)`.
 */
export function bake(
  renderer: THREE.WebGLRenderer,
  shader: string,
  size: number,
  uniforms: Record<string, THREE.IUniform> = {},
): THREE.CubeTexture {
  const target = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType, // finer steps than 8 bits, so bumps stay smooth
    generateMipmaps: true, // smaller copies, so far planets don't shimmer
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, // we are inside the sphere, looking out
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 direction;
      ${shader}
      void main() { gl_FragColor = paint(normalize(direction)); }`,
    blending: THREE.NoBlending, // alpha holds data here, not transparency
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), material);
  const scene = new THREE.Scene().add(ball);
  new THREE.CubeCamera(0.1, 10, target).update(renderer, scene);
  ball.geometry.dispose();
  material.dispose();
  return target.texture;
}
