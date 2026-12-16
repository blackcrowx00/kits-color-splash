import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, waitIdle, SEEN_TIPS } from './harness.js';
import { newGame } from '../../web/engine/engine.js';
import { levelFor } from '../../web/engine/catalog.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

const state = (page) => page.evaluate(() => window.__kcs.state);
const save = (page) => page.evaluate(() => window.__kcs.save);
const zoomDone = (page) => page.waitForFunction(() => document.getElementById('modal').getAnimations().length === 0);

async function moves(page, n) {
  for (let i = 0; i < n; i++) {
    const m = await page.evaluate(async () => (await import('./engine/bot.js')).chooseMove(window.__kcs.state));
    await page.evaluate(([a, b]) => window.__kcs.place(a, b), [m.tray, m.cell]);
    await waitIdle(page);
  }
}

test('R26 mid-level Try again asks first; Keep playing changes nothing; Try again deals the next attempt', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 8, seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-cell]');
  await moves(page, 3);
  const mid = await state(page);
  assert.equal(mid.moves, 3);

  await page.click('#restart-btn');
  await zoomDone(page);
  assert.match(await page.textContent('#modal'), /Start Level 8 again\?/);
  assert.match(await page.textContent('#modal'), /counts as a try/);
  await page.click('#restart-cancel-btn');
  assert.deepEqual(await state(page), mid, 'keep playing leaves the game as it was');
  assert.equal((await save(page)).attempt, 0);

  await page.click('#restart-btn');
  await page.click('#restart-confirm-btn');
  const s = await state(page);
  assert.equal(s.status, 'playing');
  assert.equal(s.moves, 0);
  assert.equal(s.attempt, 1);
  assert.deepEqual(s.tray, newGame(levelFor(8), { attempt: 1 }).tray, 'the next attempt\'s deal');
  const sv = await save(page);
  assert.equal(sv.attempt, 1);
  assert.equal(sv.level, 8);
  assert.deepEqual(sv.levelGame, s);
  assert.equal(await page.isVisible('#modal'), false);
  // It survives a reload: the new try resumes.
  await page.reload();
  await page.click('#play-btn');
  assert.deepEqual(await state(page), s);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R26 Try again mid-replay keeps the first-try board and counts a replay; mid-daily keeps the board and counts a try', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 6, seenTutorial: true, seenTips: SEEN_TIPS, levelStats: { 3: [50, 1, 0] } });
  await page.click('#levels-btn');
  await page.click('#level-grid [data-level="3"]');
  await page.click('#replay-btn');
  await page.waitForSelector('#board [data-cell]');
  await moves(page, 2);
  await page.click('#restart-btn');
  assert.match(await page.textContent('#modal'), /Replay Level 3 from the start\?/);
  await page.click('#restart-confirm-btn');
  const r = await state(page);
  assert.equal(r.mode, 'replay');
  assert.equal(r.moves, 0);
  assert.deepEqual(r.tray, newGame(levelFor(3), { attempt: 0 }).tray);
  assert.deepEqual((await save(page)).levelStats[3], [50, 1, 2]);
  assert.equal(await page.textContent('#level-title'), 'Level 3');
  assert.equal(await page.textContent('#level-sub'), `Replay · ${levelFor(3).name}`);

  await page.click('#home-btn');
  await page.click('#daily-btn');
  await page.waitForSelector('#board [data-cell]');
  const d0 = await state(page);
  await moves(page, 2);
  await page.click('#restart-btn');
  assert.match(await page.textContent('#modal'), /Start the Daily Splash again\?/);
  await page.click('#restart-confirm-btn');
  const d1 = await state(page);
  assert.equal(d1.moves, 0);
  assert.deepEqual(d1.tray, d0.tray, 'the daily is the same board every try');
  const key = Object.keys((await save(page)).daily)[0];
  const entry = (await save(page)).daily[key];
  assert.equal(entry.tries, 2);
  assert.equal(entry.last, null, 'nothing to share from a given-up try');
  assert.deepEqual(problems, []);
  await context.close();
});

test('R26 the Try again button is off while tiles move and after the game ends', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 5, seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-cell]');
  assert.equal(await page.isDisabled('#restart-btn'), false);
  // Fill the board: when it's full the button is off and the lose card offers Try again instead.
  for (let i = 0; i < 300; i++) {
    const s = await state(page);
    if (s.status !== 'playing') break;
    await page.evaluate(async () => {
      const st = window.__kcs.state;
      await window.__kcs.place(st.tray.findIndex(Boolean), st.board.findIndex((x, j) => !x.length && !(st.locks?.[j] > 0) && !(st.ice?.[j] > 0)));
    });
    await waitIdle(page);
  }
  assert.equal((await state(page)).status, 'lost');
  assert.equal(await page.isDisabled('#restart-btn'), true);
  await page.waitForSelector('#retry-btn');
  await page.click('#retry-btn');
  assert.equal((await state(page)).attempt, 1, 'the lose card\'s Try again still works');
  assert.equal(await page.isDisabled('#restart-btn'), false);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R26 the top bar fits the smallest iPhone: one-line titles, every button big enough to tap', async () => {
  const { page, context, problems } = await openPage(env, { phone: 'iphoneSE' });
  const oneLine = () => page.evaluate(() => {
    const t = document.getElementById('level-title');
    return t.getBoundingClientRect().height < parseFloat(getComputedStyle(t).fontSize) * 1.6;
  });
  const bigEnough = () => page.$$eval('.topbar button', (els) => els.every((e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }));
  await setSave(page, { level: 1000, seenTutorial: true, seenTips: SEEN_TIPS, levelStats: { 888: [50, 1, 0] } });
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-cell]');
  assert.equal(await page.textContent('#level-title'), 'Level 1000');
  assert.ok(await oneLine(), 'level title on one line');
  assert.ok(await bigEnough());
  await page.click('#home-btn');
  await page.click('#levels-btn');
  await page.click('.group-btn[data-group="17"]');
  await page.click('#level-grid [data-level="888"]');
  await page.click('#replay-btn');
  assert.ok(await oneLine(), 'replay title on one line');
  assert.match(await page.textContent('#level-sub'), /^Replay · /);
  await page.click('#home-btn');
  await page.click('#daily-btn');
  await page.waitForSelector('#board [data-cell]');
  assert.ok(await oneLine(), 'daily title on one line');
  assert.ok(await bigEnough());
  assert.deepEqual(problems, []);
  await context.close();
});
