// Progress bookkeeping: starting, resuming and finishing levels and dailies.
// Pure: each function takes a save and returns a new save (and a game state).

import { newGame } from './engine.js';
import { defaultSave } from './save.js';

const copy = (save) => JSON.parse(JSON.stringify(save));

/** Resume the saved level game, or start the current level's next attempt. */
export function beginLevel(save, levelFor) {
  const s = copy(save);
  if (s.levelGame && s.levelGame.levelN === s.level) return { save: s, state: s.levelGame, resumed: true };
  const level = levelFor(s.level);
  const state = newGame(level, { attempt: s.attempt, mode: 'level', label: level.name });
  s.levelGame = state;
  s.stats.games += 1;
  return { save: s, state, resumed: false };
}

/** Throw away the current attempt and start the next one. */
export function retryLevel(save, levelFor) {
  const s = copy(save);
  s.attempt += 1;
  s.levelGame = null;
  return beginLevel(s, levelFor);
}

/** Store a level game after a move or undo. A win unlocks the next level. */
export function updateLevelGame(save, before, after, action) {
  const s = copy(save);
  addMoveStats(s, before, after, action);
  if (after.status === 'won') {
    // R22: tries to the first win; a best only on the shared first-try deal.
    const e = statEntry(s, after.levelN);
    if (e[1] === 0) e[1] = (after.attempt || 0) + 1;
    if (!after.attempt) recordBest(e, after.moves);
    s.level += 1;
    s.attempt = 0;
    s.levelGame = null;
    s.stats.levelsWon += 1;
  } else {
    s.levelGame = after;
  }
  return s;
}

/** Level n's scores (R22) as { best, tries, replays }, or null if it has none. */
export function levelStat(save, n) {
  const e = save.levelStats && save.levelStats[n];
  return e ? { best: e[0], tries: e[1], replays: e[2] } : null;
}

function statEntry(s, n) {
  if (!s.levelStats) s.levelStats = {};
  if (!s.levelStats[n]) s.levelStats[n] = [null, 0, 0];
  return s.levelStats[n];
}

function recordBest(e, moves) {
  e[0] = e[0] === null ? moves : Math.min(e[0], moves);
}

/**
 * Replay level n (R23): resume the replay in progress, or start a new try on
 * the level's first-try deal. Only levels below the current level.
 * Returns { save, state, resumed } or { error: 'not-unlocked' }.
 */
export function beginReplay(save, n, levelFor, { fresh = false } = {}) {
  if (!Number.isInteger(n) || n < 1 || n >= save.level) return { error: 'not-unlocked' };
  const s = copy(save);
  const rg = s.replayGame;
  if (!fresh && rg && rg.levelN === n && rg.status !== 'won') return { save: s, state: rg, resumed: true };
  const level = levelFor(n);
  const state = newGame(level, { attempt: 0, mode: 'replay', label: level.name });
  statEntry(s, n)[2] += 1;
  s.replayGame = state;
  s.stats.games += 1;
  return { save: s, state, resumed: false };
}

/** Store a replay after a move or undo. A win may improve the level's best (R22). */
export function updateReplayGame(save, before, after, action) {
  const s = copy(save);
  addMoveStats(s, before, after, action);
  if (after.status === 'won') {
    recordBest(statEntry(s, after.levelN), after.moves);
    s.replayGame = null;
  } else {
    s.replayGame = after;
  }
  return s;
}

function addMoveStats(s, before, after, action) {
  if (action && action.type === 'place') {
    s.stats.tilesCleared += Math.max(0, after.cleared - before.cleared);
    s.stats.bestCombo = Math.max(s.stats.bestCombo, after.bestCombo);
  }
}

function dailyEntry(s, key) {
  if (!s.daily[key]) s.daily[key] = { tries: 0, won: false, last: null };
  return s.daily[key];
}

/** Resume today's daily, or start a new try of it. */
export function beginDaily(save, key, dailyLevel, { fresh = false } = {}) {
  const s = copy(save);
  if (!fresh && s.dailyGame && s.dailyGame.key === key) return { save: s, state: s.dailyGame.state, resumed: true };
  const level = dailyLevel(key);
  const state = newGame(level, { mode: 'daily', label: level.daily.label });
  const entry = dailyEntry(s, key);
  entry.tries += 1;
  s.dailyGame = { key, state };
  s.stats.games += 1;
  return { save: s, state, resumed: false };
}

/** Store a daily game after a move or undo; record the result when it ends. */
export function updateDailyGame(save, key, before, after, action) {
  const s = copy(save);
  addMoveStats(s, before, after, action);
  s.dailyGame = { key, state: after };
  if (after.status === 'won' || after.status === 'lost') {
    const entry = dailyEntry(s, key);
    if (after.status === 'won') entry.won = true;
    entry.last = {
      won: after.status === 'won',
      moves: after.moves,
      cleared: after.cleared,
      goal: after.goal,
      bestCombo: after.bestCombo,
      clearLog: after.clearLog.slice(0, 12),
      try: Math.max(1, entry.tries),
    };
  }
  return s;
}

/**
 * R26: give up the game in progress (or just lost) and start the next try:
 * a level's next attempt, the replay's first-try board again, or the daily's
 * board again. Counts as a try like a full board does.
 * game: { kind: 'level' | 'replay' | 'daily', key?, state }.
 */
export function tryAgain(save, game, { levelFor, dailyLevel }) {
  const status = game && game.state && game.state.status;
  if (status !== 'playing' && status !== 'lost') return { error: 'not-playing' };
  if (game.kind === 'level') return retryLevel(save, levelFor);
  if (game.kind === 'replay') return beginReplay(save, game.state.levelN, levelFor, { fresh: true });
  if (game.kind === 'daily') return beginDaily(save, game.key, dailyLevel, { fresh: true });
  return { error: 'not-playing' };
}

/**
 * Start the levels over from level 1 (a fresh play-through). Stats, level
 * scores and intros reset; settings, daily results and family membership stay.
 */
export function startOver(save) {
  const s = copy(save);
  const fresh = defaultSave();
  s.level = 1;
  s.attempt = 0;
  s.levelGame = null;
  s.stats = fresh.stats;
  s.seenTutorial = false;
  s.seenTips = fresh.seenTips;
  s.levelStats = {};
  s.replayGame = null;
  return s;
}
