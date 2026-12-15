import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseMove, playGame } from '../../web/engine/bot.js';
import { newGame, applyAction, emptyCells } from '../../web/engine/engine.js';
import { Rng } from '../../web/engine/rng.js';
import { testLevel, makeState, at } from './helpers.js';

test('bot always picks a legal move', () => {
  let s = newGame(testLevel({ colors: 5, maxSeg: 2 }));
  for (let i = 0; i < 60 && s.status === 'playing'; i++) {
    const m = chooseMove(s);
    assert.ok(s.tray[m.tray]);
    assert.equal(s.board[m.cell].length, 0);
    s = applyAction(s, { type: 'place', ...m }).state;
  }
});

test('bot takes an obvious clear', () => {
  const s = makeState({ board: { '2,0': [0, 0, 0, 0, 0, 0, 0, 0] }, tray: [[3, 3], [0, 0], [2]] });
  const m = chooseMove(s);
  assert.equal(m.tray, 1);
  assert.ok(s.nbrs[at(s, 2, 0)].includes(m.cell));
});

test('bot plays deterministically', () => {
  const lvl = testLevel({ colors: 6, maxSeg: 3, maxH: 6, seed: 4 });
  const a = playGame(newGame(lvl), { maxMoves: 80 });
  const b = playGame(newGame(lvl), { maxMoves: 80 });
  assert.deepEqual(a.state, b.state);
});

test('bot clears far more tiles than random play', () => {
  let botTotal = 0;
  let randTotal = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const lvl = testLevel({ colors: 6, maxSeg: 2, maxH: 5, seed, goal: 1e9 });
    botTotal += playGame(newGame(lvl), { maxMoves: 60 }).cleared;
    let s = newGame(lvl);
    const rng = new Rng(seed);
    for (let i = 0; i < 60 && s.status === 'playing'; i++) {
      const slots = s.tray.map((t, k) => (t ? k : -1)).filter((k) => k >= 0);
      s = applyAction(s, { type: 'place', tray: rng.pick(slots), cell: rng.pick(emptyCells(s)) }).state;
    }
    randTotal += s.cleared;
  }
  assert.ok(botTotal > randTotal * 2, `bot ${botTotal} vs random ${randTotal}`);
});

test('playGame with ignoreGoal keeps going past the goal; stopAt ends it early', () => {
  const lvl = testLevel({ colors: 3, maxSeg: 1, goal: 20 });
  const normal = playGame(newGame(lvl));
  assert.ok(normal.won);
  assert.ok(normal.cleared >= 20);
  const long = playGame(newGame(lvl), { ignoreGoal: true, stopAt: 60 });
  assert.ok(long.cleared >= 60);
  assert.equal(long.state.status, 'playing');
});
