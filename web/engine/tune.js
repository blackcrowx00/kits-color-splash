// Level tuning. For each level, the bot plays the first N attempts. Because
// the bot ignores the goal, one game tells us every goal it could reach, so
// "win rate at goal G" = share of games that cleared at least G tiles.
// The tuner picks a notch (harder/easier parameters) and a goal that bring the
// bot's win rate close to the level's target, then re-checks its best few
// choices on fresh deals so the reported win rate isn't a lucky draw.

import { newGame } from './engine.js';
import { playGame } from './bot.js';
import { notchedParams, targetWinRate, toLevel, withGoal, LEVEL_CURVE } from './levels.js';
import { MAX_COLORS } from './rules.js';

export const TUNE_ATTEMPTS = 160;
/** Tutorials must be won every time, so they are checked on many more deals. */
export const TUTORIAL_TUNE_ATTEMPTS = 1000;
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
  (p) => ({ ...p, colors: Math.max(LEVEL_CURVE.minColors, p.colors - 1) }),
  (p) => ({ ...p, maxSeg: Math.min(3, p.maxSeg + 1) }),
  (p) => ({ ...p, maxSeg: Math.max(LEVEL_CURVE.minBands, p.maxSeg - 1) }),
  // Obstacles can be softened or added to, but a level that has them keeps at least one.
  (p) => (p.frozen ? { ...p, frozen: Math.max(1, p.frozen - 1) } : p),
  (p) => (p.frozen ? { ...p, iceMax: Math.max(1, p.iceMax - 1) } : p),
  (p) => (p.frozen ? { ...p, frozen: p.frozen + 1 } : p),
  (p) => (p.lockCount ? { ...p, lockCount: Math.max(1, p.lockCount - 1) } : p),
  (p) => (p.lockCount ? { ...p, lockCount: Math.min(LEVEL_CURVE.lockShares.length, p.lockCount + 1) } : p),
];

const REFINE_ROUNDS = 4;
/** How many of the closest settings each tweak round starts from. */
const REFINE_BEAM = 3;
/** The best few settings are re-checked on this many more, unseen deals before one is chosen. */
const VALIDATE_TOP = 4;

/**
 * Tune level n. Returns the level object plus tuning facts:
 * { ...level, target, winRate, notch }.
 */
export function tuneLevel(n, attemptCount = TUNE_ATTEMPTS) {
  const target = targetWinRate(n);
  const tol = LEVEL_CURVE.tolerance;
  const count = target >= 1 ? Math.max(attemptCount, TUTORIAL_TUNE_ATTEMPTS) : attemptCount;
  const attempts = Array.from({ length: count }, (_, i) => i);
  const tried = new Map();

  const evaluate = (params, k) => {
    const p = withGoal(params); // a tweak may have changed the board, and so the goal
    const id = JSON.stringify([p.shapeIndex, p.colors, p.minH, p.maxH, p.maxSeg, p.soloPct, p.helpPct, p.startStacks, p.frozen, p.iceMax, p.lockCount]);
    if (tried.has(id)) return tried.get(id);
    if (target >= 1) {
      // Tutorials keep their goal; "won" means clearing goal x tutorialMargin,
      // so even an unlucky deal leaves room to spare.
      const safeGoal = Math.ceil(p.goal * LEVEL_CURVE.tutorialMargin);
      const rate = winRate(botReach(toLevel(p), attempts, safeGoal), safeGoal);
      const r = { id, k, p, goal: p.goal, rate, err: Math.abs(rate - target) };
      tried.set(id, r);
      return r;
    }
    const cap = Math.round(p.goal * 1.15) + 10;
    const reach = botReach(toLevel(p), attempts, cap);
    const goal = bestGoal(reach, p.goal, target);
    const rate = winRate(reach, goal);
    const r = { id, k, p, goal, rate, err: Math.abs(rate - target), reach, cap };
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
    // Still off? Try small tweaks around the best few so far. Following only
    // the single best gets stuck when one step overshoots (one color fewer can
    // jump from too hard to too easy) but two steps would land on target.
    const expanded = new Set();
    for (let round = 0; round < REFINE_ROUNDS && cur.err > tol; round++) {
      const frontier = [...tried.values()].filter((r) => !expanded.has(r.id)).sort((a, b) => a.err - b.err).slice(0, REFINE_BEAM);
      let best = cur;
      for (const f of frontier) {
        expanded.add(f.id);
        for (const tweak of TWEAKS) {
          const r = evaluate(tweak(f.p), f.k);
          if (r.err < best.err) best = r;
        }
      }
      if (best === cur) break;
      cur = best;
    }
    // Picking the closest of many settings favors ones that were lucky on
    // these deals. Re-check the best few on fresh deals and keep the one that
    // is closest over both sets together.
    const fresh = Array.from({ length: count }, (_, i) => count + i);
    const finalists = [...tried.values()].sort((a, b) => a.err - b.err).slice(0, VALIDATE_TOP);
    let chosen = null;
    for (const f of finalists) {
      const reach = f.reach.concat(botReach(toLevel(f.p), fresh, f.cap));
      const goal = bestGoal(reach, f.p.goal, target);
      const rate = winRate(reach, goal);
      const r = { ...f, goal, rate, err: Math.abs(rate - target) };
      if (!chosen || r.err < chosen.err) chosen = r;
    }
    cur = chosen;
  } else {
    // Tutorials: make it easier until the bot wins every attempt.
    // Keep the best setting seen: easier notches are not always easier.
    for (let k = -1; cur.rate < 1 && k >= -MAX_NOTCH; k--) {
      const next = evaluate(notchedParams(n, k), k);
      if (next.rate > cur.rate) cur = next;
    }
  }

  return { ...toLevel(cur.p, cur.goal), target, winRate: Math.round(cur.rate * 1000) / 1000, notch: cur.k };
}
