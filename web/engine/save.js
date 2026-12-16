// Save data: what it looks like, how to repair it, and the backup code.
// Pure: the browser part (localStorage) lives in web/js/storage.js.

import { hashString } from './rng.js';
import { checkInvariants, STATE_VERSION } from './engine.js';
import { previousDay } from './calendar.js';
import { cleanName, cleanCode } from './family.js';

export const SAVE_VERSION = 1;
export const BACKUP_PREFIX = 'KCS1';
/** Daily results older than this many entries are dropped (oldest first). */
export const DAILY_KEEP = 120;

export function defaultSave() {
  return {
    v: SAVE_VERSION,
    level: 1,
    attempt: 0,
    levelGame: null,
    dailyGame: null,
    stats: { levelsWon: 0, games: 0, tilesCleared: 0, bestCombo: 0 },
    settings: { sound: true, symbols: false, colorblind: false },
    daily: {},
    seenTutorial: false,
    /** Obstacle intros already shown (R20 frozen, R21 locks). */
    seenTips: { frozen: false, locks: false },
    /** This phone's family membership { name, code }, or null. Not in backup codes. */
    family: null,
    /** Level scores (R22): { [level]: [best moves or null, tries to first win, replays] }. */
    levelStats: {},
    /** A replay in progress (R23), or null. Not in backup codes. */
    replayGame: null,
  };
}

const isInt = (x) => Number.isInteger(x);
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function validGameState(s) {
  if (!isObj(s) || s.v !== STATE_VERSION) return false;
  if (!Array.isArray(s.board) || !Array.isArray(s.tray) || !Array.isArray(s.cells) || !Array.isArray(s.nbrs)) return false;
  if (s.board.length !== s.cells.length || s.nbrs.length !== s.cells.length) return false;
  if (!isObj(s.rules) || !isObj(s.gen) || !Array.isArray(s.history)) return false;
  try {
    return checkInvariants(s).length === 0;
  } catch {
    return false;
  }
}

function cleanResult(b) {
  if (!isObj(b) || !isInt(b.moves) || !isInt(b.cleared) || !isInt(b.goal)) return null;
  return {
    won: b.won === true,
    moves: b.moves,
    cleared: b.cleared,
    goal: b.goal,
    bestCombo: isInt(b.bestCombo) ? b.bestCombo : 0,
    clearLog: Array.isArray(b.clearLog) ? b.clearLog.filter(isInt).slice(0, 12) : [],
    try: isInt(b.try) && b.try >= 1 ? b.try : 1,
  };
}

function cleanDailyEntry(e) {
  if (!isObj(e)) return null;
  return {
    tries: isInt(e.tries) && e.tries >= 0 ? e.tries : 0,
    won: e.won === true,
    last: cleanResult(e.last),
  };
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const LEVEL_KEY = /^[1-9]\d*$/;

/** A level score [best, tries, replays], or null if it isn't a valid one. */
export function cleanLevelStat(e) {
  if (!Array.isArray(e) || e.length !== 3) return null;
  const [best, tries, replays] = e;
  if (!(best === null || (isInt(best) && best >= 1))) return null;
  if (!isInt(tries) || tries < 0 || !isInt(replays) || replays < 0) return null;
  return [best, tries, replays];
}

/** Take anything (old save, damaged save, null) and return a valid save. */
export function normalizeSave(raw) {
  const out = defaultSave();
  if (!isObj(raw)) return out;
  if (isInt(raw.level) && raw.level >= 1) out.level = raw.level;
  if (isInt(raw.attempt) && raw.attempt >= 0) out.attempt = raw.attempt;
  if (isObj(raw.stats)) {
    for (const k of Object.keys(out.stats)) if (isInt(raw.stats[k]) && raw.stats[k] >= 0) out.stats[k] = raw.stats[k];
  }
  if (isObj(raw.settings)) {
    for (const k of Object.keys(out.settings)) if (typeof raw.settings[k] === 'boolean') out.settings[k] = raw.settings[k];
  }
  if (isObj(raw.daily)) {
    const keys = Object.keys(raw.daily)
      .filter((k) => DATE_KEY.test(k))
      .sort()
      .slice(-DAILY_KEEP);
    for (const k of keys) {
      const e = cleanDailyEntry(raw.daily[k]);
      if (e) out.daily[k] = e;
    }
  }
  out.seenTutorial = raw.seenTutorial === true;
  if (isObj(raw.family) && cleanName(raw.family.name) && cleanCode(raw.family.code)) {
    out.family = { name: cleanName(raw.family.name), code: cleanCode(raw.family.code) };
  }
  if (isObj(raw.seenTips)) {
    for (const k of Object.keys(out.seenTips)) out.seenTips[k] = raw.seenTips[k] === true;
  }
  if (isObj(raw.levelStats)) {
    for (const k of Object.keys(raw.levelStats)) {
      const e = LEVEL_KEY.test(k) ? cleanLevelStat(raw.levelStats[k]) : null;
      if (e) out.levelStats[k] = e;
    }
  }
  const rg = raw.replayGame;
  if (validGameState(rg) && rg.mode === 'replay' && rg.attempt === 0 && rg.levelN < out.level) out.replayGame = rg;
  const lg = raw.levelGame;
  if (validGameState(lg) && lg.mode === 'level' && lg.levelN === out.level) out.levelGame = lg;
  const dg = raw.dailyGame;
  if (isObj(dg) && typeof dg.key === 'string' && DATE_KEY.test(dg.key) && validGameState(dg.state) && dg.state.mode === 'daily') {
    out.dailyGame = { key: dg.key, state: dg.state };
  }
  return out;
}

/** Days in a row with a won daily, ending today (or yesterday if today is not done yet). */
export function dailyStreak(save, todayKey) {
  let key = save.daily[todayKey]?.won ? todayKey : previousDay(todayKey);
  let n = 0;
  while (save.daily[key]?.won) {
    n++;
    key = previousDay(key);
  }
  return n;
}

// ---------- backup code ----------

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** A copy-and-paste code holding progress, stats, level scores, settings and daily results (not games in progress). */
export function makeBackupCode(save) {
  const s = normalizeSave(save);
  const payload = { ...s, levelGame: null, dailyGame: null, replayGame: null, family: null };
  const json = JSON.stringify(payload);
  const body = toBase64Url(json);
  const check = hashString(json).toString(36);
  return `${BACKUP_PREFIX}.${body}.${check}`;
}

/** Read a backup code. Returns { save } or { error }. Spaces and line breaks are ignored. */
export function readBackupCode(code) {
  const clean = String(code || '').replace(/\s+/g, '');
  const parts = clean.split('.');
  if (parts.length !== 3 || parts[0] !== BACKUP_PREFIX) return { error: 'not-a-backup-code' };
  let json;
  try {
    json = fromBase64Url(parts[1]);
  } catch {
    return { error: 'damaged' };
  }
  if (hashString(json).toString(36) !== parts[2]) return { error: 'damaged' };
  let raw;
  try {
    raw = JSON.parse(json);
  } catch {
    return { error: 'damaged' };
  }
  return { save: normalizeSave(raw) };
}
