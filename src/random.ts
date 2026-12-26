/** Returns a number from 0 up to 1, like Math.random. */
export type Random = () => number;

/**
 * Random numbers that repeat exactly for the same seed (the "mulberry32"
 * recipe). Same seed = same level, so a level can be replayed or debugged.
 */
export function seededRandom(seed: number): Random {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
