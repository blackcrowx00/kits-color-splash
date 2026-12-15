// Seeded pseudo-random numbers. Pure and deterministic: the same seed gives
// the same numbers in Node and in every browser. State is one uint32, so it
// can live in plain JSON game state.

/** Advance a mulberry32 state. Returns the new state and a uint32 value. */
export function nextU32(state) {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { state: s, value: (t ^ (t >>> 14)) >>> 0 };
}

/**
 * A small mutable wrapper used inside pure functions on a private copy of
 * state. Read `.state` back when done.
 */
export class Rng {
  constructor(state) {
    this.state = state >>> 0;
  }
  u32() {
    const r = nextU32(this.state);
    this.state = r.state;
    return r.value;
  }
  /** Integer in [0, n). n must be a positive integer below 2^21. */
  int(n) {
    if (!Number.isInteger(n) || n <= 0) throw new Error(`Rng.int: bad n ${n}`);
    // value * n < 2^53, so this is exact integer math.
    return Math.floor((this.u32() * n) / 4294967296);
  }
  /** Integer in [lo, hi], both inclusive. */
  range(lo, hi) {
    return lo + this.int(hi - lo + 1);
  }
  /** True with probability pct/100 (pct is an integer 0..100). */
  chance(pct) {
    return this.int(100) < pct;
  }
  pick(arr) {
    return arr[this.int(arr.length)];
  }
}

/** FNV-1a 32-bit hash of a string. Used to turn names and dates into seeds. */
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
