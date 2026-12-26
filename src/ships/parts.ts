import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createGlow, rawColor } from "../glow";

/** What the game needs from any ship. A new ship only has to provide this. */
export interface ShipModel {
  /** The nose points along -Z, "forward" in Three.js. */
  group: THREE.Group;
  /** Engine flames, from 0 (idle) to 1 (full thrust). `time` makes them flicker. */
  setPower(power: number, time: number): void;
}

export type Point = [number, number];
type Triple = [number, number, number];

/** Turns something built pointing up (+Y) so that it points forward (-Z). */
export const FORWARD: Triple = [-Math.PI / 2, 0, 0];

/** Collects a ship's many small parts, then glues them into a few big ones. */
export class Parts {
  private readonly shapes = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(
    shape: THREE.BufferGeometry,
    material: THREE.Material,
    at: Triple = [0, 0, 0],
    turn: Triple = [0, 0, 0],
    scale: Triple = [1, 1, 1],
  ) {
    const place = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...scale),
    );
    const flat = shape.index ? shape.toNonIndexed() : shape;
    const list = this.shapes.get(material) ?? [];
    list.push(flat.applyMatrix4(place));
    this.shapes.set(material, list);
  }

  /** A thin rod between two points: panel lines and light strips. */
  rod(from: Triple, to: Triple, thickness: number, material: THREE.Material) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const shape = new THREE.CylinderGeometry(thickness, thickness, a.distanceTo(b), 8);
    const along = b.clone().sub(a).normalize();
    shape.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along),
    );
    const middle = a.lerp(b, 0.5);
    this.add(shape, material, [middle.x, middle.y, middle.z]);
  }

  /** One mesh per material: every mesh is an extra order to the graphics card. */
  build(scale: number, flames: THREE.Object3D[]): THREE.Group {
    const group = new THREE.Group();
    for (const [material, shapes] of this.shapes) {
      group.add(new THREE.Mesh(mergeGeometries(shapes), material));
    }
    group.add(...flames);
    group.scale.setScalar(scale);
    return group;
  }
}

/** A round body: draw half its outline (tip first) and spin it like pottery. */
export function turned(outline: Point[], segments = 40): THREE.BufferGeometry {
  const points = outline.map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  return new THREE.LatheGeometry(points, segments);
}

/** A flat plate with soft edges, cut out along an outline: wings and panels. */
export function plate(outline: Point[], depth: number, soft: number) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelSize: soft,
    bevelThickness: soft,
    bevelSegments: 2,
  }).translate(0, 0, -depth / 2);
}

export const paint = (color: number, roughness: number, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
export const light = (color: number) => new THREE.MeshBasicMaterial({ color });

const flameShape = turned([[0, 1], [0.5, 0.68], [0.86, 0.35], [1, 0.14], [0.75, 0.02], [0, 0]], 20);

/** An engine flame at `at`, pointing backwards. */
export function createFlame(
  at: Triple,
  width: number,
  length: number,
  outer: number,
  inner: number,
): THREE.Group {
  const flame = new THREE.Group();
  flame.position.set(...at);
  const cone = (w: number, l: number, color: number, strength: number) => {
    const material = new THREE.ShaderMaterial({
      uniforms: { color: { value: rawColor(color) }, strength: { value: strength } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying float along;
        varying vec3 n, viewer;
        void main() {
          along = position.y;
          vec4 place = modelViewMatrix * vec4(position, 1.0);
          n = normalize(normalMatrix * normal);
          viewer = normalize(-place.xyz);
          gl_Position = projectionMatrix * place;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float strength;
        varying float along;
        varying vec3 n, viewer;
        void main() {
          float soft = pow(abs(dot(n, viewer)), 1.3) * pow(max(0.0, 1.0 - along), 1.4);
          gl_FragColor = vec4(color * strength * soft, 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(flameShape, material);
    mesh.rotation.x = Math.PI / 2;
    mesh.scale.set(w, l, w);
    mesh.renderOrder = 3;
    flame.add(mesh);
  };
  cone(width * 1.25, length, outer, 0.62);
  cone(width * 0.7, length * 0.62, inner, 0.93);
  flame.add(createGlow(outer, width * 6, 0.4));
  return flame;
}

/** Makes flames longer with more power, with a little flicker. */
export function flicker(flames: THREE.Group[], power: number, time: number) {
  flames.forEach((flame, i) => {
    const wobble = Math.sin(time * 37 + i * 2) * 0.05 + Math.sin(time * 61 + i) * 0.04;
    flame.scale.z = 0.3 + power * 0.95 + wobble;
  });
}
