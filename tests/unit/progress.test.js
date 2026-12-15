import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, normalizeSave } from '../../web/engine/save.js';
import { beginLevel, retryLevel, updateLevelGame, beginDaily, updateDailyGame } from '../../web/engine/progress.js';
import { levelFor } from '../../web/engine/catalog.js';
import { dailyLevel } from '../../web/engine/daily.js';
import { applyAction } from '../../web/engine/engine.js';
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
  // Play randomly-but-legally into the ground: always the first slot, first empty cell.
  while (state.status === 'playing') {
    const action = { type: 'place', tray: state.tray.findIndex(Boolean), cell: state.board.findIndex((x) => !x.length) };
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
