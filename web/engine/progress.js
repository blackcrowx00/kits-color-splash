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
    s.level += 1;
    s.attempt = 0;
    s.levelGame = null;
    s.stats.levelsWon += 1;
  } else {
    s.levelGame = after;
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
 * Start the levels over from level 1 (a fresh play-through). Stats and intros
 * reset; settings, daily results and family membership stay.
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
  return s;
}
