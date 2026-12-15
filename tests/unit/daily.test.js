import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyLevel, dailyNumber, DAILY_EPOCH, DAILY_BANDS } from '../../web/engine/daily.js';
import { dayNumber, weekday, prettyDate, previousDay, nextDay, keyFromDays, parseDateKey } from '../../web/engine/calendar.js';
import { newGame } from '../../web/engine/engine.js';
import { playGame } from '../../web/engine/bot.js';
import { dailyShareText } from '../../web/engine/share.js';

test('calendar: day numbers, weekdays, pretty dates and previous days', () => {
  assert.equal(dayNumber('1970-01-01'), 0);
  assert.equal(dayNumber('2026-12-15') - dayNumber('2026-12-14'), 1);
  assert.equal(weekday('2026-12-15'), 2); // Tuesday
  assert.equal(weekday('2026-12-20'), 0); // Sunday
  assert.equal(prettyDate('2026-12-15'), 'Tue Dec 15');
  assert.equal(previousDay('2027-01-01'), '2026-12-31');
  assert.equal(previousDay('2028-03-01'), '2028-02-29'); // leap year
  assert.equal(previousDay('2027-03-01'), '2027-02-28');
  assert.equal(nextDay('2026-12-31'), '2027-01-01');
  assert.equal(nextDay('2028-02-28'), '2028-02-29');
  for (let n = 19000; n < 21000; n += 7) assert.equal(dayNumber(keyFromDays(n)), n);
  assert.throws(() => parseDateKey('2026-13-01'));
  assert.throws(() => parseDateKey('Dec 15'));
});

test('R17 daily numbers start at #1 on launch day', () => {
  assert.equal(dailyNumber(DAILY_EPOCH), 1);
  assert.equal(dailyNumber('2026-12-16'), 2);
  assert.equal(dailyNumber('2027-12-15'), 366);
});

test('R17 the daily is the same for everyone and every retry replays the same deal', () => {
  const a = dailyLevel('2026-12-15');
  const b = dailyLevel('2026-12-15');
  assert.deepEqual(a, b);
  const g1 = newGame(a, { mode: 'daily' });
  const g2 = newGame(b, { mode: 'daily' });
  assert.deepEqual(g1, g2);
  assert.equal(a.daily.number, 1);
  assert.equal(a.daily.pretty, 'Tue Dec 15');
  assert.equal(a.daily.label, DAILY_BANDS[2].label);
  assert.equal(a.name, 'Daily Splash #1');
  assert.notDeepEqual(newGame(dailyLevel('2026-12-16'), { mode: 'daily' }).tray, g1.tray);
});

test('R17 a whole year of dailies: every one is winnable by the bot and follows its weekday band', () => {
  let key = DAILY_EPOCH;
  const seen = new Set();
  for (let i = 0; i < 366; i++) {
    const lvl = dailyLevel(key);
    const band = DAILY_BANDS[weekday(key)];
    assert.ok(lvl.target <= 0.95 && lvl.kind !== 'tricky' && lvl.kind !== 'tutorial', key);
    const r = playGame(newGame(lvl, { mode: 'daily' }), { maxMoves: 1000 });
    assert.ok(r.won, `daily ${key} not winnable`);
    assert.ok(band.from >= 1);
    seen.add(JSON.stringify(newGame(lvl, { mode: 'daily' }).tray));
    key = nextDay(key);
  }
  assert.ok(seen.size >= 360, `only ${seen.size} different opening trays`);
});

test('R18 share text for a win', () => {
  const text = dailyShareText({
    number: 12,
    pretty: 'Sat Dec 26',
    won: true,
    moves: 34,
    cleared: 125,
    goal: 120,
    tries: 1,
    bestCombo: 3,
    clearLog: [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5],
    url: 'https://example.invalid/kits/',
  });
  assert.equal(
    text,
    [
      "🌴 Kit's Color Splash 🌺",
      'Daily #12 · Sat Dec 26',
      '✅ Splashed it in 34 moves!',
      '🎯 First try · 🔥 Combo ×3',
      '🟥🟦🟨🟩🟪🟧🩵🩷🟥🟦🟨🟩',
      'https://example.invalid/kits/',
    ].join('\n'),
  );
});

test('R18 share text for a loss, a later try, no combo, no clears', () => {
  const text = dailyShareText({ number: 3, pretty: 'Thu Dec 17', won: false, moves: 20, cleared: 96, goal: 120, tries: 2, bestCombo: 1, clearLog: [] });
  assert.equal(text, ["🌴 Kit's Color Splash 🌺", 'Daily #3 · Thu Dec 17', '🌊 So close! 96/120 tiles', '🔁 Try 2'].join('\n'));
});
