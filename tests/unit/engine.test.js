import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyAction, checkInvariants, makeStack, topRun, bands, emptyCells } from '../../web/engine/engine.js';
import { Rng } from '../../web/engine/rng.js';
import { DEFAULT_RULES } from '../../web/engine/rules.js';
import { testLevel, at, makeState, boardMap } from './helpers.js';

const place = (s, tray, q, r) => applyAction(s, { type: 'place', tray, cell: at(s, q, r) });

// ---------- R1 / R2 / R3 ----------

test('R1 new game: board matches the shape, tray holds traySize stacks, nothing cleared', () => {
  const s = newGame(testLevel());
  assert.equal(s.cells.length, 19);
  assert.equal(s.board.length, 19);
  assert.ok(s.board.every((x) => x.length === 0));
  assert.equal(s.tray.length, DEFAULT_RULES.traySize);
  assert.ok(s.tray.every((t) => t && t.length >= 2));
  assert.equal(s.status, 'playing');
  assert.equal(s.cleared, 0);
  assert.deepEqual(checkInvariants(s), []);
});

test('R1 state is plain JSON and the input state is never changed', () => {
  const s = newGame(testLevel());
  const before = JSON.stringify(s);
  assert.deepEqual(JSON.parse(before), s);
  const r = applyAction(s, { type: 'place', tray: 0, cell: 0 });
  assert.ok(r.state);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(JSON.parse(JSON.stringify(r.state)), r.state);
});

test('R2 placing puts the tray stack on the empty cell and empties that slot', () => {
  const s = makeState({ tray: [[1, 1], [2, 2], [3, 3]] });
  const r = place(s, 1, 0, 0);
  assert.deepEqual(boardMap(r.state), { '0,0': [2, 2] });
  assert.deepEqual(r.state.tray, [[1, 1], null, [3, 3]]);
  assert.equal(r.state.moves, 1);
  assert.equal(r.events[0].type, 'place');
});

test('R2 cannot place on a taken cell, from an empty or bad slot, on a bad cell, or after the game ends', () => {
  const s = makeState({ board: { '0,0': [1] }, tray: [[2, 2], null, [3, 3]] });
  assert.equal(place(s, 0, 0, 0).error, 'cell-taken');
  assert.equal(place(s, 1, 1, 0).error, 'tray-slot-empty');
  assert.equal(applyAction(s, { type: 'place', tray: 5, cell: 1 }).error, 'bad-tray-slot');
  assert.equal(applyAction(s, { type: 'place', tray: 0, cell: 99 }).error, 'bad-cell');
  assert.equal(applyAction(s, { type: 'place', tray: 0, cell: -1 }).error, 'bad-cell');
  assert.equal(applyAction(s, { type: 'place', tray: '0', cell: 1 }).error, 'bad-tray-slot');
  assert.equal(applyAction(s, { type: 'jump' }).error, 'bad-action');
  assert.equal(applyAction(s, null).error, 'bad-action');
  assert.equal(applyAction({ ...s, status: 'lost' }, { type: 'place', tray: 0, cell: 1 }).error, 'game-over');
  assert.equal(applyAction({ ...s, status: 'won' }, { type: 'place', tray: 0, cell: 1 }).error, 'game-over');
});

test('R3 tray refills only after all three stacks are placed', () => {
  let s = makeState({ tray: [[0, 1], [2, 3], [1, 2]] });
  s = place(s, 0, -2, 0).state;
  assert.equal(s.tray.filter(Boolean).length, 2);
  s = place(s, 1, 2, 0).state;
  assert.equal(s.tray.filter(Boolean).length, 1);
  const r = place(s, 2, 0, -2);
  assert.equal(r.state.tray.filter(Boolean).length, 3);
  assert.ok(r.events.some((e) => e.type === 'refill'));
  assert.deepEqual(checkInvariants(r.state), []);
});

// ---------- R4 ----------

test('R4 offered stacks respect height, band count, color range, and never repeat a band color', () => {
  for (const gen of [
    { colors: 3, minH: 2, maxH: 3, maxSeg: 1, helpPct: 0 },
    { colors: 5, minH: 2, maxH: 5, maxSeg: 2, helpPct: 0 },
    { colors: 8, minH: 2, maxH: 7, maxSeg: 3, helpPct: 0 },
  ]) {
    const rng = new Rng(42);
    const seenBands = new Set();
    for (let i = 0; i < 3000; i++) {
      const st = makeStack(rng, gen, null);
      assert.ok(st.length >= gen.minH && st.length <= gen.maxH, `height ${st.length}`);
      const b = bands(st);
      seenBands.add(b);
      assert.ok(b >= 1 && b <= gen.maxSeg, `bands ${b}`);
      assert.ok(st.every((c) => Number.isInteger(c) && c >= 0 && c < gen.colors));
    }
    // Every band count up to maxSeg actually shows up.
    for (let b = 1; b <= gen.maxSeg; b++) assert.ok(seenBands.has(b), `never saw ${b} bands`);
  }
});

test('R4 with soloPct set, only about soloPct percent of offered stacks are one color; the rest have 2 to maxSeg bands', () => {
  for (const soloPct of [0, 20, 100]) {
    const gen = { colors: 5, minH: 2, maxH: 5, maxSeg: 3, helpPct: 0, soloPct };
    const rng = new Rng(11);
    const counts = [0, 0, 0, 0];
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const st = makeStack(rng, gen, null);
      assert.ok(st.length >= gen.minH && st.length <= gen.maxH);
      counts[bands(st)]++;
    }
    // A 2-tall stack can hold 2 bands, so a single band only comes from the soloPct roll.
    const solo = counts[1] / N;
    assert.ok(Math.abs(solo - soloPct / 100) < 0.03, `soloPct ${soloPct}: one-color share ${solo}`);
    if (soloPct < 100) assert.ok(counts[2] > 0 && counts[3] > 0, `soloPct ${soloPct}: bands ${counts}`);
  }
});

test('R4 a game started from a level with soloPct keeps using it for every refill', () => {
  const lvl = testLevel({ colors: 5, maxSeg: 3, maxH: 5, soloPct: 0, seed: 3 });
  let s = newGame(lvl);
  assert.equal(s.gen.soloPct, 0);
  for (let i = 0; i < 30 && s.status === 'playing'; i++) {
    for (const st of s.tray) if (st) assert.ok(bands(st) >= 2, `one-color stack ${st}`);
    const slot = s.tray.findIndex(Boolean);
    const cell = s.board.findIndex((b) => b.length === 0);
    s = applyAction(s, { type: 'place', tray: slot, cell }).state;
  }
});

test('R4 every color appears in offered stacks', () => {
  const rng = new Rng(7);
  const seen = new Set();
  for (let i = 0; i < 500; i++) for (const c of makeStack(rng, { colors: 8, minH: 2, maxH: 6, maxSeg: 3, helpPct: 0 }, null)) seen.add(c);
  assert.equal(seen.size, 8);
});

// ---------- R5 - R9 ----------

test('R5 no slide when no neighbor shares the top color', () => {
  const s = makeState({ board: { '1,0': [1, 2] }, tray: [[0, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [1, 2], '0,0': [0, 0] });
  assert.equal(r.events.filter((e) => e.type === 'move').length, 0);
});

test('R5 matching top tiles slide together (only the top band moves)', () => {
  const s = makeState({ board: { '1,0': [1, 1, 0] }, tray: [[0, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  // placed [0,0] is all one color, so the neighbor's top 0 slides onto it
  assert.deepEqual(boardMap(r.state), { '1,0': [1, 1], '0,0': [0, 0, 0] });
  assert.deepEqual(r.events[1], { type: 'move', from: at(s, 1, 0), to: at(s, 0, 0), color: 0, count: 1 });
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R6 tiles slide to the all-one-color stack first', () => {
  // placed [2,2,0] is mixed; neighbor [0] is all one color
  const s = makeState({ board: { '1,0': [0] }, tray: [[2, 2, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [0, 0], '0,0': [2, 2] });
});

test('R6 when nobody is all one color, tiles slide to the stack with the most of that color on top', () => {
  const s = makeState({ board: { '1,0': [2, 0, 0, 0] }, tray: [[1, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [2, 0, 0, 0, 0], '0,0': [1] });
});

test('R6 when both are all one color, the taller one wins', () => {
  const s = makeState({ board: { '1,0': [0, 0, 0] }, tray: [[0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [0, 0, 0, 0] });
});

test('R6 a full tie goes to the stack you just placed', () => {
  const s = makeState({ board: { '1,0': [0, 0] }, tray: [[0, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '0,0': [0, 0, 0, 0] });
});

test('R6 a tie between neighbors goes to the first one clockwise from the right', () => {
  // Right (1,0) and left (-1,0) are both [0,0]; placed [1,0] is mixed.
  // The whole touching group gathers (R7), onto the right one.
  const s = makeState({ board: { '1,0': [0, 0], '-1,0': [0, 0] }, tray: [[1, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [0, 0, 0, 0, 0], '0,0': [1] });
  // And the mirror: neighbors up-right (1,-1) and left (-1,0): right comes first going
  // clockwise (right, down-right, down-left, left, up-left, up-right), so left wins.
  const s2 = makeState({ board: { '1,-1': [0, 0], '-1,0': [0, 0] }, tray: [[1, 0], [3], [3]] });
  const r2 = place(s2, 0, 0, 0);
  assert.deepEqual(boardMap(r2.state), { '-1,0': [0, 0, 0, 0, 0], '0,0': [1] });
});

test('R7 when the placed stack is the destination, every matching neighbor sends its top band', () => {
  const s = makeState({ board: { '1,0': [1, 0], '-1,0': [2, 0], '0,1': [3, 0, 0] }, tray: [[0, 0, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [1], '-1,0': [2], '0,1': [3], '0,0': [0, 0, 0, 0, 0, 0, 0] });
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R7 placing between two matching stacks that do not touch each other gathers all three', () => {
  // Left (-1,0) and right (1,0) don't touch each other, only the placed cell.
  // Left is all one color, so it's the destination; right still sends its top
  // band there through the placed stack.
  const s = makeState({ board: { '-1,0': [0, 0, 0], '1,0': [2, 0, 0] }, tray: [[1, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '-1,0': [0, 0, 0, 0, 0, 0], '1,0': [2], '0,0': [1] });
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R7 a whole chain of touching matching stacks gathers onto one stack', () => {
  // A line of four: (-2,0) (-1,0) [placed (0,0)] (1,0), all showing 0 on top.
  const s = makeState({ board: { '-2,0': [0, 0, 0, 0], '-1,0': [3, 0], '1,0': [2, 0, 0] }, tray: [[1, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '-2,0': [0, 0, 0, 0, 0, 0, 0, 0], '-1,0': [3], '1,0': [2], '0,0': [1] });
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R8 chain reaction: an uncovered top slides on to its own neighbor', () => {
  // E (1,0) = [1,0]; its other neighbor (2,0) = [1,1].
  const s = makeState({ board: { '1,0': [1, 0], '2,0': [1, 1] }, tray: [[0, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '0,0': [0, 0, 0], '2,0': [1, 1, 1] });
  assert.equal(r.events.filter((e) => e.type === 'move').length, 2);
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R8 after any move, no two neighboring stacks share a top color', () => {
  let s = newGame(testLevel({ colors: 3, maxSeg: 2 }));
  const rng = new Rng(3);
  for (let i = 0; i < 300 && s.status === 'playing'; i++) {
    const empty = emptyCells(s);
    const slots = s.tray.map((t, k) => (t ? k : -1)).filter((k) => k >= 0);
    const r = applyAction(s, { type: 'place', tray: rng.pick(slots), cell: rng.pick(empty) });
    s = r.state;
    assert.deepEqual(checkInvariants(s), []);
  }
});

test('R9 a stack with 10 of one color on top clears and counts toward the goal', () => {
  const s = makeState({ board: { '1,0': [3, 0, 0, 0, 0, 0] }, tray: [[0, 0, 0, 0, 0], [3], [3]] });
  // placed: all one color, run 5; neighbor run 5 but mixed -> placed is the destination
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [3] });
  assert.equal(r.state.cleared, 10);
  assert.equal(r.state.clearedByColor[0], 10);
  const clear = r.events.find((e) => e.type === 'clear');
  assert.deepEqual(clear, { type: 'clear', cell: at(s, 0, 0), color: 0, count: 10, wave: 1 });
  assert.equal(r.state.bestCombo, 1);
});

test('R9 only the top band clears; tiles below stay', () => {
  const s = makeState({ board: { '1,0': [0, 0, 0, 0, 0, 0, 0, 0] }, tray: [[2, 2, 0, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  // neighbor is all one color -> it receives -> 10 -> clears; placed keeps [2,2]
  assert.deepEqual(boardMap(r.state), { '0,0': [2, 2] });
  assert.equal(r.state.cleared, 10);
});

test('R9 more than 10 on top clears the whole band', () => {
  const s = makeState({ board: { '1,0': [0, 0, 0, 0, 0, 0, 0, 0, 0] }, tray: [[0, 0, 0], [3], [3]] });
  const r = place(s, 0, 0, 0);
  assert.equal(r.state.cleared, 12);
  assert.deepEqual(boardMap(r.state), {});
});

test('R9 a clear that uncovers a new top can set off a second round (combo)', () => {
  // placed [1,1,1,1,0,0,0,0,0,0] (run 6, mixed) vs E [3,0,0,0,0] (run 4, mixed):
  // placed has more on top -> gets 4 -> 10 -> clears (round 1) -> uncovers [1,1,1,1],
  // which slides to W [1,1,1,1,1,1] (all one color) -> 10 -> clears (round 2).
  const s = makeState({
    board: { '1,0': [3, 0, 0, 0, 0], '-1,0': [1, 1, 1, 1, 1, 1] },
    tray: [[1, 1, 1, 1, 0, 0, 0, 0, 0, 0], [3], [3]],
  });
  const r = place(s, 0, 0, 0);
  assert.deepEqual(boardMap(r.state), { '1,0': [3] });
  assert.equal(r.state.cleared, 20);
  const clears = r.events.filter((e) => e.type === 'clear');
  assert.deepEqual(
    clears.map((e) => [e.color, e.count, e.wave]),
    [
      [0, 10, 1],
      [1, 10, 2],
    ],
  );
  assert.equal(r.state.bestCombo, 2);
  assert.deepEqual(r.events.find((e) => e.type === 'combo'), { type: 'combo', waves: 2, cleared: 20 });
  assert.deepEqual(r.state.clearLog, [0, 1]);
});

test('R9 the clear threshold comes from the rules setting', () => {
  const s = makeState({ board: { '1,0': [0, 0] }, tray: [[0, 0], [3], [3]] });
  s.rules = { ...s.rules, clearThreshold: 4 };
  const r = place(s, 0, 0, 0);
  assert.equal(r.state.cleared, 4);
  const s10 = makeState({ board: { '1,0': [0, 0] }, tray: [[0, 0], [3], [3]] });
  assert.equal(place(s10, 0, 0, 0).state.cleared, 0);
});

// ---------- R10 / R11 ----------

/** Every cell filled with a proper 3-coloring (no two neighbors share a color), center left empty. */
function fullBoardExceptCenter(level) {
  const s = makeState({ level });
  for (let i = 0; i < s.cells.length; i++) {
    const [q, r] = s.cells[i];
    s.board[i] = [(((q - r) % 3) + 3) % 3];
  }
  s.board[at(s, 0, 0)] = [];
  return s;
}

test('R10 reaching the goal wins at once, and win is checked before lose', () => {
  // The placed stack clears its top ten 0s but keeps a 3 underneath, so the board
  // ends up full -- yet the goal was reached, so it's a win, not a loss.
  const s = fullBoardExceptCenter({ goal: 10, colors: 4 });
  s.tray = [[3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [3], [3]];
  s.dealt = s.board.reduce((n, x) => n + x.length, 0) + 13;
  const r = place(s, 0, 0, 0);
  assert.equal(r.state.board.filter((x) => !x.length).length, 0, 'board is full');
  assert.equal(r.state.cleared, 10);
  assert.equal(r.state.status, 'won');
  assert.ok(r.events.some((e) => e.type === 'won'));
  assert.ok(!r.events.some((e) => e.type === 'lost'));
  assert.ok(!r.events.some((e) => e.type === 'refill'));
});

test('R10 not yet at the goal keeps playing', () => {
  const s = makeState({ board: { '1,0': [0, 0, 0, 0, 0] }, tray: [[0, 0, 0, 0, 0], [3], [3]], level: { goal: 11 } });
  const r = place(s, 0, 0, 0);
  assert.equal(r.state.cleared, 10);
  assert.equal(r.state.status, 'playing');
});

test('R11 a move that fills the board without reaching the goal loses', () => {
  const s = fullBoardExceptCenter({ goal: 999, colors: 4 });
  s.tray = [[3, 3], [3], [3]];
  s.dealt = s.board.reduce((n, x) => n + x.length, 0) + 4;
  assert.deepEqual(checkInvariants(s), []);
  const r = place(s, 0, 0, 0);
  assert.equal(r.state.status, 'lost');
  assert.ok(r.events.some((e) => e.type === 'lost'));
  assert.deepEqual(checkInvariants(r.state), []);
});

test('R11 the game is not lost while any cell is empty, even with a bad tray', () => {
  const s = makeState({ board: { '1,0': [1] }, tray: [[2], [3], [2]] });
  const r = place(s, 0, -2, 0);
  assert.equal(r.state.status, 'playing');
});

// ---------- R12 ----------

test('R12 undo restores the board, tray, score and upcoming stacks exactly', () => {
  const s0 = newGame(testLevel({ seed: 9 }));
  const s1 = applyAction(s0, { type: 'place', tray: 0, cell: 3 }).state;
  const s2 = applyAction(s1, { type: 'place', tray: 1, cell: 7 }).state;
  const s3 = applyAction(s2, { type: 'place', tray: 2, cell: 11 }).state; // triggers a refill
  const u = applyAction(s3, { type: 'undo' });
  assert.ok(u.state);
  for (const k of ['board', 'tray', 'rng', 'cleared', 'moves', 'bestCombo', 'dealt', 'status', 'clearedByColor']) {
    assert.deepEqual(u.state[k], s2[k], k);
  }
  assert.equal(u.state.undoLeft, DEFAULT_RULES.undoPerAttempt - 1);
  // Same move again gives the same refill: undo can't re-roll the tray.
  const again = applyAction(u.state, { type: 'place', tray: 2, cell: 11 }).state;
  assert.deepEqual(again.tray, s3.tray);
  assert.deepEqual(checkInvariants(u.state), []);
});

test('R12 undo is limited per attempt and needs a move to undo', () => {
  let s = newGame(testLevel());
  assert.equal(applyAction(s, { type: 'undo' }).error, 'nothing-to-undo');
  const empties = [0, 1, 2, 3, 4, 5, 6, 7];
  let e = 0;
  for (let i = 0; i < DEFAULT_RULES.undoPerAttempt; i++) {
    s = applyAction(s, { type: 'place', tray: s.tray.findIndex(Boolean), cell: empties[e++] }).state;
    s = applyAction(s, { type: 'undo' }).state;
    e--;
  }
  assert.equal(s.undoLeft, 0);
  s = applyAction(s, { type: 'place', tray: s.tray.findIndex(Boolean), cell: empties[e] }).state;
  assert.equal(applyAction(s, { type: 'undo' }).error, 'no-undo-left');
});

test('R12 undo works right after losing, but not after winning', () => {
  const s = fullBoardExceptCenter({ goal: 999, colors: 4 });
  s.tray = [[3, 3], [3], [3]];
  s.dealt = s.board.reduce((n, x) => n + x.length, 0) + 4;
  const lost = place(s, 0, 0, 0).state;
  assert.equal(lost.status, 'lost');
  const back = applyAction(lost, { type: 'undo' }).state;
  assert.equal(back.status, 'playing');
  assert.equal(back.board[at(s, 0, 0)].length, 0);

  const w = makeState({ board: { '1,0': [0, 0, 0, 0, 0] }, tray: [[0, 0, 0, 0, 0], [3], [3]], level: { goal: 10 } });
  const won = place(w, 0, 0, 0).state;
  assert.equal(won.status, 'won');
  assert.equal(applyAction(won, { type: 'undo' }).error, 'game-over');
});

// ---------- R13 / R14 / R15 ----------

test('R13 each attempt deals a different run of stacks; the same attempt is identical', () => {
  const lvl = testLevel({ seed: 77 });
  const a0 = newGame(lvl, { attempt: 0 });
  const a0b = newGame(lvl, { attempt: 0 });
  const a1 = newGame(lvl, { attempt: 1 });
  assert.deepEqual(a0.tray, a0b.tray);
  assert.notDeepEqual(a0.tray, a1.tray);
  assert.equal(a1.attempt, 1);
});

test('R13 starting stacks are the same on every attempt', () => {
  const lvl = testLevel({ seed: 5, startStacks: 5, colors: 5 });
  const a0 = newGame(lvl, { attempt: 0 });
  const a3 = newGame(lvl, { attempt: 3 });
  assert.deepEqual(a0.board, a3.board);
});

test('R14 helpPct 100: every new stack tops with a color already on the board', () => {
  let s = makeState({ board: { '2,0': [1], '-2,0': [3] }, level: { helpPct: 100, colors: 6 } });
  s.gen = { ...s.gen, helpPct: 100, colors: 6 };
  const rng = new Rng(11);
  for (let i = 0; i < 400; i++) {
    const st = makeStack(rng, s.gen, s.board);
    assert.ok([1, 3].includes(st[st.length - 1]), `top ${st[st.length - 1]}`);
  }
  // helpPct 0: all colors show up on top
  const tops = new Set();
  for (let i = 0; i < 400; i++) {
    const st = makeStack(rng, { ...s.gen, helpPct: 0 }, s.board);
    tops.add(st[st.length - 1]);
  }
  assert.equal(tops.size, 6);
});

test('R14 helpful offers on an empty board fall back to any color', () => {
  const rng = new Rng(1);
  const board = [[], [], []];
  for (let i = 0; i < 50; i++) {
    const st = makeStack(rng, { colors: 4, minH: 2, maxH: 3, maxSeg: 1, helpPct: 100 }, board);
    assert.ok(st[0] >= 0 && st[0] < 4);
  }
});

test('R15 starting stacks: the right count, none matching a neighbor, none ready to clear', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = newGame(testLevel({ seed, startStacks: 6, colors: 5, maxH: 6, maxSeg: 3 }));
    assert.equal(s.board.filter((x) => x.length).length, 6);
    assert.deepEqual(checkInvariants(s), []);
    for (const st of s.board) assert.ok(topRun(st) < DEFAULT_RULES.clearThreshold);
  }
});

// ---------- invariants ----------

test('tiles are never created or lost across many random games', () => {
  for (let seed = 1; seed <= 25; seed++) {
    let s = newGame(testLevel({ seed, colors: 3 + (seed % 5), maxH: 6, maxSeg: 1 + (seed % 3), startStacks: seed % 4 }));
    const rng = new Rng(seed * 31);
    while (s.status === 'playing') {
      const slots = s.tray.map((t, k) => (t ? k : -1)).filter((k) => k >= 0);
      const r = applyAction(s, { type: 'place', tray: rng.pick(slots), cell: rng.pick(emptyCells(s)) });
      assert.ok(!r.error, r.error);
      s = r.state;
      const problems = checkInvariants(s);
      assert.deepEqual(problems, [], `seed ${seed}: ${problems.join('; ')}`);
      if (s.status === 'lost' && rng.chance(30) && s.undoLeft > 0) s = applyAction(s, { type: 'undo' }).state;
    }
  }
});

test('checkInvariants catches a broken state', () => {
  const s = makeState({ board: { '0,0': [0], '1,0': [0] } });
  assert.ok(checkInvariants(s).some((p) => p.includes('share top color')));
  const t = makeState({ board: { '0,0': [0] } });
  t.dealt += 1;
  assert.ok(checkInvariants(t).some((p) => p.startsWith('tiles')));
});
