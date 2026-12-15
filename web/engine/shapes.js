// Board shapes. Every shape is a list of axial cells [q, r]. Shapes are at most
// 7 cells wide so each cell stays a comfortable tap target on a phone.

import { parseShape, DIRECTIONS, key, isConnected } from './hex.js';
import { Rng } from './rng.js';

export function hexagon(radius) {
  const cells = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) {
      if (Math.abs(q + r) <= radius) cells.push([q, r]);
    }
  }
  return cells;
}

function without(cells, remove) {
  const gone = new Set(remove.map(([q, r]) => key(q, r)));
  return cells.filter(([q, r]) => !gone.has(key(q, r)));
}

function union(...lists) {
  const seen = new Map();
  for (const list of lists) for (const [q, r] of list) seen.set(key(q, r), [q, r]);
  return [...seen.values()];
}

function shift(cells, dq) {
  return cells.map(([q, r]) => [q + dq, r]);
}

function arms(length) {
  const out = [];
  for (const [dq, dr] of DIRECTIONS) for (let k = 2; k <= length; k++) out.push([dq * k, dr * k]);
  return out;
}

function triangleUp(n) {
  // Row r (top = 0) has r + 1 cells, centered. Built in doubled columns.
  const off = (n - 1) % 2;
  const cells = [];
  for (let r = 0; r < n; r++) {
    for (let k = 0; k <= r; k++) {
      const c = n - 1 - r + 2 * k + off;
      cells.push([(c - r) / 2, r]);
    }
  }
  return cells;
}

// Hand-drawn shapes. See parseShape in hex.js for the drawing rules.
const TURTLE = [
  '    x    ',
  ' x x x x ',
  '  x x x  ',
  ' x x x x ',
  '  x x x  ',
  ' x x x x ',
  '    x    ',
];

const COCONUT = [
  '  x x x  ',
  ' x x x x ',
  'x x x x x',
  ' x x x x ',
  'x x x x x',
  ' x x x x ',
  '  x x x  ',
];

const PINEAPPLE = [
  '  x   x  ',
  '   x x   ',
  '  x x x  ',
  ' x x x x ',
  'x x x x x',
  ' x x x x ',
  'x x x x x',
  ' x x x x ',
  '  x x x  ',
];

const PALM_GROVE = [
  'x x x x x x ',
  ' x x x x x x',
  'x x x x x x ',
  ' x x x x x x',
  'x x x x x x ',
  ' x x x x x x',
];


/** Fixed shapes, roughly from smallest to largest. */
export const SHAPES = {
  'twin-islands': { name: 'Twin Islands', cells: union(shift(hexagon(1), -2), shift(hexagon(1), 2), [[0, 0]]) },
  lagoon: { name: 'Lagoon', cells: without(hexagon(2), [[0, 0]]) },
  'tide-pool': { name: 'Tide Pool', cells: hexagon(2) },
  starfish: { name: 'Starfish', cells: union(hexagon(1), arms(3)) },
  turtle: { name: 'Sea Turtle', cells: parseShape(TURTLE) },
  seashell: { name: 'Seashell', cells: triangleUp(6) },
  sunset: { name: 'Sunset', cells: hexagon(3).filter(([, r]) => r <= 0) },
  hibiscus: { name: 'Hibiscus', cells: union(hexagon(2), arms(3)) },
  coconut: { name: 'Coconut', cells: parseShape(COCONUT) },
  atoll: { name: 'Atoll', cells: without(hexagon(3), hexagon(1)) },
  pineapple: { name: 'Pineapple', cells: parseShape(PINEAPPLE) },
  'palm-grove': { name: 'Palm Grove', cells: parseShape(PALM_GROVE) },
  'big-lagoon': { name: 'Big Lagoon', cells: hexagon(3) },
};

/**
 * A "Coral Reef": a radius-3 hexagon with some cells knocked out, chosen by a
 * seed. Always stays connected.
 */
export function coralReef(seed, holes) {
  const rng = new Rng(seed);
  let cells = hexagon(3);
  let tries = 0;
  while (holes > 0 && tries < 500) {
    tries++;
    const i = rng.int(cells.length);
    const next = cells.filter((_, j) => j !== i);
    if (isConnected(next)) {
      cells = next;
      holes--;
    }
  }
  return cells;
}

/** Cells for a level's shape spec: { id } or { id: 'coral-reef', seed, holes }. */
export function shapeCells(spec) {
  if (spec.id === 'coral-reef') return coralReef(spec.seed, spec.holes);
  const s = SHAPES[spec.id];
  if (!s) throw new Error(`Unknown shape ${spec.id}`);
  return s.cells.map(([q, r]) => [q, r]);
}

export function shapeName(spec) {
  return spec.id === 'coral-reef' ? 'Coral Reef' : SHAPES[spec.id].name;
}
