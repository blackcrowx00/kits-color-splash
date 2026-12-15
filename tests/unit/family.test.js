import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, playerId, cleanCode, playerRecord, validRecord, toFirestore, fromFirestore, leaderboard, todayText, LIMITS, DAILY_SHARE } from '../../web/engine/family.js';
import { defaultSave, normalizeSave, makeBackupCode, readBackupCode } from '../../web/engine/save.js';

test('family: names are trimmed and limited; ids are lower case and safe', () => {
  assert.equal(cleanName('  Kit  '), 'Kit');
  assert.equal(cleanName('Mom   K.'), 'Mom K.');
  assert.equal(cleanName("Kit's Mom"), "Kit's Mom");
  assert.equal(cleanName(''), '');
  assert.equal(cleanName('   '), '');
  assert.equal(cleanName('a'.repeat(21)), '');
  assert.equal(cleanName('<script>'), '');
  assert.equal(cleanName('José'), 'José');
  assert.equal(playerId(' Kit '), 'kit');
  assert.equal(playerId("Kit's Mom"), 'kits-mom');
  assert.equal(playerId('Mom K.'), 'mom-k');
  assert.equal(playerId('KIT'), playerId('kit'), 'same person whatever the capitals');
});

test('family: codes are capitals and digits, 3 to 12 long', () => {
  assert.equal(cleanCode('abcd'), 'ABCD');
  assert.equal(cleanCode(' ab cd '), 'ABCD');
  assert.equal(cleanCode('ab'), '');
  assert.equal(cleanCode('ABCD-1'), '');
  assert.equal(cleanCode('A'.repeat(13)), '');
});

function bigSave() {
  const s = defaultSave();
  s.level = 321;
  s.stats = { levelsWon: 320, games: 900, tilesCleared: 40000, bestCombo: 6 };
  for (let d = 1; d <= 28; d++) {
    for (const m of ['10', '11', '12', '01']) {
      const key = `2026-${m}-${String(d).padStart(2, '0')}`;
      s.daily[key] = { tries: 3, won: true, last: { won: true, moves: 40, cleared: 200, goal: 200, bestCombo: 4, clearLog: [1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4], try: 3 } };
    }
  }
  return normalizeSave(s);
}

test('family: a record carries level, a summary with recent dailies, and a backup that restores', () => {
  const s = bigSave();
  const backup = makeBackupCode(s);
  const r = playerRecord(s, { name: ' Kit ', backup, todayKey: '2026-12-28', now: '2026-12-28T10:00:00.000Z', streak: 5 });
  assert.equal(r.name, 'Kit');
  assert.equal(r.level, 321);
  assert.ok(validRecord(r));
  const sum = JSON.parse(r.summary);
  assert.equal(Object.keys(sum.daily).length, DAILY_SHARE);
  assert.equal(sum.streak, 5);
  assert.ok(r.summary.length <= LIMITS.summary, `summary ${r.summary.length}`);
  assert.ok(r.backup.length <= LIMITS.backup, `backup ${r.backup.length}`);
  assert.equal(readBackupCode(r.backup).save.level, 321);
});

test('family: Firestore documents round-trip; bad documents are refused', () => {
  const s = bigSave();
  const r = playerRecord(s, { name: 'Mom', backup: makeBackupCode(s), todayKey: '2026-12-28', now: '2026-12-28T10:00:00.000Z' });
  assert.deepEqual(fromFirestore(toFirestore(r)), r);
  assert.equal(fromFirestore(null), null);
  assert.equal(fromFirestore({}), null);
  const bad = toFirestore(r);
  bad.fields.level = { integerValue: 'lots' };
  assert.equal(fromFirestore(bad), null);
  const bad2 = toFirestore(r);
  bad2.fields.name = { stringValue: '<b>x</b>' };
  assert.equal(fromFirestore(bad2), null);
});

test('family: leaderboard puts the highest level first and shows today\'s daily', () => {
  const mk = (name, level, tiles, today) => ({
    name,
    level,
    summary: JSON.stringify({ tilesCleared: tiles, streak: 1, daily: today ? { '2026-12-15': today } : {} }),
    backup: 'x',
    updated: '2026-12-15T10:00:00Z',
    v: 1,
  });
  const rows = leaderboard(
    [mk('Kit', 49, 4000, { won: true, tries: 1, moves: 22, cleared: 90, goal: 90 }), mk('Mom', 120, 9000, { won: false, tries: 2, moves: 30, cleared: 70, goal: 90 }), mk('Dad', 49, 5000, null), { name: 'bad' }],
    { todayKey: '2026-12-15', myId: 'kit' },
  );
  assert.deepEqual(rows.map((r) => r.name), ['Mom', 'Dad', 'Kit']);
  assert.equal(rows[2].me, true);
  assert.equal(todayText(rows[0].today), '🌊 70/90');
  assert.equal(todayText(rows[1].today), 'not yet');
  assert.equal(todayText(rows[2].today), '✅ 22 moves');
});
