// Level design: the difficulty curve, level names, and the "notch" ladder the
// tuner uses to make a level easier or harder. Pure and deterministic.
// Tuned levels live in web/data/levels.js (made by `npm run levels`).

import { hashString } from './rng.js';
import { SHAPES } from './shapes.js';
import { MAX_COLORS } from './rules.js';

/** Everything that shapes the difficulty curve, in one place. */
export const LEVEL_CURVE = Object.freeze({
  /** Levels at or below this many are tutorials: the bot must always win. */
  tutorialLevels: 3,
  /** Colors in play: first level at which each count starts. */
  colorSteps: [
    [1, 3],
    [4, 4],
    [12, 5],
    [30, 6],
    [60, 7],
    [120, 8],
  ],
  /** Most color bands in one offered stack. */
  bandSteps: [
    [1, 1],
    [6, 2],
    [25, 3],
  ],
  /** Tallest offered stack. */
  heightSteps: [
    [1, 3],
    [4, 4],
    [10, 5],
    [40, 6],
  ],
  minHeight: 2,
  /** Chance (percent) an offered stack's top matches a color on the board. */
  helpStart: 45,
  helpEnd: 15,
  helpEndLevel: 100,
  /** Tiles to clear: tutorials use their own list, then goals grow from goalStart to goalMax. */
  tutorialGoals: [20, 25, 30],
  goalStart: 30,
  goalPerLevel: 1.4,
  goalMax: 210,
  /** Bot win-rate targets (fraction of first 40 attempts the bot wins). */
  targetEarly: 0.95,
  targetLate: 0.65,
  targetLateLevel: 150,
  /** Every 10th level (from 20) is a "tricky" one; every 10th + 5 a "breezy" one. */
  trickyTarget: 0.45,
  breezyTarget: 0.92,
  tolerance: 0.08,
  /** Shapes that unlock at each level, smallest first within a pool. */
  shapePools: [
    [1, ['tide-pool', 'lagoon', 'starfish']],
    [12, ['tide-pool', 'lagoon', 'starfish', 'turtle', 'seashell', 'twin-islands']],
    [25, ['starfish', 'turtle', 'seashell', 'sunset', 'hibiscus', 'twin-islands', 'tide-pool']],
    [45, ['sunset', 'hibiscus', 'coconut', 'atoll', 'pineapple', 'turtle', 'seashell', 'coral-reef']],
    [80, ['hibiscus', 'coconut', 'atoll', 'pineapple', 'palm-grove', 'big-lagoon', 'coral-reef', 'sunset']],
  ],
  /** Levels after this one can start with stacks already on the board. */
  startStacksFrom: 8,
});

function step(table, n) {
  let v = table[0][1];
  for (const [from, val] of table) if (n >= from) v = val;
  return v;
}

export function levelKind(n) {
  if (n <= LEVEL_CURVE.tutorialLevels) return 'tutorial';
  if (n >= 20 && n % 10 === 0) return 'tricky';
  if (n >= 15 && n % 10 === 5) return 'breezy';
  return 'normal';
}

/** Bot win-rate the tuner aims for on level n. */
export function targetWinRate(n) {
  const c = LEVEL_CURVE;
  const kind = levelKind(n);
  if (kind === 'tutorial') return 1;
  if (kind === 'tricky') return c.trickyTarget;
  if (kind === 'breezy') return c.breezyTarget;
  const t = Math.min(1, Math.max(0, (n - c.tutorialLevels) / (c.targetLateLevel - c.tutorialLevels)));
  return Math.round((c.targetEarly + (c.targetLate - c.targetEarly) * t) * 100) / 100;
}

export function levelSeed(n) {
  return hashString(`kits-color-splash:level:${n}`);
}

const ADJECTIVES = [
  'Sunny', 'Breezy', 'Sparkly', 'Coconut', 'Mango', 'Sandy', 'Golden', 'Hidden', 'Lazy',
  'Bright', 'Coral', 'Moonlit', 'Twinkly', 'Salty', 'Sleepy', 'Happy', 'Turquoise', 'Ripe',
  'Dreamy', 'Wavy', 'Bubbly', 'Starry', 'Shady', 'Cheery', 'Rosy', 'Lucky', 'Jolly', 'Zesty',
];

export function levelName(n, shapeId) {
  const adj = ADJECTIVES[hashString(`name:${n}`) % ADJECTIVES.length];
  const shape = shapeId === 'coral-reef' ? 'Coral Reef' : SHAPES[shapeId].name;
  return adj === shape.split(' ')[0] ? shape : `${adj} ${shape}`;
}

function shapeSize(id) {
  return id === 'coral-reef' ? 31 : SHAPES[id].cells.length;
}

/** The pool of shapes for level n, smallest first. */
export function shapePool(n) {
  return step(LEVEL_CURVE.shapePools, n)
    .slice()
    .sort((a, b) => shapeSize(a) - shapeSize(b) || (a < b ? -1 : 1));
}

/** The untuned parameters for level n, straight from the curve. */
export function baseParams(n) {
  const c = LEVEL_CURVE;
  const seed = levelSeed(n);
  const pool = shapePool(n);
  const kind = levelKind(n);
  const shapeIndex = kind === 'tutorial' ? pool.indexOf('tide-pool') : seed % pool.length;
  const helpT = Math.min(1, (n - 1) / (c.helpEndLevel - 1));
  let goal = Math.min(c.goalMax, c.goalStart + (n - 1) * c.goalPerLevel);
  if (kind === 'tutorial') goal = c.tutorialGoals[n - 1];
  if (kind === 'breezy') goal *= 0.85;
  return {
    n,
    kind,
    seed,
    shapeIndex,
    pool,
    colors: step(c.colorSteps, n),
    minH: c.minHeight,
    maxH: step(c.heightSteps, n),
    maxSeg: step(c.bandSteps, n),
    helpPct: Math.round(c.helpStart + (c.helpEnd - c.helpStart) * helpT),
    startStacks: n >= c.startStacksFrom && seed % 3 === 0 ? 2 + (seed % 4) : 0,
    goal: Math.max(20, Math.round(goal / 5) * 5),
  };
}

/** Harder notches, applied in order (and cycled) for k > 0. */
const HARDER = [
  (p) => ({ ...p, helpPct: Math.max(0, p.helpPct - 10) }),
  (p) => ({ ...p, startStacks: p.startStacks + 2 }),
  (p) => ({ ...p, maxH: Math.min(7, p.maxH + 1) }),
  (p) => ({ ...p, colors: Math.min(MAX_COLORS, p.colors + 1) }),
  (p) => ({ ...p, maxSeg: Math.min(3, p.maxSeg + 1) }),
  (p) => ({ ...p, shapeIndex: Math.max(0, p.shapeIndex - 1) }),
];

/** Easier notches, applied in order (and cycled) for k < 0. */
const EASIER = [
  (p) => ({ ...p, helpPct: Math.min(70, p.helpPct + 15) }),
  (p) => ({ ...p, startStacks: Math.max(0, p.startStacks - 2) }),
  (p) => ({ ...p, maxH: Math.max(p.minH + 1, p.maxH - 1) }),
  (p) => ({ ...p, maxSeg: Math.max(1, p.maxSeg - 1) }),
  (p) => ({ ...p, colors: Math.max(3, p.colors - 1) }),
  (p) => ({ ...p, shapeIndex: Math.min(p.pool.length - 1, p.shapeIndex + 1) }),
];

/** Parameters for level n moved k notches harder (k > 0) or easier (k < 0). */
export function notchedParams(n, k) {
  let p = baseParams(n);
  const list = k > 0 ? HARDER : EASIER;
  for (let i = 0; i < Math.abs(k); i++) p = list[i % list.length](p);
  return p;
}

/** Turn parameters into the level object the engine takes. */
export function toLevel(p, goal = p.goal) {
  const shapeId = p.pool[p.shapeIndex];
  const shape = shapeId === 'coral-reef' ? { id: 'coral-reef', seed: p.seed, holes: 4 + (p.seed % 5) } : { id: shapeId };
  return {
    n: p.n,
    name: levelName(p.n, shapeId),
    kind: p.kind,
    shape,
    colors: p.colors,
    minH: p.minH,
    maxH: p.maxH,
    maxSeg: p.maxSeg,
    helpPct: p.helpPct,
    startStacks: p.startStacks,
    goal,
    seed: p.seed,
  };
}
