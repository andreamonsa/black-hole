import * as THREE from "three";
import type { Body } from "./gravity";
import { NOTICEABLE, type LevelPlan } from "./level";
import { SKY, skyUniforms } from "./sky";

/** Our universe's speed of light. Tiny, so that black holes come out big. */
const LIGHT_SPEED = 90;
const MAX_GROWTH = 6;
const NEAR_GLOW = 0.5; // how bright the ring gets once you are close

/**
 * The event horizon: the distance at which escaping would take more than the
 * speed of light. This is the real formula (the "Schwarzschild radius").
 */
export function horizonRadius(gm: number): number {
  return (2 * gm) / LIGHT_SPEED ** 2;
}

/**
 * How many times stronger the hole is after `seconds`. It holds steady for the
 * target time, then doubles again and again, so no search lasts forever.
 */
export function growth(seconds: number, targetTime: number): number {
  const late = Math.max(0, seconds - targetTime);
  return Math.min(MAX_GROWTH, 2 ** (late / (targetTime / 2)));
}

/**
 * How bright the gas looks, from 0 to 1. `glow` is what the level allows from
 * afar; `closeness` goes from 0 (out of reach) to 1 (touching). Squaring makes
 * faint things much fainter, so on level 3 you can't just look for the hole.
 */
export function brightness(glow: number, closeness: number): number {
  return Math.min(1, 2 * Math.max(glow, NEAR_GLOW * closeness)) ** 2;
}

/**
 * Light can't escape from much farther out than the horizon itself, so the
 * black disc you SEE is 2.6 times as wide as it. In the game the black disc and
 * the place where you fall in must match, so we draw a smaller horizon.
 */
const SHADOW = 2.6;
/** How far out light visibly bends, in (drawn) horizon sizes. */
const LENS = 12;

export class BlackHole implements Body {
  readonly position: THREE.Vector3;
  gm: number;
  /** A flat picture that always faces the viewer. The shader does the rest. */
  readonly mesh: THREE.Mesh;
  /** What is behind the hole, seen without it. Filled in by the lens. */
  readonly behind: THREE.IUniform<THREE.Texture | null> = { value: null };
  private readonly startGm: number;
  private readonly targetTime: number;
  private readonly glow: number;
  private readonly toScreen = new THREE.Matrix4();
  private readonly heat = { value: 0 };
  private readonly time = { value: 0 };
  private readonly horizon = { value: 1 };
  private age = 0;

  constructor({ hole, targetTime, glow }: LevelPlan) {
    this.startGm = this.gm = hole.gm;
    this.targetTime = targetTime;
    this.glow = glow;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          ...skyUniforms,
          center: { value: hole.position },
          horizon: this.horizon,
          heat: this.heat,
          time: this.time,
          behind: this.behind,
          toScreen: { value: this.toScreen },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      }),
    );
    this.mesh.renderOrder = 2; // after the sky, before the engine flames
    this.mesh.position.copy(hole.position);
    this.position = this.mesh.position;
    this.resize();
  }

  get radius(): number {
    return horizonRadius(this.gm);
  }

  /** How far away its pull is still noticeable. */
  get reach(): number {
    return Math.sqrt(this.gm / NOTICEABLE);
  }

  /** The radius of everything the hole visibly changes. */
  get lensRadius(): number {
    return this.horizon.value * LENS;
  }

  /**
   * The disc of hot gas brightens as a player gets close, even on levels where
   * it can't be seen from afar. Called for each player before drawing.
   */
  showTo(viewer: THREE.Vector3, camera: THREE.PerspectiveCamera, time: number) {
    const closeness = 1 - viewer.distanceTo(this.position) / this.reach;
    this.heat.value = brightness(this.glow, closeness);
    this.time.value = time;
    this.mesh.lookAt(camera.position);
    this.toScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  }

  update(dt: number) {
    this.age += dt;
    this.gm = this.startGm * growth(this.age, this.targetTime);
    this.resize();
  }

  private resize() {
    this.horizon.value = this.radius / SHADOW;
    this.mesh.scale.setScalar(this.lensRadius);
  }
}

const VERTEX = /* glsl */ `
varying vec3 place;
varying vec2 spot;
void main() {
  spot = position.xy;
  vec4 world = modelMatrix * vec4(position, 1.0);
  place = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/**
 * For every pixel we follow a ray of light BACKWARDS, from the eye out into
 * space, and let gravity bend it on the way. Three things can happen:
 *  - it falls in: no light can come from there, so the pixel is black;
 *  - it crosses the disc of hot gas: we add the disc's light;
 *  - it escapes: we show whatever lies in the direction it ends up going.
 * The famous arch over the hole appears by itself: it's the back of the disc.
 */
const FRAGMENT = /* glsl */ `
uniform vec3 center;
uniform float horizon, heat, time;
uniform sampler2D behind;
uniform mat4 toScreen;
varying vec3 place;
varying vec2 spot;
${SKY}

/**
 * What lies in this direction. Planets are only a little farther away than the
 * hole, so bending shifts them less than the stars, which are endlessly far.
 */
vec3 background(vec3 straight, vec3 bent) {
  vec3 direction = normalize(bent);
  vec3 nearby = mix(straight, bent, 0.12);
  vec3 color = sky(direction);
  vec4 clip = toScreen * vec4(nearby, 0.0);
  vec2 at = clip.xy / clip.w * 0.5 + 0.5;
  bool onScreen = clip.w > 0.0 && all(greaterThan(at, vec2(0))) && all(lessThan(at, vec2(1)));
  if (!onScreen) return color;
  vec4 object = texture2D(behind, at); // planets and fuel; empty where there's sky
  return mix(color, object.rgb, min(object.a, 1.0));
}

/** Light of the disc at this point, and how solid the gas is there. */
vec4 disc(vec3 at, vec3 ray) {
  float r = length(at);
  float angle = time * 1.6 / pow(r, 1.5) + 3.0 * log(r); // the inside spins faster
  float c = cos(angle), s = sin(angle);
  vec3 turned = vec3(at.x * c - at.z * s, 0.0, at.x * s + at.z * c) / r;
  float streaks = 0.45 + 0.55 * noise(vec3(r * 7.0, turned.x * 2.0, turned.z * 2.0))
    + 0.5 * clouds(vec3(turned.x * 3.0, r * 2.4, turned.z * 3.0));
  float edges = smoothstep(2.5, 3.1, r) * smoothstep(8.2, 4.2, r);
  // Gas moving towards you looks brighter.
  float towards = 1.0 + 0.45 * dot(normalize(cross(vec3(0, 1, 0), at)), -normalize(ray));
  vec3 color = mix(vec3(1.0, 0.34, 0.09), vec3(1.0, 0.86, 0.66), smoothstep(6.5, 2.6, r));
  float solid = clamp(edges * streaks * 1.05, 0.0, 0.96);
  return vec4(color * streaks * towards * towards * (1.1 + 3.0 / r), solid * heat);
}

void main() {
  float out_ = length(spot);
  if (out_ > 0.97) discard;
  const mat3 TILT = mat3(0.976, 0.218, 0, -0.218, 0.976, 0, 0, 0, 1)
    * mat3(1, 0, 0, 0, 0.992, 0.130, 0, -0.130, 0.992);

  // Work in horizon sizes, with the disc lying flat.
  vec3 straight = normalize(place - cameraPosition);
  vec3 eye = (cameraPosition - center) / horizon;
  const float FAR = 14.0; // farther out the bending is too small to matter
  float b = dot(eye, straight), c = dot(eye, eye) - FAR * FAR;
  float root = b * b - c;
  if (c > 0.0 && root > 0.0) eye += straight * (-b - sqrt(root));
  vec3 p = eye * TILT, v = straight * TILT;
  vec3 spin = cross(p, v);
  float spin2 = dot(spin, spin);

  vec3 glow = vec3(0);
  float clear = 1.0; // how much light still gets through the gas
  bool swallowed = false;
  for (int i = 0; i < 150; i++) {
    float r = length(p);
    if (r < 1.02) { swallowed = true; break; }
    if (r > FAR + 1.0 && dot(p, v) > 0.0) break;
    float stride = clamp(r * 0.11, 0.035, 0.9); // small steps where it bends most
    vec3 before = p;
    v -= 1.5 * spin2 * p / pow(r, 5.0) * stride; // Einstein's correction to Newton
    p += v * stride;
    if (before.y * p.y >= 0.0) continue;
    vec3 at = mix(before, p, before.y / (before.y - p.y)); // crossed the disc here
    float size = length(at);
    if (size < 2.5 || size > 8.2) continue;
    vec4 gas = disc(at, v);
    glow += clear * gas.a * gas.rgb;
    clear *= 1.0 - gas.a;
  }

  // Towards the rim, blend back to the unbent view so no edge shows.
  float bend = smoothstep(0.95, 0.55, out_);
  // A hidden hole must not give itself away: from afar it only blocks stars.
  float shown = min(1.0, heat * 2.0);
  bend *= shown;
  vec3 color = 1.0 - exp(-glow * 1.55);
  if (!swallowed) color += clear * background(straight, mix(straight, normalize(TILT * v), bend));
  else color += (1.0 - shown) * pow(textureCube(nebula, straight).rgb, vec3(0.6));
  gl_FragColor = vec4(color, 1.0);
}`;
