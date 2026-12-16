import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, waitIdle, FakeCloud, SEEN_TIPS } from './harness.js';
import { newGame } from '../../web/engine/engine.js';
import { levelFor } from '../../web/engine/catalog.js';
import { encodeLevelStats, toFirestore } from '../../web/engine/family.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

const state = (page) => page.evaluate(() => window.__kcs.state);
const save = (page) => page.evaluate(() => window.__kcs.save);
const firstTry = (n) => newGame(levelFor(n), { attempt: 0 });
const zoomDone = (page) => page.waitForFunction(() => document.getElementById('modal').getAnimations().length === 0);

/** Let the bot play the game on screen until it ends. */
async function botPlay(page) {
  for (let i = 0; i < 400; i++) {
    const s = await state(page);
    if (s.status !== 'playing') return s;
    const m = await page.evaluate(async () => (await import('./engine/bot.js')).chooseMove(window.__kcs.state));
    await page.evaluate(([a, b]) => window.__kcs.place(a, b), [m.tray, m.cell]);
    await waitIdle(page);
  }
  return state(page);
}

/** Fill the board as fast as possible: first tray stack on the first open cell. */
async function fillUp(page) {
  for (let i = 0; i < 300; i++) {
    const s = await state(page);
    if (s.status !== 'playing') return s;
    await page.evaluate(async () => {
      const st = window.__kcs.state;
      await window.__kcs.place(st.tray.findIndex(Boolean), st.board.findIndex((x, i) => !x.length && !(st.locks?.[i] > 0)));
    });
  }
  return state(page);
}

test('R23 R22 Levels: a won level replays on its first-try board and the level in progress is untouched', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 6, seenTutorial: true, seenTips: SEEN_TIPS, levelStats: { 3: [99, 2, 0] } });
  // A level game in progress, with one move made.
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-cell]');
  const m = await page.evaluate(async () => (await import('./engine/bot.js')).chooseMove(window.__kcs.state));
  await page.evaluate(([a, b]) => window.__kcs.place(a, b), [m.tray, m.cell]);
  await waitIdle(page);
  const levelGame = (await save(page)).levelGame;
  await page.click('#home-btn');

  await page.click('#levels-btn');
  assert.equal(await page.locator('#level-grid .lvl-btn').count(), 5, 'levels 1-5 are won');
  assert.equal(await page.textContent('#level-grid [data-level="3"] .lvl-best'), '99');
  assert.equal(await page.textContent('#level-grid [data-level="4"] .lvl-best'), '–');
  await page.click('#level-grid [data-level="3"]');
  assert.equal(await page.textContent('#my-score'), 'Your best: 99 moves');
  assert.equal(await page.textContent('#my-detail'), 'Won on try 2');
  await page.click('#replay-btn');
  assert.equal(await page.textContent('#level-title'), 'Level 3');
  assert.equal(await page.textContent('#level-sub'), `Replay · ${levelFor(3).name}`);
  const s0 = await state(page);
  assert.equal(s0.mode, 'replay');
  assert.deepEqual(s0.tray, firstTry(3).tray, 'the same first-try deal everyone gets');
  assert.deepEqual(s0.board, firstTry(3).board);

  const end = await botPlay(page);
  assert.equal(end.status, 'won');
  await page.waitForSelector('#replay-again-btn');
  assert.match(await page.textContent('#modal'), /Replay complete!/);
  assert.match(await page.textContent('#score-note'), /New best! \(was 99 moves\)/);
  const sv = await save(page);
  assert.deepEqual(sv.levelStats[3], [end.moves, 2, 1]);
  assert.equal(sv.level, 6);
  assert.deepEqual(sv.levelGame, levelGame);
  assert.equal(sv.replayGame, null);

  // Replay again: same board, one more replay counted.
  await page.click('#replay-again-btn');
  assert.deepEqual((await state(page)).tray, firstTry(3).tray);
  assert.equal((await save(page)).levelStats[3][2], 2);
  await page.click('#home-btn');
  assert.equal(await page.textContent('#play-title'), 'Play Level 6');
  await page.click('#play-btn');
  assert.deepEqual(await state(page), levelGame, 'the level in progress resumes as it was');
  assert.deepEqual(problems, []);
  await context.close();
});

test('R23 a lost replay offers undo; Try again deals the same board and counts another replay', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 41, seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#levels-btn');
  await page.click('#level-grid [data-level="40"]');
  await page.click('#replay-btn');
  const lost = await fillUp(page);
  assert.equal(lost.status, 'lost');
  await page.waitForSelector('#retry-btn');
  assert.equal(await page.locator('#modal-undo-btn').count(), 1);
  // Leaving and coming back resumes the lost replay, still offering undo.
  await page.reload();
  await page.waitForSelector('#play-btn');
  await page.click('#levels-btn');
  await page.click('#level-grid [data-level="40"]');
  assert.equal(await page.textContent('#replay-btn'), 'Resume replay');
  await page.click('#replay-btn');
  await page.waitForSelector('#retry-btn');
  await page.click('#retry-btn');
  const s = await state(page);
  assert.equal(s.moves, 0);
  assert.deepEqual(s.tray, firstTry(40).tray);
  assert.deepEqual((await save(page)).levelStats[40], [null, 0, 2]);
  assert.equal((await save(page)).level, 41);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R22 a first-try win shows its score; a win on a later try says to replay for one', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 2, seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#play-btn');
  const end = await botPlay(page);
  assert.equal(end.status, 'won');
  await page.waitForSelector('#next-btn');
  assert.equal(await page.textContent('#score-note'), `⭐ Your score: ${end.moves} moves on the first-try board.`);
  assert.deepEqual((await save(page)).levelStats[2], [end.moves, 1, 0]);

  await setSave(page, { level: 3, attempt: 1, levelGame: null });
  await page.click('#play-btn');
  const end2 = await botPlay(page);
  assert.equal(end2.status, 'won');
  await page.waitForSelector('#next-btn');
  assert.match(await page.textContent('#score-note'), /Won on try 2! Replay it from Levels/);
  assert.deepEqual((await save(page)).levelStats[3], [null, 2, 0]);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R22 family: Levels and the replay screen compare scores; the leaderboard counts family bests', async () => {
  const cloud = new FakeCloud('TESTFAM');
  const mom = { name: 'Mom', level: 30, summary: '{}', backup: 'KCS1.x.y', updated: new Date().toISOString(), v: 2, levels: encodeLevelStats({ 1: [40, 1, 0], 2: [30, 1, 0], 3: [5, 2, 1] }) };
  cloud.docs.set('TESTFAM/mom', toFirestore(mom).fields);
  const { page, context, problems } = await openPage(env, { cloud });
  await setSave(page, { level: 4, seenTutorial: true, seenTips: SEEN_TIPS, levelStats: { 2: [20, 1, 0], 3: [9, 1, 0] } });
  await page.click('#family-btn');
  await page.fill('#family-name', 'Kit');
  await page.fill('#family-code', 'TESTFAM');
  await page.click('#family-join');
  await page.waitForFunction(() => document.getElementById('family-refresh')?.disabled === false);
  // Kit holds level 2, Mom holds level 3: one family best each.
  const daily = await page.$$eval('#family-list .fam-daily', (els) => els.map((e) => e.textContent));
  assert.ok(daily.every((t) => t.includes('🏆1')), daily.join(' | '));
  // This phone's scores reached the cloud.
  assert.equal(cloud.docs.get('TESTFAM/kit').levels.stringValue, '2:20:1:0,3:9:1:0');
  await page.click('#modal .modal-btn.coral');

  await page.click('#levels-btn');
  assert.equal(await page.locator('#level-grid [data-level="2"].top').count(), 1);
  assert.equal(await page.locator('#level-grid [data-level="3"].top').count(), 0);
  assert.equal(await page.textContent('#level-grid [data-level="2"] .lvl-best'), '🏆20');
  await page.click('#level-grid [data-level="3"]');
  const rows = await page.$$eval('#score-list .score-row', (els) => els.map((e) => e.textContent));
  assert.deepEqual(rows, ['🏆 Mom5 moveswon on try 2 · replayed 1×', 'Kit (you)9 moveswon on try 1']);

  // Replay level 1 (Mom scored 40 there): the replay screen shows both.
  await page.click('#levels-back-btn');
  await page.click('#level-grid [data-level="1"]');
  await page.click('#replay-btn');
  const end = await botPlay(page);
  assert.equal(end.status, 'won');
  await page.waitForSelector('#replay-again-btn');
  await page.waitForFunction(() => document.querySelectorAll('#score-list .score-row').length === 2);
  const names = await page.$$eval('#score-list .sc-name', (els) => els.map((e) => e.textContent));
  assert.ok(names.includes('Kit (you)') || names.includes('🏆 Kit (you)'), names.join());
  assert.ok(names.some((n) => n.includes('Mom')));
  for (let i = 0; i < 50 && !(cloud.docs.get('TESTFAM/kit')?.levels.stringValue || '').startsWith('1:'); i++) await page.waitForTimeout(50);
  assert.ok(cloud.docs.get('TESTFAM/kit').levels.stringValue.startsWith(`1:${end.moves}:0:1,`), 'the replay score was sent');
  assert.deepEqual(problems, []);
  await context.close();
});

test('R23 Levels on the smallest iPhone: groups of 50, every button big enough to tap', async () => {
  const { page, context, problems } = await openPage(env, { phone: 'iphoneSE' });
  await setSave(page, { level: 120, seenTutorial: true, seenTips: SEEN_TIPS });
  // The home screen still fits without scrolling.
  const fits = await page.evaluate(() => document.getElementById('home-stats').getBoundingClientRect().bottom <= innerHeight);
  assert.ok(fits, 'home screen fits');
  await page.click('#levels-btn');
  await zoomDone(page);
  assert.deepEqual(await page.$$eval('.group-btn', (els) => els.map((e) => e.textContent)), ['🌴 1–50', '❄️ 51–100', '🚀 101–150']);
  assert.equal(await page.locator('.group-btn.on').textContent(), '🚀 101–150');
  assert.equal(await page.locator('#level-grid .lvl-btn').count(), 19, 'levels 101-119');
  const small = await page.$$eval('#modal button', (els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
  assert.equal(small, 0);
  await page.click('.group-btn[data-group="0"]');
  await zoomDone(page);
  assert.equal(await page.locator('#level-grid .lvl-btn').count(), 50);
  assert.equal(await page.locator('#level-grid .lvl-btn').first().textContent(), '1–');
  assert.deepEqual(problems, []);
  await context.close();
});
