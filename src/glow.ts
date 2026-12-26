import * as THREE from "three";

const square = new THREE.PlaneGeometry(1, 1);

/** A colour exactly as written, for shaders that skip Three.js's conversions. */
export const rawColor = (hex: number) =>
  new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

/**
 * A soft ball of light that always faces the camera. It never looks smaller
 * than `least` times its distance, so important things stay visible from afar.
 */
export function createGlow(color: number, size: number, strength: number, least = 0) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      color: { value: rawColor(color) },
      size: { value: size },
      least: { value: least },
      strength: { value: strength },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending, // light adds up, it never covers
    vertexShader: /* glsl */ `
      uniform float size, least;
      varying vec2 spot;
      void main() {
        spot = uv * 2.0 - 1.0;
        vec4 center = modelViewMatrix * vec4(0, 0, 0, 1);
        center.xy += position.xy * max(size, -center.z * least);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float strength;
      varying vec2 spot;
      void main() {
        float inside = max(0.0, 1.0 - length(spot));
        gl_FragColor = vec4(color, strength * (pow(inside, 3.0) + pow(inside, 12.0)));
      }`,
  });
  const glow = new THREE.Mesh(square, material);
  glow.frustumCulled = false; // its real size is only known in the shader
  glow.renderOrder = 3; // on top of the black hole's picture
  return glow;
}
