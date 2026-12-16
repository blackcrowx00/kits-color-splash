import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, normalizeSave } from '../../web/engine/save.js';
import { beginLevel, retryLevel, updateLevelGame, beginDaily, updateDailyGame, startOver, beginReplay, updateReplayGame, tryAgain } from '../../web/engine/progress.js';
import { levelFor } from '../../web/engine/catalog.js';
import { dailyLevel } from '../../web/engine/daily.js';
import { applyAction, emptyCells } from '../../web/engine/engine.js';
import { chooseMove } from '../../web/engine/bot.js';

function playOut(state, onEach) {
  let s = state;
  while (s.status === 'playing') {
    const action = { type: 'place', ...chooseMove(s) };
    const next = applyAction(s, action).state;
    onEach(s, next, action);
    s = next;
  }
  return s;
}

test('R19 winning a level unlocks the next one and resets the attempt', () => {
  let save = defaultSave();
  const started = beginLevel(save, levelFor);
  assert.equal(started.resumed, false);
  assert.equal(started.state.levelN, 1);
  save = started.save;
  assert.equal(save.stats.games, 1);
  const end = playOut(started.state, (b, a, act) => {
    save = updateLevelGame(save, b, a, act);
  });
  assert.equal(end.status, 'won');
  assert.equal(save.level, 2);
  assert.equal(save.attempt, 0);
  assert.equal(save.levelGame, null);
  assert.equal(save.stats.levelsWon, 1);
  assert.ok(save.stats.tilesCleared >= end.goal);
  // The save survives a round trip through normalizeSave unchanged.
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify(save))), save);
});

test('R19 a level in progress resumes exactly; a retry starts the next attempt', () => {
  let save = defaultSave();
  let { save: s1, state } = beginLevel(save, levelFor);
  const action = { type: 'place', tray: 0, cell: 0 };
  const after = applyAction(state, action).state;
  save = updateLevelGame(s1, state, after, action);
  const again = beginLevel(normalizeSave(JSON.parse(JSON.stringify(save))), levelFor);
  assert.equal(again.resumed, true);
  assert.deepEqual(again.state, after);
  const retry = retryLevel(save, levelFor);
  assert.equal(retry.save.attempt, 1);
  assert.equal(retry.state.attempt, 1);
  assert.equal(retry.state.moves, 0);
  assert.notDeepEqual(retry.state.tray, state.tray);
});

test('R19 losing keeps the lost board saved so undo is still offered', () => {
  let save = defaultSave();
  save.level = 30;
  let { save: s, state } = beginLevel(save, levelFor);
  save = s;
  // Play legally into the ground: always the first slot, first open (empty, unlocked) cell.
  while (state.status === 'playing') {
    const action = { type: 'place', tray: state.tray.findIndex(Boolean), cell: emptyCells(state)[0] };
    const next = applyAction(state, action).state;
    save = updateLevelGame(save, state, next, action);
    state = next;
  }
  assert.equal(state.status, 'lost');
  assert.equal(save.levelGame.status, 'lost');
  assert.equal(save.level, 30);
  assert.equal(beginLevel(save, levelFor).resumed, true);
});

test('R17 R19 daily: tries count up, result is recorded with its try number, resume works', () => {
  const key = '2026-12-15';
  let save = defaultSave();
  const first = beginDaily(save, key, dailyLevel);
  save = first.save;
  assert.equal(save.daily[key].tries, 1);
  assert.equal(beginDaily(save, key, dailyLevel).resumed, true);
  const end = playOut(first.state, (b, a, act) => {
    save = updateDailyGame(save, key, b, a, act);
  });
  assert.equal(end.status, 'won');
  assert.equal(save.daily[key].won, true);
  assert.equal(save.daily[key].last.try, 1);
  assert.equal(save.daily[key].last.moves, end.moves);
  // Play again: a fresh try of the same deal.
  const second = beginDaily(save, key, dailyLevel, { fresh: true });
  assert.equal(second.save.daily[key].tries, 2);
  assert.deepEqual(second.state.tray, first.state.tray);
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify(second.save))), second.save);
});

test('R19 a daily from yesterday is replaced when today\'s daily starts; the level game is untouched', () => {
  let save = defaultSave();
  const lv = beginLevel(save, levelFor);
  save = lv.save;
  save = beginDaily(save, '2026-12-15', dailyLevel).save;
  const today = beginDaily(save, '2026-12-16', dailyLevel);
  assert.equal(today.resumed, false);
  assert.equal(today.save.dailyGame.key, '2026-12-16');
  assert.deepEqual(today.save.levelGame, lv.state);
});

test('R19 start over: back to level 1 with fresh stats and intros, keeping settings, dailies and family', () => {
  const s = normalizeSave({
    level: 49,
    attempt: 3,
    stats: { levelsWon: 48, games: 70, tilesCleared: 5000, bestCombo: 4 },
    settings: { sound: false, symbols: true, colorblind: true },
    daily: { '2026-12-15': { tries: 1, won: true, last: { won: true, moves: 20, cleared: 90, goal: 90, try: 1 } } },
    seenTutorial: true,
    seenTips: { frozen: true, locks: true },
  });
  s.family = { name: 'Kit', code: 'ABCD' };
  const r = beginLevel(s, levelFor).save;
  assert.ok(r.levelGame);
  const o = startOver(r);
  assert.equal(o.level, 1);
  assert.equal(o.attempt, 0);
  assert.equal(o.levelGame, null);
  assert.deepEqual(o.stats, defaultSave().stats);
  assert.equal(o.seenTutorial, false);
  assert.deepEqual(o.seenTips, defaultSave().seenTips);
  assert.deepEqual(o.settings, { sound: false, symbols: true, colorblind: true });
  assert.deepEqual(o.daily, s.daily);
  assert.deepEqual(o.family, { name: 'Kit', code: 'ABCD' });
  assert.equal(r.level, 49, 'the input save is not changed');
});

/** Make a few bot moves in a game, keeping the save up to date. */
function playSome(save, state, update, n = 3) {
  let s = save;
  let g = state;
  for (let i = 0; i < n && g.status === 'playing'; i++) {
    const action = { type: 'place', ...chooseMove(g) };
    const next = applyAction(g, action).state;
    s = update(s, g, next, action);
    g = next;
  }
  return { save: s, state: g };
}

test('R26 try again mid-level: gives up the game and deals the next attempt, counting a try', () => {
  let s = normalizeSave({ level: 7, seenTutorial: true });
  const b = beginLevel(s, levelFor);
  const mid = playSome(b.save, b.state, updateLevelGame);
  assert.ok(mid.state.moves > 0 && mid.save.levelGame);
  const r = tryAgain(mid.save, { kind: 'level', state: mid.state }, { levelFor, dailyLevel });
  assert.equal(r.save.attempt, 1);
  assert.equal(r.state.attempt, 1);
  assert.equal(r.state.moves, 0);
  assert.equal(r.state.levelN, 7);
  assert.deepEqual(r.save.levelGame, r.state, 'the given-up game is gone');
  assert.equal(r.save.stats.games, mid.save.stats.games + 1);
  assert.equal(r.save.level, 7);
  // Winning now records it as won on try 2, with no first-try best (R22).
  const end = playOut(r.state, () => {});
  let won = r.save;
  if (end.status === 'won') {
    won = updateLevelGame(r.save, r.state, end, { type: 'place' });
    assert.deepEqual(won.levelStats[7].slice(0, 2), [null, 2]);
  }
});

test('R26 try again mid-replay: the first-try board again, counting another replay', () => {
  const s = normalizeSave({ level: 9, levelStats: { 4: [40, 1, 1] } });
  const b = beginReplay(s, 4, levelFor, { fresh: true });
  const mid = playSome(b.save, b.state, updateReplayGame);
  const r = tryAgain(mid.save, { kind: 'replay', state: mid.state }, { levelFor, dailyLevel });
  assert.deepEqual(r.save.levelStats[4], [40, 1, 3]);
  assert.equal(r.state.moves, 0);
  assert.equal(r.state.attempt, 0);
  assert.deepEqual(r.state.tray, b.state.tray, 'same first-try deal');
  assert.deepEqual(r.save.replayGame, r.state);
  assert.equal(r.save.level, 9);
});

test('R26 try again mid-daily: the same board, one more try, and the shared result is untouched', () => {
  const key = '2026-12-16';
  const s = normalizeSave({ level: 3 });
  const b = beginDaily(s, key, dailyLevel);
  const mid = playSome(b.save, b.state, (sv, before, after, action) => updateDailyGame(sv, key, before, after, action));
  const r = tryAgain(mid.save, { kind: 'daily', key, state: mid.state }, { levelFor, dailyLevel });
  assert.equal(r.save.daily[key].tries, 2);
  assert.equal(r.save.daily[key].last, null, 'giving up shares nothing');
  assert.equal(r.save.daily[key].won, false);
  assert.equal(r.state.moves, 0);
  assert.deepEqual(r.state.tray, b.state.tray, 'the daily always deals the same board');
  assert.deepEqual(r.save.dailyGame, { key, state: r.state });
});

test('R26 try again refuses a game that is already over or unknown', () => {
  const s = normalizeSave({ level: 3 });
  const b = beginLevel(s, levelFor);
  assert.deepEqual(tryAgain(b.save, { kind: 'level', state: { ...b.state, status: 'won' } }, { levelFor, dailyLevel }), { error: 'not-playing' });
  assert.deepEqual(tryAgain(b.save, { kind: 'other', state: b.state }, { levelFor, dailyLevel }), { error: 'not-playing' });
});
