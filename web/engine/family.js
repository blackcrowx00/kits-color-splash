// Family sync, the pure part: names, family codes, the record each player
// keeps in the cloud, and the leaderboard. No network here (see js/cloud.js).
//
// A player's record: { name, level, summary, backup, updated, v }
//   summary: JSON text { levelsWon, tilesCleared, bestCombo, streak, daily }
//            daily = the last DAILY_SHARE days' results, for the side-by-side view
//   backup:  the player's backup code (KCS1...), so a new phone can restore
//   updated: ISO time of the upload (from the phone's clock; display only)

export const RECORD_VERSION = 1;
export const NAME_MAX = 20;
export const DAILY_SHARE = 7;
/** Size limits, matched by the cloud rules (docs/firestore.rules). */
export const LIMITS = Object.freeze({ summary: 4000, backup: 60000 });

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
  return { name: cleanName(name), level: save.level, summary: JSON.stringify(summary), backup, updated: now, v: RECORD_VERSION };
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
    Number.isInteger(r.v)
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
    },
  };
}

/** A Firestore document back to a record, or null if it isn't a valid one. */
export function fromFirestore(doc) {
  const f = doc && doc.fields;
  if (!f) return null;
  const str = (k) => (f[k] && typeof f[k].stringValue === 'string' ? f[k].stringValue : null);
  const int = (k) => (f[k] && f[k].integerValue !== undefined && /^-?\d+$/.test(String(f[k].integerValue)) ? Number(f[k].integerValue) : null);
  const r = { name: str('name'), level: int('level'), summary: str('summary'), backup: str('backup'), updated: str('updated'), v: int('v') };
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
 * Each row: { name, id, level, me, today: { won, moves, cleared, goal, tries } | null, streak, updated }.
 */
export function leaderboard(records, { todayKey, myId = '' }) {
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
