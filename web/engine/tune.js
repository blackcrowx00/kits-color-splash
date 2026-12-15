// Level tuning. For each level, the bot plays the first N attempts. Because
// the bot ignores the goal, one game tells us every goal it could reach, so
// "win rate at goal G" = share of games that cleared at least G tiles.
// The tuner picks a notch (harder/easier parameters) and a goal that bring the
// bot's win rate close to the level's target.

import { newGame } from './engine.js';
import { playGame } from './bot.js';
import { notchedParams, targetWinRate, toLevel, LEVEL_CURVE } from './levels.js';
import { MAX_COLORS } from './rules.js';

export const TUNE_ATTEMPTS = 40;
const MAX_NOTCH = 12;

/** Tiles cleared by the bot in each attempt (capped at `cap`). */
export function botReach(level, attempts, cap) {
  const out = [];
  for (const attempt of attempts) {
    const r = playGame(newGame(level, { attempt }), { ignoreGoal: true, stopAt: cap, maxMoves: 1000 });
    out.push(Math.min(r.cleared, cap));
  }
  return out;
}

export function winRate(reach, goal) {
  return reach.filter((t) => t >= goal).length / reach.length;
}

/** Fine-tune the goal within +-15% of the base goal. */
function bestGoal(reach, baseGoal, target) {
  let best = baseGoal;
  let bestErr = Infinity;
  const lo = Math.max(20, Math.round((baseGoal * 0.85) / 5) * 5);
  const hi = Math.round((baseGoal * 1.15) / 5) * 5;
  for (let g = lo; g <= hi; g += 5) {
    // Prefer the base goal on ties, then longer levels.
    const err = Math.abs(winRate(reach, g) - target) + Math.abs(g - baseGoal) / 10000;
    if (err < bestErr) {
      bestErr = err;
      best = g;
    }
  }
  return best;
}

/** Small one-step changes tried when the notch ladder alone misses the target. */
export const TWEAKS = [
  (p) => ({ ...p, helpPct: Math.max(0, p.helpPct - 5) }),
  (p) => ({ ...p, helpPct: Math.min(70, p.helpPct + 5) }),
  (p) => ({ ...p, helpPct: Math.max(0, p.helpPct - 10) }),
  (p) => ({ ...p, helpPct: Math.min(70, p.helpPct + 10) }),
  (p) => ({ ...p, startStacks: p.startStacks + 1 }),
  (p) => ({ ...p, startStacks: Math.max(0, p.startStacks - 1) }),
  (p) => ({ ...p, startStacks: p.startStacks + 2 }),
  (p) => ({ ...p, maxH: Math.min(7, p.maxH + 1) }),
  (p) => ({ ...p, maxH: Math.max(p.minH + 1, p.maxH - 1) }),
  (p) => ({ ...p, colors: Math.min(MAX_COLORS, p.colors + 1) }),
  (p) => ({ ...p, colors: Math.max(3, p.colors - 1) }),
  (p) => ({ ...p, maxSeg: Math.min(3, p.maxSeg + 1) }),
  (p) => ({ ...p, maxSeg: Math.max(1, p.maxSeg - 1) }),
  (p) => ({ ...p, shapeIndex: Math.max(0, p.shapeIndex - 1) }),
  (p) => ({ ...p, shapeIndex: Math.min(p.pool.length - 1, p.shapeIndex + 1) }),
];

const REFINE_ROUNDS = 2;

/**
 * Tune level n. Returns the level object plus tuning facts:
 * { ...level, target, winRate, notch }.
 */
export function tuneLevel(n, attemptCount = TUNE_ATTEMPTS) {
  const target = targetWinRate(n);
  const tol = LEVEL_CURVE.tolerance;
  const attempts = Array.from({ length: attemptCount }, (_, i) => i);
  const tried = new Map();

  const evaluate = (p, k) => {
    const id = JSON.stringify([p.shapeIndex, p.colors, p.minH, p.maxH, p.maxSeg, p.helpPct, p.startStacks]);
    if (tried.has(id)) return tried.get(id);
    const cap = Math.round(p.goal * 1.15) + 10;
    const reach = botReach(toLevel(p), attempts, cap);
    const goal =
      target >= 1
        ? Math.max(20, Math.floor(Math.min(p.goal, Math.min(...reach)) / 5) * 5)
        : bestGoal(reach, p.goal, target);
    const rate = winRate(reach, goal);
    const r = { k, p, goal, rate, err: Math.abs(rate - target) };
    tried.set(id, r);
    return r;
  };

  let cur = evaluate(notchedParams(n, 0), 0);
  if (target < 1) {
    // Walk notches in the right direction until the win rate is close enough
    // or crosses the target.
    const dir = cur.rate > target ? 1 : -1;
    for (let k = dir; Math.abs(k) <= MAX_NOTCH && cur.err > tol; k += dir) {
      const next = evaluate(notchedParams(n, k), k);
      if (next.err < cur.err) cur = next;
      if ((dir > 0 && next.rate < target) || (dir < 0 && next.rate > target)) break;
    }
    // Still off? Try small tweaks around the best so far.
    for (let round = 0; round < REFINE_ROUNDS && cur.err > tol; round++) {
      let best = cur;
      for (const tweak of TWEAKS) {
        const r = evaluate(tweak(cur.p), cur.k);
        if (r.err < best.err) best = r;
      }
      if (best === cur) break;
      cur = best;
    }
  } else {
    // Tutorials: make it easier until the bot wins every attempt.
    for (let k = -1; cur.rate < 1 && k >= -MAX_NOTCH; k--) cur = evaluate(notchedParams(n, k), k);
  }

  return { ...toLevel(cur.p, cur.goal), target, winRate: Math.round(cur.rate * 1000) / 1000, notch: cur.k };
}
