// Frozen stacks (R20) and locked spaces (R21).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyAction, checkInvariants, emptyCells, topRun } from '../../web/engine/engine.js';
import { chooseMove, playGame } from '../../web/engine/bot.js';
import { testLevel, at, makeState, boardMap } from './helpers.js';

const place = (s, tray, q, r) => applyAction(s, { type: 'place', tray, cell: at(s, q, r) });
const nine = (c) => new Array(9).fill(c);

/** A state with frozen cells and locked cells given as { 'q,r': n }. */
function obstacleState({ board = {}, tray, ice = {}, locks = {}, ...over }) {
  const s = makeState({ board, tray, ...over });
  for (const [k, n] of Object.entries(ice)) s.ice[at(s, ...k.split(',').map(Number))] = n;
  for (const [k, n] of Object.entries(locks)) s.locks[at(s, ...k.split(',').map(Number))] = n;
  return s;
}

// ---------- R20 frozen stacks ----------

test('R20 R7 a touching group stops at a frozen stack: tiles never gather through the ice', () => {
  // Placed (0,0) touches (1,0) and the frozen (-1,0); beyond the ice, (-2,0) also shows 0.
  const s = obstacleState({ board: { '1,0': [3, 0], '-1,0': [2, 0], '-2,0': [0, 0, 0] }, ice: { '-1,0': 1 }, tray: [[1, 0], [3], [3]], level: { goal: 999 } });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '0,0': [1, 0, 0], '1,0': [3], '-1,0': [2, 0], '-2,0': [0, 0, 0] });
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R20 a frozen stack neither gives nor takes tiles', () => {
  // (0,0) is frozen with 1 on top; placing a 1 next to it slides nothing.
  const s = obstacleState({ board: { '0,0': [0, 1] }, ice: { '0,0': 1 }, tray: [[1], [2], [3]], level: { goal: 999 } });
  const r = place(s, 0, 1, 0);
  assert.ok(!r.error, r.error);
  assert.deepEqual(boardMap(r.state), { '0,0': [0, 1], '1,0': [1] });
  assert.ok(!r.events.some((e) => e.type === 'move'));
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R20 you cannot place on a frozen stack', () => {
  const s = obstacleState({ board: { '0,0': [0, 1] }, ice: { '0,0': 2 }, tray: [[1], [2], [3]] });
  assert.equal(place(s, 0, 0, 0).error, 'cell-taken');
});

test('R20 a clear right next to a frozen stack melts one layer; at zero it thaws and slides', () => {
  // (1,0) has nine 2s; placing a 2 at (2,0) makes ten, which clear next to the frozen (0,0).
  // Thawed, (0,0)'s top 3 matches (-1,0) and they slide together.
  const s = obstacleState({
    board: { '0,0': [0, 3], '1,0': nine(2), '-1,0': [3, 3] },
    ice: { '0,0': 1 },
    tray: [[2], [4], [5]],
    level: { goal: 999 },
  });
  const r = place(s, 0, 2, 0);
  assert.ok(!r.error, r.error);
  assert.equal(r.state.ice[at(s, 0, 0)], 0);
  const thaw = r.events.find((e) => e.type === 'thaw');
  assert.deepEqual(thaw, { type: 'thaw', cell: at(s, 0, 0), left: 0 });
  // The thawed 3 slid onto (-1,0), which has more 3s on top (R6).
  const b = boardMap(r.state);
  assert.deepEqual(b['0,0'], [0]);
  assert.deepEqual(b['-1,0'], [3, 3, 3]);
  assert.equal(r.state.cleared, 10);
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R20 more ice needs more clears: one clear melts one layer only', () => {
  const s = obstacleState({
    board: { '0,0': [0, 3], '1,0': nine(2), '-1,0': [3, 3] },
    ice: { '0,0': 2 },
    tray: [[2], [4], [5]],
    level: { goal: 999 },
  });
  const r = place(s, 0, 2, 0);
  assert.equal(r.state.ice[at(s, 0, 0)], 1);
  assert.deepEqual(r.events.find((e) => e.type === 'thaw'), { type: 'thaw', cell: at(s, 0, 0), left: 1 });
  assert.deepEqual(boardMap(r.state)['-1,0'], [3, 3], 'still frozen, so nothing slid');
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R20 a clear that is not next to the frozen stack melts nothing', () => {
  const s = obstacleState({
    board: { '0,0': [0, 3], '2,0': nine(2) },
    ice: { '0,0': 1 },
    tray: [[2], [4], [5]],
    level: { goal: 999 },
  });
  const r = place(s, 0, 2, -1);
  assert.equal(r.state.cleared, 10);
  assert.equal(r.state.ice[at(s, 0, 0)], 1);
  assert.ok(!r.events.some((e) => e.type === 'thaw'));
});

test('R20 undo puts the ice back', () => {
  const s = obstacleState({
    board: { '0,0': [0, 3], '1,0': nine(2) },
    ice: { '0,0': 1 },
    tray: [[2], [4], [5]],
    level: { goal: 999 },
  });
  const r = place(s, 0, 2, 0);
  assert.equal(r.state.ice[at(s, 0, 0)], 0);
  const u = applyAction(r.state, { type: 'undo' });
  assert.equal(u.state.ice[at(s, 0, 0)], 1);
  assert.deepEqual(u.state.board, s.board);
});

// ---------- R21 locked spaces ----------

test('R21 you cannot place on a locked space', () => {
  const s = obstacleState({ tray: [[1], [2], [3]], locks: { '1,0': 20 } });
  assert.equal(place(s, 0, 1, 0).error, 'cell-locked');
  assert.ok(!emptyCells(s).includes(at(s, 1, 0)), 'a locked space is not a free cell');
});

test('R21 a locked space opens once the tiles cleared reach its number', () => {
  const s = obstacleState({ board: { '1,0': nine(2) }, tray: [[2], [4], [5]], locks: { '-2,0': 10, '-2,1': 11 }, level: { goal: 999 } });
  const r = place(s, 0, 2, 0);
  assert.equal(r.state.cleared, 10);
  assert.equal(r.state.locks[at(s, -2, 0)], 0, '10 cleared opens the 10');
  assert.equal(r.state.locks[at(s, -2, 1)], 11, 'but not the 11');
  assert.deepEqual(r.events.filter((e) => e.type === 'unlock'), [{ type: 'unlock', cell: at(s, -2, 0) }]);
  assert.ok(!place(r.state, 1, -2, 0).error, 'now you can place there');
  assert.deepEqual(checkInvariants(r.state), []);
});

/** Every unlocked cell full (no matching neighbors), except the ones listed. */
function fullBoard(s, except, lockedCells) {
  const skip = new Set([...except, ...lockedCells].map(([q, r]) => at(s, q, r)));
  s.board = s.board.map((_, i) => (skip.has(i) ? [] : [5 + ((s.cells[i][0] - s.cells[i][1] + 30) % 3)]));
  s.dealt = s.cleared + [...s.board, ...s.tray].reduce((n, x) => n + (x ? x.length : 0), 0);
  return s;
}

test('R21 a board whose only open cells are locked is lost', () => {
  let s = obstacleState({ tray: [[0], [1], [1]], locks: { '-2,0': 50 }, level: { goal: 999, colors: 8 } });
  s = fullBoard(s, [[0, 0]], [[-2, 0]]);
  // Clear neighbors of (0,0) of color 0 so nothing slides.
  const r = place(s, 0, 0, 0);
  assert.ok(!r.error, r.error);
  assert.equal(r.state.status, 'lost');
});

test('R21 a clear that opens a locked space is checked before losing', () => {
  // Placing [3, 2] at (2,0), the last open cell, sends its 2 to (1,0), which then
  // clears ten 2s but keeps its 0. Both cells stay filled, so only the lock can save us.
  let s = obstacleState({ tray: [[3, 2], [4], [4]], locks: { '-2,0': 10 }, level: { goal: 999, colors: 8 } });
  s = fullBoard(s, [[2, 0]], [[-2, 0]]);
  s.board[at(s, 1, 0)] = [0, ...nine(2)];
  s.dealt = s.cleared + [...s.board, ...s.tray].reduce((n, x) => n + (x ? x.length : 0), 0);
  const r = place(s, 0, 2, 0);
  assert.ok(!r.error, r.error);
  assert.equal(r.state.cleared, 10);
  assert.deepEqual(boardMap(r.state)['1,0'], [0]);
  assert.deepEqual(boardMap(r.state)['2,0'], [3]);
  assert.equal(r.state.status, 'playing', 'the opened space keeps the game going');
  assert.deepEqual(emptyCells(r.state), [at(s, -2, 0)]);
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R21 undo locks the space again', () => {
  const s = obstacleState({ board: { '1,0': nine(2) }, tray: [[2], [4], [5]], locks: { '-2,0': 10 }, level: { goal: 999 } });
  const r = place(s, 0, 2, 0);
  const u = applyAction(r.state, { type: 'undo' });
  assert.equal(u.state.locks[at(s, -2, 0)], 10);
});

// ---------- level setup ----------

test('R20 R21 a level places its frozen stacks and locked spaces the same way on every attempt', () => {
  const lvl = testLevel({ shape: { id: 'big-lagoon' }, colors: 6, maxSeg: 2, maxH: 5, frozen: 3, iceMax: 2, locks: [30, 60], goal: 90, seed: 11 });
  const a = newGame(lvl, { attempt: 0 });
  const b = newGame(lvl, { attempt: 5 });
  assert.deepEqual(a.ice, b.ice);
  assert.deepEqual(a.locks, b.locks);
  assert.deepEqual(a.board, b.board);
  const frozen = a.ice.map((n, i) => [n, i]).filter(([n]) => n > 0);
  assert.equal(frozen.length, 3);
  for (const [n, i] of frozen) {
    assert.ok(n >= 1 && n <= 2);
    assert.ok(a.board[i].length > 0, 'ice is always on a stack');
    assert.ok(topRun(a.board[i]) < 10);
    assert.ok(a.nbrs[i].length >= 3, 'frozen stacks sit where clears can reach them');
    assert.ok(!a.nbrs[i].some((nb) => a.ice[nb] > 0), 'no two frozen stacks touch');
  }
  const locked = a.locks.map((n, i) => [n, i]).filter(([n]) => n > 0);
  assert.deepEqual(locked.map(([n]) => n).sort((x, y) => x - y), [30, 60]);
  for (const [, i] of locked) assert.equal(a.board[i].length, 0, 'locked spaces start empty');
  assert.deepEqual(checkInvariants(a), []);
});

test('R20 R21 levels without obstacles have no ice and no locks', () => {
  const s = newGame(testLevel());
  assert.ok(s.ice.every((n) => n === 0));
  assert.ok(s.locks.every((n) => n === 0));
});

test('R20 R21 games saved before obstacles existed (no ice or locks) still play', () => {
  const s = newGame(testLevel({ goal: 999 }));
  delete s.ice;
  delete s.locks;
  assert.deepEqual(checkInvariants(s), []);
  const r = applyAction(s, { type: 'place', tray: 0, cell: 0 });
  assert.ok(!r.error, r.error);
  assert.deepEqual(checkInvariants(r.state), []);
  assert.ok(chooseMove(s));
});

test('R20 R21 the bot never places on a locked space and plays obstacle levels to the end', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const lvl = testLevel({ shape: { id: 'coconut' }, colors: 5, maxSeg: 2, maxH: 5, helpPct: 40, frozen: 2, iceMax: 2, locks: [20, 40], goal: 1e9, seed });
    playGame(newGame(lvl), {
      ignoreGoal: true,
      maxMoves: 300,
      onMove: (s, move) => {
        assert.deepEqual(checkInvariants(s), [], `seed ${seed}`);
        assert.ok(move.cell >= 0);
      },
    });
    let s = newGame(lvl);
    for (let i = 0; i < 40 && s.status === 'playing'; i++) {
      const m = chooseMove(s);
      assert.equal(s.locks[m.cell], 0, 'bot picked a locked space');
      s = applyAction(s, { type: 'place', ...m }).state;
    }
  }
});
