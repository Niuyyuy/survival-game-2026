// A tiny seeded random generator (mulberry32) plus the helpers the world
// needs. Same seed, same world: the screenshot scenes and the live game both
// start from it, so a staged scene is a real game, not a painting.
/** Build a generator from an integer seed. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** Pick one element of an array. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}

/** A stable hash of two integers, for per-tile ground variation that never changes. */
export function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
