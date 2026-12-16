// Family sync, the pure part: names, family codes, the record each player
// keeps in the cloud, and the leaderboard. No network here (see js/cloud.js).
//
// A player's record: { name, level, summary, backup, updated, v, levels }
//   summary: JSON text { levelsWon, tilesCleared, bestCombo, streak, daily }
//            daily = the last DAILY_SHARE days' results, for the side-by-side view
//   backup:  the player's backup code (KCS1...), so a new phone can restore
//   updated: ISO time of the upload (from the phone's clock; display only)
//   levels:  level scores (R22) as text "n:best:tries:replays,..." (best empty
//            if none); '' in records from version 1.2 phones

export const RECORD_VERSION = 2;
export const NAME_MAX = 20;
export const DAILY_SHARE = 7;
/** Size limits, matched by the cloud rules (docs/firestore.rules). */
export const LIMITS = Object.freeze({ summary: 4000, backup: 60000, levels: 20000 });

/** A display name: trimmed, single spaces, letters/digits/space/'/-, at most NAME_MAX. '' if unusable. */
export function cleanName(raw) {
  const s = String(raw || '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || s.length > NAME_MAX) return '';
  if (!/^[\p{L}\p{N}][\p{L}\p{N} '’.-]*$/u.test(s)) return '';
  return s;
}

/** The record's id in the cloud: lower case, dashes for spaces, safe characters only. */
export function playerId(name) {
  return cleanName(name)
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, NAME_MAX);
}

/** A family code: capitals and digits, 3 to 12 long, spaces ignored. '' if unusable. */
export function cleanCode(raw) {
  const s = String(raw || '')
    .replace(/\s+/g, '')
    .toUpperCase();
  return /^[A-Z0-9]{3,12}$/.test(s) ? s : '';
}

/** Days in the past `days` up to today, oldest first (keys are YYYY-MM-DD). */
function recentKeys(daily, todayKey, days) {
  return Object.keys(daily)
    .filter((k) => k <= todayKey)
    .sort()
    .slice(-days);
}

/** Build this phone's record from its save. `backup` is makeBackupCode(save). */
export function playerRecord(save, { name, backup, todayKey, now, streak = 0 }) {
  const daily = {};
  for (const k of recentKeys(save.daily || {}, todayKey, DAILY_SHARE)) {
    const e = save.daily[k];
    const last = e.last || null;
    daily[k] = {
      won: e.won === true,
      tries: e.tries || 0,
      moves: last ? last.moves : 0,
      cleared: last ? last.cleared : 0,
      goal: last ? last.goal : 0,
    };
  }
  const summary = {
    levelsWon: save.stats.levelsWon,
    tilesCleared: save.stats.tilesCleared,
    bestCombo: save.stats.bestCombo,
    streak,
    daily,
  };
  return { name: cleanName(name), level: save.level, summary: JSON.stringify(summary), backup, updated: now, v: RECORD_VERSION, levels: encodeLevelStats(save.levelStats || {}) };
}

const NUM = /^\d+$/;

/** Level scores { n: [best, tries, replays] } as compact text, lowest level first. Drops the lowest levels if over the limit. */
export function encodeLevelStats(stats) {
  const parts = Object.keys(stats)
    .filter((k) => NUM.test(k) && Array.isArray(stats[k]))
    .map(Number)
    .sort((a, b) => a - b)
    .map((n) => {
      const [best, tries, replays] = stats[n];
      return `${n}:${best === null ? '' : best}:${tries}:${replays}`;
    });
  let text = parts.join(',');
  while (text.length > LIMITS.levels) {
    parts.shift();
    text = parts.join(',');
  }
  return text;
}

/** Text from encodeLevelStats back to { n: [best, tries, replays] }; damaged entries are skipped. */
export function decodeLevelStats(text) {
  const out = {};
  if (typeof text !== 'string') return out;
  for (const part of text.split(',')) {
    const f = part.split(':');
    if (f.length !== 4 || !NUM.test(f[0]) || !(f[1] === '' || NUM.test(f[1])) || !NUM.test(f[2]) || !NUM.test(f[3])) continue;
    const n = Number(f[0]);
    const best = f[1] === '' ? null : Number(f[1]);
    if (n < 1 || best === 0) continue;
    out[n] = [best, Number(f[2]), Number(f[3])];
  }
  return out;
}

/** Is this a record we can show and trust? */
export function validRecord(r) {
  return (
    r !== null &&
    typeof r === 'object' &&
    typeof r.name === 'string' &&
    cleanName(r.name) === r.name &&
    Number.isInteger(r.level) &&
    r.level >= 1 &&
    typeof r.summary === 'string' &&
    r.summary.length <= LIMITS.summary &&
    typeof r.backup === 'string' &&
    r.backup.length <= LIMITS.backup &&
    typeof r.updated === 'string' &&
    r.updated.length <= 40 &&
    Number.isInteger(r.v) &&
    (r.levels === undefined || (typeof r.levels === 'string' && r.levels.length <= LIMITS.levels))
  );
}

/** The record as a Firestore document body. */
export function toFirestore(r) {
  return {
    fields: {
      name: { stringValue: r.name },
      level: { integerValue: String(r.level) },
      summary: { stringValue: r.summary },
      backup: { stringValue: r.backup },
      updated: { stringValue: r.updated },
      v: { integerValue: String(r.v) },
      ...(typeof r.levels === 'string' ? { levels: { stringValue: r.levels } } : {}),
    },
  };
}

/** A Firestore document back to a record, or null if it isn't a valid one. */
export function fromFirestore(doc) {
  const f = doc && doc.fields;
  if (!f) return null;
  const str = (k) => (f[k] && typeof f[k].stringValue === 'string' ? f[k].stringValue : null);
  const int = (k) => (f[k] && f[k].integerValue !== undefined && /^-?\d+$/.test(String(f[k].integerValue)) ? Number(f[k].integerValue) : null);
  const r = { name: str('name'), level: int('level'), summary: str('summary'), backup: str('backup'), updated: str('updated'), v: int('v'), levels: str('levels') ?? '' };
  return validRecord(r) ? r : null;
}

function parseSummary(r) {
  try {
    const s = JSON.parse(r.summary);
    return s && typeof s === 'object' ? s : {};
  } catch {
    return {};
  }
}

/**
 * Leaderboard rows, highest level first (ties: more tiles splashed, then name).
 * Each row: { name, id, level, me, today: { won, moves, cleared, goal, tries } | null, streak, updated, bests }.
 */
export function leaderboard(records, { todayKey, myId = '' }) {
  const bests = familyBests(records);
  const rows = records.filter(validRecord).map((r) => {
    const s = parseSummary(r);
    const d = s.daily && typeof s.daily === 'object' ? s.daily[todayKey] : null;
    return {
      name: r.name,
      id: playerId(r.name),
      level: r.level,
      tiles: Number.isInteger(s.tilesCleared) ? s.tilesCleared : 0,
      streak: Number.isInteger(s.streak) ? s.streak : 0,
      today: d && typeof d === 'object' ? { won: d.won === true, moves: d.moves | 0, cleared: d.cleared | 0, goal: d.goal | 0, tries: d.tries | 0 } : null,
      updated: r.updated,
      me: playerId(r.name) === myId,
      bests: bests.get(playerId(r.name)) || 0,
    };
  });
  rows.sort((a, b) => b.level - a.level || b.tiles - a.tiles || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return rows;
}

/** Short text for a row's daily result today. */
export function todayText(t) {
  if (!t) return 'not yet';
  if (t.won) return `✅ ${t.moves} moves`;
  if (t.tries > 0 && t.goal > 0) return `🌊 ${t.cleared}/${t.goal}`;
  return 'playing';
}

/**
 * Everyone's scores on level n (R22), fewest moves first (no best last, then
 * fewer tries, then name). Rows: { name, id, me, best, tries, replays, top };
 * top marks the family best (ties share it).
 */
export function levelScores(records, n, { myId = '' } = {}) {
  const rows = [];
  for (const r of records.filter(validRecord)) {
    const e = decodeLevelStats(r.levels)[n];
    if (!e) continue;
    rows.push({ name: r.name, id: playerId(r.name), me: playerId(r.name) === myId, best: e[0], tries: e[1], replays: e[2], top: false });
  }
  const order = (x) => (x === null ? Infinity : x);
  rows.sort((a, b) => order(a.best) - order(b.best) || a.tries - b.tries || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const min = rows.length ? rows[0].best : null;
  if (min !== null) for (const row of rows) row.top = row.best === min;
  return rows;
}

/** How many levels each player holds the family best on (id -> count). Only levels with 2+ bests count. */
export function familyBests(records) {
  const byLevel = new Map();
  for (const r of records.filter(validRecord)) {
    const id = playerId(r.name);
    for (const [n, e] of Object.entries(decodeLevelStats(r.levels))) {
      if (e[0] === null) continue;
      if (!byLevel.has(n)) byLevel.set(n, []);
      byLevel.get(n).push([id, e[0]]);
    }
  }
  const out = new Map();
  for (const list of byLevel.values()) {
    if (list.length < 2) continue;
    const min = Math.min(...list.map((x) => x[1]));
    for (const [id, best] of list) if (best === min) out.set(id, (out.get(id) || 0) + 1);
  }
  return out;
}
