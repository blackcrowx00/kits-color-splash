// Which level is level n. Levels 1..LEVELS.length are tuned (web/data/levels.js).
// After that the game keeps going forever: each endless level borrows a tuned
// level of the same kind from the later part of the list (its board layout and
// settings, so its difficulty is known) and gets its own name and its own runs
// of stacks.

import { LEVELS } from '../data/levels.js';
import { hashString } from './rng.js';
import { levelKind, levelName } from './levels.js';

/** Endless levels borrow from tuned levels after this one. */
export const ENDLESS_BORROW_AFTER = 200;

export function tunedLevelCount() {
  return LEVELS.length;
}

export function levelFor(n) {
  if (!Number.isInteger(n) || n < 1) throw new Error(`levelFor: bad level ${n}`);
  if (n <= LEVELS.length) return LEVELS[n - 1];
  const kind = levelKind(n);
  const pool = LEVELS.filter((l) => l.n > ENDLESS_BORROW_AFTER && l.kind === kind);
  const base = pool[hashString(`endless:${n}`) % pool.length];
  return { ...base, n, name: levelName(n, base.shape.id), dealSalt: n, borrowedFrom: base.n, endless: true };
}
