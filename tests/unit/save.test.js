import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, normalizeSave, makeBackupCode, readBackupCode, dailyStreak, DAILY_KEEP } from '../../web/engine/save.js';
import { newGame, applyAction } from '../../web/engine/engine.js';
import { levelFor } from '../../web/engine/catalog.js';

test('R19 a fresh save starts at level 1 with sound on and no game in progress', () => {
  const s = defaultSave();
  assert.equal(s.level, 1);
  assert.equal(s.levelGame, null);
  assert.equal(s.dailyGame, null);
  assert.equal(s.settings.sound, true);
  assert.equal(s.settings.symbols, false);
  assert.deepEqual(normalizeSave(null), s);
  assert.deepEqual(normalizeSave('garbage'), s);
  assert.deepEqual(normalizeSave([1, 2]), s);
});

test('R19 normalizeSave keeps good fields and repairs bad ones', () => {
  const s = normalizeSave({
    level: 42,
    attempt: 3,
    stats: { levelsWon: 41, games: 60, tilesCleared: 4000, bestCombo: -2 },
    settings: { sound: false, symbols: 'yes' },
    daily: { '2026-12-15': { tries: 2, won: true, last: { won: true, moves: 30, cleared: 120, goal: 120, bestCombo: 2, clearLog: [1, 2, 'x'], try: 2 } }, nonsense: {} },
    seenTutorial: true,
    extra: 'ignored',
  });
  assert.equal(s.level, 42);
  assert.equal(s.attempt, 3);
  assert.equal(s.stats.levelsWon, 41);
  assert.equal(s.stats.bestCombo, 0);
  assert.equal(s.settings.sound, false);
  assert.equal(s.settings.symbols, false);
  assert.deepEqual(Object.keys(s.daily), ['2026-12-15']);
  assert.deepEqual(s.daily['2026-12-15'].last.clearLog, [1, 2]);
  assert.equal(s.daily['2026-12-15'].last.try, 2);
  assert.equal(normalizeSave({ daily: { '2026-12-15': { tries: 1, last: { moves: 'x' } } } }).daily['2026-12-15'].last, null);
  assert.equal(s.seenTutorial, true);
  assert.equal(s.extra, undefined);
  assert.equal(normalizeSave({ level: 0 }).level, 1);
  assert.equal(normalizeSave({ level: 2.5 }).level, 1);
});

test('R19 games in progress are kept only if healthy and in the right slot', () => {
  const lvl = levelFor(7);
  let g = newGame(lvl);
  g = applyAction(g, { type: 'place', tray: 0, cell: 2 }).state;
  const ok = normalizeSave({ level: 7, levelGame: g });
  assert.deepEqual(ok.levelGame, g);
  // Wrong level -> dropped.
  assert.equal(normalizeSave({ level: 8, levelGame: g }).levelGame, null);
  // Broken state -> dropped.
  const broken = JSON.parse(JSON.stringify(g));
  broken.dealt += 3;
  assert.equal(normalizeSave({ level: 7, levelGame: broken }).levelGame, null);
  assert.equal(normalizeSave({ level: 7, levelGame: { v: 1 } }).levelGame, null);
  // A daily game can't sit in the level slot and vice versa.
  const d = newGame(lvl, { mode: 'daily' });
  assert.equal(normalizeSave({ level: 7, levelGame: d }).levelGame, null);
  assert.equal(normalizeSave({ dailyGame: { key: '2026-12-15', state: g } }).dailyGame, null);
  // Daily in progress needs a proper date key.
  assert.equal(normalizeSave({ dailyGame: { key: '2026-12-15', state: d } }).dailyGame.key, '2026-12-15');
  assert.equal(normalizeSave({ dailyGame: { key: 'today', state: d } }).dailyGame, null);
  assert.equal(normalizeSave({ dailyGame: { state: d } }).dailyGame, null);
  // Both slots at once.
  const both = normalizeSave({ level: 7, levelGame: g, dailyGame: { key: '2026-12-15', state: d } });
  assert.ok(both.levelGame && both.dailyGame);
});

test('R19 old daily results beyond the keep limit are dropped, oldest first', () => {
  const daily = {};
  for (let i = 0; i < DAILY_KEEP + 10; i++) {
    const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
    daily[d] = { tries: 1, won: true };
  }
  const s = normalizeSave({ daily });
  const keys = Object.keys(s.daily).sort();
  assert.equal(keys.length, DAILY_KEEP);
  assert.equal(keys[0], new Date(Date.UTC(2027, 0, 11)).toISOString().slice(0, 10));
});

test('R19 backup code round-trips progress, stats, settings and dailies', () => {
  const s = normalizeSave({
    level: 120,
    attempt: 2,
    stats: { levelsWon: 119, games: 200, tilesCleared: 20000, bestCombo: 5 },
    settings: { sound: false, symbols: true },
    daily: { '2026-12-15': { tries: 1, won: true, last: { won: true, moves: 22, cleared: 100, goal: 100, bestCombo: 2, clearLog: [0, 3], try: 1 } } },
    seenTutorial: true,
  });
  const code = makeBackupCode(s);
  assert.match(code, /^KCS1\.[A-Za-z0-9_-]+\.[a-z0-9]+$/);
  const back = readBackupCode(code);
  assert.deepEqual(back.save, s);
  // Line breaks and spaces from copy/paste are fine.
  const messy = ` ${code.slice(0, 20)}\n${code.slice(20, 50)} \n${code.slice(50)} `;
  assert.deepEqual(readBackupCode(messy).save, s);
});

test('R19 backup code leaves out games in progress', () => {
  const g = newGame(levelFor(3));
  const d = newGame(levelFor(3), { mode: 'daily' });
  const s = normalizeSave({ level: 3, levelGame: g, dailyGame: { key: '2026-12-15', state: d } });
  assert.ok(s.levelGame && s.dailyGame);
  const back = readBackupCode(makeBackupCode(s)).save;
  assert.equal(back.levelGame, null);
  assert.equal(back.dailyGame, null);
  assert.equal(back.level, 3);
});

test('R19 a damaged or wrong backup code is rejected', () => {
  const code = makeBackupCode(normalizeSave({ level: 9 }));
  const [p, body, check] = code.split('.');
  const flipped = body.slice(0, 10) + (body[10] === 'A' ? 'B' : 'A') + body.slice(11);
  assert.equal(readBackupCode(`${p}.${flipped}.${check}`).error, 'damaged');
  assert.equal(readBackupCode(`${p}.${body}.zzz`).error, 'damaged');
  assert.equal(readBackupCode(code.slice(0, -5)).error, 'damaged');
  assert.equal(readBackupCode('hello').error, 'not-a-backup-code');
  assert.equal(readBackupCode('').error, 'not-a-backup-code');
  assert.equal(readBackupCode(null).error, 'not-a-backup-code');
  assert.equal(readBackupCode('KCS1.!!!.abc').error, 'damaged');
});

test('R19 daily streak counts days in a row with a win', () => {
  const s = defaultSave();
  s.daily = {
    '2026-12-13': { won: true },
    '2026-12-14': { won: true },
    '2026-12-15': { won: true },
    '2026-12-11': { won: true },
  };
  assert.equal(dailyStreak(s, '2026-12-15'), 3);
  // Today not done yet: streak through yesterday still counts.
  assert.equal(dailyStreak(s, '2026-12-16'), 3);
  // Missed a day: streak broken.
  assert.equal(dailyStreak(s, '2026-12-17'), 0);
  s.daily['2026-12-16'] = { won: false, tries: 2 };
  assert.equal(dailyStreak(s, '2026-12-16'), 3);
});

test('R19 family membership is kept in the save but left out of backup codes', () => {
  const s = normalizeSave({ level: 7, family: { name: ' Kit ', code: 'abcd' } });
  assert.deepEqual(s.family, { name: 'Kit', code: 'ABCD' });
  assert.equal(normalizeSave({ family: { name: '', code: 'ABCD' } }).family, null);
  assert.equal(normalizeSave({ family: { name: 'Kit', code: 'x' } }).family, null);
  const back = readBackupCode(makeBackupCode(s)).save;
  assert.equal(back.level, 7);
  assert.equal(back.family, null);
});
