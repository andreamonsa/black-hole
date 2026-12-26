import * as THREE from "three";
import { bake } from "./bake";
import type { Body } from "./gravity";
import { NOISE } from "./noise";
import { PLANET_KINDS } from "./planetKinds";
import { SUN } from "./sky";

/** A planet you can see (mesh) that also pulls (position + gm). */
export interface Planet extends Body {
  radius: number;
  mesh: THREE.Mesh;
  color: string; // for the map, such as "#c9713f"
}

/** One painted surface per kind, shared by all planets of that kind. */
const surfaces = PLANET_KINDS.map(
  (): THREE.IUniform<THREE.CubeTexture | null> => ({ value: null }),
);

/** Paints every kind of planet once. Red, green, blue + height of the ground. */
export function bakePlanets(renderer: THREE.WebGLRenderer) {
  surfaces.forEach((surface, kind) => {
    surface.value = bake(renderer, PAINT, 768, { kind: { value: kind } });
  });
}

const PAINT = /* glsl */ `
uniform int kind;
${NOISE}
vec4 paint(vec3 p) {
  float f = clouds(p * 4.0), h = 0.0;
  vec3 c;
  if (kind == 0) { // gas giant: stripes, bent a little by turbulence
    float y = p.y * 5.0 + clouds(vec3(p.x * 2.0, p.y * 9.0, p.z * 2.0)) * 1.5;
    c = mix(vec3(0.42, 0.17, 0.08), vec3(0.85, 0.62, 0.42),
      smoothstep(0.2, 0.75, noise(vec3(1.0, y * 2.1, 4.0))));
    c = mix(c, vec3(0.95, 0.88, 0.78), smoothstep(0.14, 0.02, abs(p.y - 0.3 + 0.03 * f)));
    c *= 0.72 + 0.5 * clouds(vec3(p.x * 5.0, p.y * 34.0, p.z * 5.0));
  } else if (kind == 1) { // cloudy green
    h = clouds(p * 4.0 + clouds(p * 5.0) * 2.0);
    c = mix(vec3(0.012, 0.055, 0.045), vec3(0.05, 0.16, 0.12), f);
    c = mix(c, vec3(0.62, 0.67, 0.66), smoothstep(0.5, 0.75, h));
  } else if (kind == 2) { // dark copper
    h = clouds(p * 4.5 + clouds(p * 3.0) * 1.5);
    c = mix(vec3(0.045, 0.065, 0.1), vec3(0.62, 0.36, 0.18), smoothstep(0.52, 0.72, h));
  } else if (kind == 3) { // rocky
    h = clouds(p * 6.0) + 0.35 * clouds(p * 22.0);
    c = mix(vec3(0.38, 0.28, 0.21), vec3(0.72, 0.58, 0.47), h * 0.85);
  } else if (kind == 4) { // crimson, with bright veins
    h = clouds(p * 5.0);
    float vein = pow(1.0 - abs(2.0 * h - 1.0), 7.0);
    c = mix(vec3(0.07, 0.008, 0.025), vec3(0.15, 0.012, 0.045), f * 1.2);
    c += vein * vec3(0.19, 0.025, 0.07);
  } else { // spotted ice
    h = clouds(p * 3.0);
    c = mix(vec3(0.72, 0.7, 0.67) * (0.75 + 0.35 * f), vec3(0.4, 0.2, 0.12),
      smoothstep(0.56, 0.62, h));
  }
  return vec4(c, h);
}`;

const ROCKY = 3;

export function createPlanet(
  position: THREE.Vector3,
  radius: number,
  gm: number,
  kind: number,
): Planet {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      surface: surfaces[kind],
      sun: { value: SUN },
      bumps: { value: kind === 0 ? 0 : kind === ROCKY ? 0.09 : 0.035 },
      shine: { value: kind === ROCKY ? 0.01 : 0.05 },
    },
    // All light is worked out in the planet's own space, where the painted
    // surface never moves. So we turn the sun and the viewer around instead.
    vertexShader: /* glsl */ `
      uniform vec3 sun;
      varying vec3 up, toSun, toViewer;
      void main() {
        up = normalize(position);
        mat3 undoTurn = transpose(mat3(modelMatrix));
        toSun = undoTurn * sun;
        toViewer = undoTurn * (cameraPosition - modelMatrix[3].xyz) - position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform samplerCube surface;
      uniform float bumps, shine;
      varying vec3 up, toSun, toViewer;
      void main() {
        vec3 n = normalize(up), viewer = normalize(toViewer);
        vec4 ground = textureCube(surface, n);
        // Slopes facing the sun look brighter: that is all a bump is.
        const float STEP = 0.006;
        vec3 slope = vec3(
          textureCube(surface, n + vec3(STEP, 0, 0)).a,
          textureCube(surface, n + vec3(0, STEP, 0)).a,
          textureCube(surface, n + vec3(0, 0, STEP)).a) - ground.a;
        slope /= STEP;
        vec3 bumpy = normalize(n - bumps * (slope - dot(slope, n) * n));

        float day = smoothstep(-0.08, 0.3, dot(n, toSun));
        float light = max(dot(bumpy, toSun), 0.0) * 1.75 * day;
        float edge = pow(1.0 - max(dot(n, viewer), 0.0), 3.5);
        vec3 haze = mix(ground.rgb, vec3(0.6, 0.75, 1.0), 0.5);
        vec3 color = ground.rgb * (light + 0.03) // never fully black: you
          + haze * edge * (day * 0.5 + 0.05)     // must see what you may hit
          + shine * pow(max(dot(reflect(-toSun, bumpy), viewer), 0.0), 24.0) * day;
        gl_FragColor = vec4(pow(1.0 - exp(-color * 1.25), vec3(1.0 / 2.2)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), material);
  mesh.position.copy(position);
  mesh.rotation.set(0, position.x, 0.25); // so two of a kind don't look the same
  return { position: mesh.position, radius, gm, mesh, color: PLANET_KINDS[kind].mapColor };
}
