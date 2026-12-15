import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../../web/data/levels.js';
import { levelFor, tunedLevelCount } from '../../web/engine/catalog.js';
import { tuneLevel, botReach, winRate, TUNE_ATTEMPTS } from '../../web/engine/tune.js';
import { baseParams, targetWinRate, levelKind, LEVEL_CURVE } from '../../web/engine/levels.js';
import { newGame, checkInvariants } from '../../web/engine/engine.js';
import { playGame } from '../../web/engine/bot.js';
import { SHAPES } from '../../web/engine/shapes.js';
import { MAX_COLORS } from '../../web/engine/rules.js';

// Deals the tuner never sees (it uses attempts 0..2*TUNE_ATTEMPTS-1). 120 of
// them keep the noise per level near +-0.045, so a 0.25 miss means a real problem.
const HOLDOUT = Array.from({ length: 120 }, (_, i) => 1000 + i);

test('R16 500 tuned levels, numbered 1..500, each well formed', () => {
  assert.equal(LEVELS.length, 500);
  assert.equal(tunedLevelCount(), 500);
  LEVELS.forEach((l, i) => {
    assert.equal(l.n, i + 1);
    assert.ok(l.shape.id === 'coral-reef' || SHAPES[l.shape.id], `level ${l.n} shape`);
    assert.ok(l.colors >= LEVEL_CURVE.minColors && l.colors <= MAX_COLORS, `level ${l.n} colors ${l.colors}`);
    assert.ok(l.minH >= 2 && l.maxH > l.minH && l.maxH <= 7);
    assert.ok(l.maxSeg >= LEVEL_CURVE.minBands && l.maxSeg <= 3, `level ${l.n} bands ${l.maxSeg}`);
    assert.equal(l.soloPct, LEVEL_CURVE.soloPct);
    assert.ok(l.helpPct >= 0 && l.helpPct <= 70);
    assert.ok(l.goal >= 20 && l.goal <= 260 && l.goal % 5 === 0, `level ${l.n} goal ${l.goal}`);
    assert.ok(typeof l.name === 'string' && l.name.length > 3);
    assert.equal(l.kind, levelKind(l.n));
    assert.equal(l.target, targetWinRate(l.n));
  });
});

test('R16 every tuned level measured within 0.15 of its target bot win rate', () => {
  const off = LEVELS.filter((l) => Math.abs(l.winRate - l.target) > 0.15);
  assert.deepEqual(off.map((l) => l.n), []);
  const avgErr = LEVELS.reduce((s, l) => s + Math.abs(l.winRate - l.target), 0) / LEVELS.length;
  assert.ok(avgErr < 0.06, `average error ${avgErr}`);
});

test('R16 tutorials (levels 1-3): five colors, mixed-color stacks, bot wins every attempt (holdout too)', () => {
  for (let n = 1; n <= LEVEL_CURVE.tutorialLevels; n++) {
    const l = LEVELS[n - 1];
    assert.equal(l.kind, 'tutorial');
    assert.equal(l.colors, 5);
    assert.ok(l.maxSeg >= 2);
    assert.equal(l.winRate, 1);
    // 300 deals the tuner never saw: a first-time player should never be dealt a loss.
    const reach = botReach(l, Array.from({ length: 300 }, (_, i) => 2000 + i), l.goal);
    assert.equal(winRate(reach, l.goal), 1, `level ${n}`);
  }
});

test('R16 holdout check: on attempts never used for tuning, the bot win rate stays near target', () => {
  assert.ok(2 * TUNE_ATTEMPTS <= HOLDOUT[0], 'holdout deals must not overlap the tuning and re-check deals');
  const sample = LEVELS.filter((l) => l.n > 3 && (l.n % 25 === 0 || l.n % 25 === 7 || l.n === 4));
  const misses = [];
  let errSum = 0;
  for (const l of sample) {
    const rate = winRate(botReach(l, HOLDOUT, l.goal), l.goal);
    errSum += Math.abs(rate - l.target);
    if (Math.abs(rate - l.target) > 0.25) misses.push(`${l.n}: target ${l.target} holdout ${rate}`);
  }
  assert.deepEqual(misses, []);
  assert.ok(errSum / sample.length < 0.1, `average holdout error ${errSum / sample.length}`);
});

test('R16 level data is up to date with the tuner (sample of levels re-tuned from scratch)', () => {
  for (const n of [1, 2, 4, 9, 20, 55, 123, 333]) {
    assert.deepEqual(tuneLevel(n), LEVELS[n - 1], `level ${n} differs: run npm run levels`);
  }
});

test('R4 R16 family play-test settings: levels start at 5 colors, offered stacks are mostly mixed from level 1', () => {
  assert.equal(baseParams(1).colors, 5);
  assert.equal(LEVEL_CURVE.minColors, 5);
  assert.ok(LEVEL_CURVE.minBands >= 2);
  assert.ok(LEVEL_CURVE.soloPct <= 25);
  // A real level-1 deal: most stacks the player is offered hold 2+ colors.
  let s = newGame(LEVELS[0]);
  let mixed = 0;
  let total = 0;
  for (let i = 0; i < 60; i++) {
    s = newGame(LEVELS[0], { attempt: i });
    for (const st of s.tray) {
      total++;
      if (new Set(st).size >= 2) mixed++;
    }
  }
  assert.ok(mixed / total > 0.7, `mixed share ${mixed / total}`);
});

test('R16 colors climb with level: average tuned colors rise from levels 1-50 to 51-100 to 101-200', () => {
  const avg = (a, b) => LEVELS.slice(a - 1, b).reduce((sum, l) => sum + l.colors, 0) / (b - a + 1);
  assert.ok(avg(1, 50) < avg(51, 100), `${avg(1, 50)} vs ${avg(51, 100)}`);
  assert.ok(avg(51, 100) < avg(101, 200), `${avg(51, 100)} vs ${avg(101, 200)}`);
  assert.ok(LEVELS.slice(0, 14).every((l) => l.colors === 5), 'levels 1-14 use 5 colors');
});

test('R16 difficulty climbs: colors never go down along the base curve, early levels are easier', () => {
  let prev = 0;
  for (let n = 1; n <= 500; n++) {
    const c = baseParams(n).colors;
    assert.ok(c >= prev);
    prev = c;
  }
  const avg = (a, b) => LEVELS.slice(a - 1, b).reduce((s, l) => s + l.winRate, 0) / (b - a + 1);
  assert.ok(avg(1, 20) > avg(100, 200));
  assert.ok(avg(100, 200) > 0.55);
  assert.equal(targetWinRate(20), LEVEL_CURVE.trickyTarget);
  assert.equal(targetWinRate(25), LEVEL_CURVE.breezyTarget);
  assert.equal(levelKind(10), 'normal');
});

test('R16 every tuned level can be started and played to the end by the bot without breaking a rule', () => {
  for (const l of LEVELS) {
    const s = newGame(l, { attempt: 0 });
    assert.deepEqual(checkInvariants(s), [], `level ${l.n} start`);
    const r = playGame(s, { maxMoves: 1000 });
    assert.ok(!r.capped, `level ${l.n} never ended`);
    assert.deepEqual(checkInvariants(r.state), [], `level ${l.n} end`);
  }
});

test('R16 endless levels after 500: borrow a tuned level of the same kind, with their own name and deals', () => {
  const a = levelFor(501);
  assert.deepEqual(a, levelFor(501));
  assert.equal(a.n, 501);
  assert.ok(a.endless);
  assert.equal(a.dealSalt, 501);
  assert.equal(a.kind, levelKind(501));
  assert.ok(a.borrowedFrom > 200 && a.borrowedFrom <= 500);
  assert.equal(levelFor(510).kind, 'tricky');
  assert.equal(levelFor(515).kind, 'breezy');
  // A different run of stacks than the level it borrows from.
  const base = LEVELS[a.borrowedFrom - 1];
  assert.notDeepEqual(newGame(a).tray, newGame(base).tray);
  assert.deepEqual(newGame(a).board, newGame(base).board);
  assert.throws(() => levelFor(0));
  assert.throws(() => levelFor(1.5));
  const misses = [];
  for (const n of [510, 513, 600, 777, 1234, 5000, 5005]) {
    const l = levelFor(n);
    const rate = winRate(botReach(l, HOLDOUT, l.goal), l.goal);
    if (Math.abs(rate - l.target) > 0.25) misses.push(`${n}: target ${l.target} got ${rate}`);
  }
  assert.deepEqual(misses, []);
});
