import * as THREE from "three";
import { bake } from "./bake";
import { NOISE } from "./noise";

/** Where the sunlight comes from. Everything in the scene must agree on it. */
export const SUN = new THREE.Vector3(0.75, 0.42, 0.5).normalize();

const nebula: THREE.IUniform<THREE.CubeTexture | null> = { value: null };
/** What any shader that uses `SKY` needs. */
export const skyUniforms = { nebula, sun: { value: SUN } };

/**
 * The colour of the sky in any direction. The black hole uses it too: to bend
 * starlight, it must be able to ask "what is over THERE?".
 */
export const SKY = /* glsl */ `
uniform samplerCube nebula;
uniform vec3 sun;
${NOISE}
vec3 stars(vec3 direction) {
  vec3 color = vec3(0);
  for (int layer = 0; layer < 2; layer++) {
    // Cut space into little boxes; a few of them hold a star.
    vec3 p = direction * (layer == 0 ? 90.0 : 190.0), box = floor(p);
    float luck = hash(box + 3.7);
    if (luck < 0.965) continue;
    vec3 place = vec3(hash(box + 1.3), hash(box + 5.1), hash(box + 9.2)) * 0.6 + 0.2;
    float bright = pow((luck - 0.965) / 0.035, 4.0) * 1.6 + 0.18;
    vec3 tint = mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.85, 0.68), hash(box + 2.2));
    color += tint * bright * smoothstep(0.2, 0.02, length(p - box - place));
  }
  return color;
}
vec3 sky(vec3 direction) {
  float toSun = max(dot(direction, sun), 0.0);
  vec3 glare = vec3(1.0, 0.93, 0.82) * (pow(toSun, 6000.0) * 6.0 + pow(toSun, 350.0) * 0.35);
  vec3 light = stars(direction) + textureCube(nebula, direction).rgb + glare;
  return pow(min(light, 1.0), vec3(0.6));
}`;

/** The faint band of our galaxy: soft, so a small picture is enough. */
export function bakeSky(renderer: THREE.WebGLRenderer) {
  nebula.value = bake(
    renderer,
    /* glsl */ `
    ${NOISE}
    vec4 paint(vec3 d) {
      float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.9, 0.25))) * 3.2, 2.0));
      float dust = clouds(d * 3.5 + 2.0);
      vec3 color = dust * dust * vec3(0.07, 0.06, 0.06)
        + pow(clouds(d * 9.0), 3.0) * vec3(0.08, 0.075, 0.08);
      return vec4(color * band * smoothstep(0.25, 0.7, dust + 0.15), 1.0);
    }`,
    256,
  );
}

/**
 * The background. It turns with you but never comes closer, because real stars
 * are so far away that flying towards them changes nothing.
 */
export function createSky(): THREE.Mesh {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 direction;
        void main() {
          direction = position;
          // mat3 drops the camera's position and keeps only its rotation.
          vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          gl_Position = place.xyww; // as far away as possible: behind everything
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 direction;
        ${SKY}
        void main() { gl_FragColor = vec4(sky(normalize(direction)), 1.0); }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 1; // after the planets, so hidden sky costs nothing
  return sky;
}
