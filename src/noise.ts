/**
 * Smooth randomness for shaders (small programs that run on the graphics card,
 * once per pixel). `noise` is one soft pattern; `clouds` stacks five of them,
 * each finer and fainter, which is what makes rock and gas look natural.
 */
export const NOISE = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183 + 0.1) * 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float clouds(vec3 p) {
  float size = 0.5, sum = 0.0;
  p += 17.3; // the pattern is too regular around zero
  for (int i = 0; i < 5; i++) {
    sum += size * noise(p);
    p = p * 2.03 + 7.1;
    size *= 0.5;
  }
  return sum;
}`;
