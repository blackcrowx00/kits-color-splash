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
  /** Tutorials are made easier until the bot clears goal x this on every tuning deal. */
  tutorialMargin: 1.5,
  /** Colors in play: first level at which each count starts. */
  colorSteps: [
    [1, 5],
    [15, 6],
    [45, 7],
    [100, 8],
  ],
  /** The tuner never goes below this many colors (family play-test: start at 5). */
  minColors: 5,
  /** Most color bands in one offered stack. */
  bandSteps: [
    [1, 2],
    [8, 3],
  ],
  /** The tuner never goes below this many bands (family play-test: mixed stacks from level 1). */
  minBands: 2,
  /** Percent of offered stacks that are a single color; the rest have 2 or more bands. */
  soloPct: 20,
  /** Tallest offered stack. */
  heightSteps: [
    [1, 4],
    [6, 5],
    [25, 6],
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
  /** Boards smaller than this many cells ask for proportionally fewer tiles (tutorials excepted). */
  goalFullBoard: 25,
  /** Bot win-rate targets (fraction of its first TUNE_ATTEMPTS attempts the bot wins). */
  targetEarly: 0.95,
  targetLate: 0.65,
  targetLateLevel: 150,
  /** Every 10th level (from 20) is a "tricky" one; every 10th + 5 a "breezy" one. */
  trickyTarget: 0.45,
  breezyTarget: 0.92,
  tolerance: 0.08,
  /** Shapes that unlock at each level, smallest first within a pool. */
  shapePools: [
    [1, ['seashell', 'sunset', 'hibiscus', 'coconut', 'atoll']],
    [12, ['turtle', 'seashell', 'sunset', 'hibiscus', 'coconut', 'atoll', 'pineapple']],
    [25, ['starfish', 'seashell', 'sunset', 'hibiscus', 'coconut', 'atoll', 'pineapple', 'palm-grove']],
    [45, ['sunset', 'hibiscus', 'coconut', 'atoll', 'pineapple', 'palm-grove', 'coral-reef']],
    [80, ['hibiscus', 'coconut', 'atoll', 'pineapple', 'palm-grove', 'big-lagoon', 'coral-reef']],
  ],
  /** Tricky levels from this level on are played on these small, cramped boards. */
  trickyShapesFrom: 20,
  trickyShapes: ['twin-islands', 'lagoon', 'tide-pool', 'turtle', 'seashell'],
  /** Tutorial settings: chosen so the bot won 6,000 of 6,000 tutorial games with room to spare. */
  tutorialShape: 'coconut',
  tutorialMaxHeight: 5,
  tutorialHelp: 60,
  /** Levels after this one can start with stacks already on the board. */
  startStacksFrom: 8,
  /** Frozen stacks (R20): first shown at frozenFrom, then on frozenPct percent of levels. */
  frozenFrom: 12,
  frozenPct: 40,
  /** Most frozen stacks on a level, and most ice layers on one stack, from each level on. */
  frozenSteps: [
    [12, 1],
    [25, 2],
    [60, 3],
    [120, 4],
  ],
  iceSteps: [
    [12, 1],
    [30, 2],
    [80, 3],
  ],
  /** Locked spaces (R21): first shown at locksFrom, then on locksPct percent of levels. */
  locksFrom: 22,
  locksPct: 35,
  lockSteps: [
    [22, 1],
    [50, 2],
    [100, 3],
  ],
  /** Where locks open, as a share of the goal, for 1, 2 or 3 locks. */
  lockShares: [[0.4], [0.3, 0.6], [0.25, 0.5, 0.75]],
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
  const c = LEVEL_CURVE;
  const list = levelKind(n) === 'tricky' && n >= c.trickyShapesFrom ? c.trickyShapes : step(c.shapePools, n);
  return list
    .slice()
    .sort((a, b) => shapeSize(a) - shapeSize(b) || (a < b ? -1 : 1));
}

/** The untuned parameters for level n, straight from the curve. */
export function baseParams(n) {
  const c = LEVEL_CURVE;
  const seed = levelSeed(n);
  const pool = shapePool(n);
  const kind = levelKind(n);
  const shapeIndex = kind === 'tutorial' ? pool.indexOf(c.tutorialShape) : seed % pool.length;
  const helpT = Math.min(1, (n - 1) / (c.helpEndLevel - 1));
  let goal = Math.min(c.goalMax, c.goalStart + (n - 1) * c.goalPerLevel);
  if (kind === 'tutorial') goal = c.tutorialGoals[n - 1];
  const tutorial = kind === 'tutorial';
  if (kind === 'breezy') goal *= 0.85;
  return {
    n,
    kind,
    seed,
    shapeIndex,
    pool,
    colors: step(c.colorSteps, n),
    minH: c.minHeight,
    maxH: tutorial ? c.tutorialMaxHeight : step(c.heightSteps, n),
    maxSeg: step(c.bandSteps, n),
    soloPct: c.soloPct,
    helpPct: tutorial ? c.tutorialHelp : Math.round(c.helpStart + (c.helpEnd - c.helpStart) * helpT),
    startStacks: n >= c.startStacksFrom && seed % 3 === 0 ? 2 + (seed % 4) : 0,
    ...obstacles(n, kind),
    curveGoal: goal,
  };
}

/** Frozen stacks and locked spaces for level n (none on tutorials). */
function obstacles(n, kind) {
  const c = LEVEL_CURVE;
  const out = { frozen: 0, iceMax: 0, lockCount: 0 };
  if (kind === 'tutorial') return out;
  const roll = (salt) => hashString(`${salt}:${n}`) % 100;
  if (n === c.frozenFrom || (n > c.frozenFrom && roll('frozen') < c.frozenPct)) {
    const most = step(c.frozenSteps, n);
    out.frozen = n === c.frozenFrom ? 1 : 1 + (hashString(`frozen-count:${n}`) % most);
    out.iceMax = step(c.iceSteps, n);
  }
  if (n === c.locksFrom || (n > c.locksFrom && roll('locks') < c.locksPct)) {
    const most = step(c.lockSteps, n);
    out.lockCount = n === c.locksFrom ? 1 : 1 + (hashString(`lock-count:${n}`) % most);
  }
  return out;
}

/** The goal for parameters p: the curve's goal, scaled down on small boards. */
export function withGoal(p) {
  const c = LEVEL_CURVE;
  const scale = p.kind === 'tutorial' ? 1 : Math.min(1, shapeSize(p.pool[p.shapeIndex]) / c.goalFullBoard);
  return { ...p, goal: Math.max(20, Math.round((p.curveGoal * scale) / 5) * 5) };
}

/** Harder notches, applied in order (and cycled) for k > 0. */
const HARDER = [
  (p) => ({ ...p, helpPct: Math.max(0, p.helpPct - 10) }),
  (p) => ({ ...p, startStacks: p.startStacks + 2 }),
  (p) => ({ ...p, maxH: Math.max(p.minH + 1, p.maxH - 1) }), // shorter stacks clear slower
  (p) => ({ ...p, colors: Math.min(MAX_COLORS, p.colors + 1) }),
  (p) => ({ ...p, maxSeg: Math.min(3, p.maxSeg + 1) }),
];

/** Easier notches, applied in order (and cycled) for k < 0. */
const EASIER = [
  (p) => ({ ...p, helpPct: Math.min(70, p.helpPct + 15) }),
  (p) => ({ ...p, startStacks: Math.max(0, p.startStacks - 2) }),
  (p) => ({ ...p, maxH: Math.min(7, p.maxH + 1) }), // taller stacks clear faster
  (p) => ({ ...p, maxSeg: Math.max(LEVEL_CURVE.minBands, p.maxSeg - 1) }),
  (p) => ({ ...p, colors: Math.max(LEVEL_CURVE.minColors, p.colors - 1) }),
];

/** Parameters for level n moved k notches harder (k > 0) or easier (k < 0). */
export function notchedParams(n, k) {
  let p = baseParams(n);
  const list = k > 0 ? HARDER : EASIER;
  for (let i = 0; i < Math.abs(k); i++) p = list[i % list.length](p);
  return withGoal(p);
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
    soloPct: p.soloPct,
    helpPct: p.helpPct,
    startStacks: p.startStacks,
    ...(p.frozen ? { frozen: p.frozen, iceMax: p.iceMax } : {}),
    ...(p.lockCount ? { locks: LEVEL_CURVE.lockShares[p.lockCount - 1].map((f) => Math.max(5, Math.round((goal * f) / 5) * 5)) } : {}),
    goal,
    seed: p.seed,
  };
}
