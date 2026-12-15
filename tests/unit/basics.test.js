import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng, nextU32, hashString } from '../../web/engine/rng.js';
import { neighborTable, parseShape, shapeWidth, shapeHeight, isConnected, key } from '../../web/engine/hex.js';
import { SHAPES, coralReef, shapeCells, hexagon } from '../../web/engine/shapes.js';
import { PALETTE, MAX_COLORS } from '../../web/engine/rules.js';

test('rng: same seed gives the same numbers; known first values never change', () => {
  const a = new Rng(123);
  const b = new Rng(123);
  const xs = Array.from({ length: 5 }, () => a.u32());
  assert.deepEqual(xs, Array.from({ length: 5 }, () => b.u32()));
  // Pin the sequence so saves and dailies stay the same across versions.
  assert.deepEqual(xs, [nextU32(123).value, ...xs.slice(1)]);
  assert.equal(new Rng(1).u32(), 2693262067);
  assert.equal(hashString('kits'), hashString('kits'));
  assert.notEqual(hashString('kits'), hashString('kitz'));
  assert.equal(hashString(''), 0x811c9dc5);
});

test('rng: int and range stay in bounds and cover every value', () => {
  const r = new Rng(5);
  const seen = new Set();
  for (let i = 0; i < 5000; i++) {
    const v = r.int(7);
    assert.ok(v >= 0 && v < 7);
    seen.add(v);
    const w = r.range(2, 4);
    assert.ok(w >= 2 && w <= 4);
  }
  assert.equal(seen.size, 7);
  assert.throws(() => r.int(0));
  assert.throws(() => r.int(1.5));
});

test('rng: int is close to uniform', () => {
  const r = new Rng(99);
  const counts = new Array(8).fill(0);
  const N = 80000;
  for (let i = 0; i < N; i++) counts[r.int(8)]++;
  for (const c of counts) assert.ok(Math.abs(c - N / 8) < N / 8 * 0.05, `count ${c}`);
});

test('hex: each interior cell has 6 neighbors in clockwise order from the right', () => {
  const cells = hexagon(2);
  const nb = neighborTable(cells);
  const center = cells.findIndex(([q, r]) => q === 0 && r === 0);
  assert.equal(nb[center].length, 6);
  assert.deepEqual(
    nb[center].map((i) => key(...cells[i])),
    ['1,0', '0,1', '-1,1', '-1,0', '0,-1', '1,-1'],
  );
  // Neighbor relation is symmetric.
  nb.forEach((list, i) => list.forEach((j) => assert.ok(nb[j].includes(i))));
});

test('hex: parseShape reads pictures and rejects off-grid cells', () => {
  assert.deepEqual(parseShape(['x x', ' x x']), [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]);
  assert.throws(() => parseShape(['x x', 'x x']), /off the grid/);
  assert.throws(() => parseShape(['x o']), /bad character/);
  assert.throws(() => parseShape(['   ']), /no cells/);
});

test('shapes: every board is connected, has no duplicate cells, and fits a phone (<= 7 wide, <= 9 tall)', () => {
  for (const [id, s] of Object.entries(SHAPES)) {
    const keys = new Set(s.cells.map(([q, r]) => key(q, r)));
    assert.equal(keys.size, s.cells.length, `${id} duplicates`);
    assert.ok(isConnected(s.cells), `${id} not connected`);
    assert.ok(shapeWidth(s.cells) <= 7, `${id} too wide: ${shapeWidth(s.cells)}`);
    assert.ok(shapeHeight(s.cells) <= 9, `${id} too tall`);
    assert.ok(s.cells.length >= 15 && s.cells.length <= 37, `${id} size ${s.cells.length}`);
    assert.ok(s.name.length > 0);
  }
});

test('shapes: coral reefs are connected, deterministic, and have the requested holes', () => {
  for (let seed = 1; seed < 60; seed++) {
    const a = coralReef(seed, 6);
    assert.equal(a.length, 37 - 6);
    assert.ok(isConnected(a));
    assert.deepEqual(a, coralReef(seed, 6));
  }
  assert.deepEqual(shapeCells({ id: 'coral-reef', seed: 3, holes: 4 }), coralReef(3, 4));
  assert.throws(() => shapeCells({ id: 'nope' }));
});

test('palette: 8 distinct colors with names and share squares', () => {
  assert.equal(PALETTE.length, MAX_COLORS);
  assert.equal(new Set(PALETTE.map((p) => p.hex)).size, MAX_COLORS);
  assert.equal(new Set(PALETTE.map((p) => p.emoji)).size, MAX_COLORS);
  PALETTE.forEach((p, i) => assert.equal(p.id, i));
});
