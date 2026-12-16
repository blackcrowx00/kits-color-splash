import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, waitIdle, SEEN_TIPS } from './harness.js';
import { newGame } from '../../web/engine/engine.js';
import { levelFor } from '../../web/engine/catalog.js';
import { PALETTE } from '../../web/engine/rules.js';
import { THEMES, themeFor } from '../../web/engine/themes.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

const theme = (page) => page.evaluate(() => document.body.dataset.theme);
const skyArt = (page) => page.evaluate(() => document.querySelector('#sky svg')?.dataset.themeArt);
const tileFills = (page) => page.$$eval('#tray polygon[fill]', (els) => els.map((e) => e.getAttribute('fill').toLowerCase()));
const zoomDone = (page) => page.waitForFunction(() => document.getElementById('modal').getAnimations().length === 0);

test('R24 every world draws its picture on the home screen and in a game, with the same tile colors', async () => {
  const { page, context, problems } = await openPage(env);
  const palette = new Set(PALETTE.map((p) => p.hex.toLowerCase()));
  for (let t = 0; t < THEMES.length; t++) {
    const level = t * 50 + 7;
    await setSave(page, { level, levelGame: null, seenTutorial: true, seenTips: SEEN_TIPS });
    assert.equal(await theme(page), THEMES[t].id, `home at level ${level}`);
    assert.equal(await skyArt(page), THEMES[t].id);
    assert.match(await page.textContent('#play-title'), new RegExp(`Level ${level}`));
    await page.click('#play-btn');
    await page.waitForSelector('#board [data-cell]');
    assert.equal(await theme(page), THEMES[t].id, `game at level ${level}`);
    assert.equal(await page.textContent('#level-sub'), levelFor(level).name);
    const tops = (await tileFills(page)).filter((f) => palette.has(f));
    assert.ok(tops.length > 0, 'tray tiles use the shared tile colors');
    await page.click('#home-btn');
  }
  // After level 500 the worlds start again.
  await setSave(page, { level: 503, levelGame: null });
  assert.equal(await theme(page), 'tropical');
  assert.deepEqual(problems, []);
  await context.close();
});

test('R24 a replay shows its own world; the daily shows the current world', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 60, seenTutorial: true, seenTips: SEEN_TIPS, levelStats: { 20: [30, 1, 0] } });
  assert.equal(await theme(page), 'arctic');
  await page.click('#levels-btn');
  const tabs = await page.$$eval('.group-btn', (els) => els.map((e) => e.textContent));
  assert.deepEqual(tabs, ['🌴 1–50', '❄️ 51–100']);
  await page.click('.group-btn >> nth=0');
  await page.click('#level-grid [data-level="20"]');
  await page.click('#replay-btn');
  await page.waitForSelector('#board [data-cell]');
  assert.equal(await theme(page), 'tropical', 'a replay of level 20 is on the island');
  assert.equal(await skyArt(page), 'tropical');
  await page.click('#home-btn');
  assert.equal(await theme(page), 'arctic', 'home goes back to your current world');
  await page.click('#daily-btn');
  await page.waitForSelector('#board [data-cell]');
  assert.equal(await theme(page), 'arctic', 'the daily uses your current world');
  assert.deepEqual(problems, []);
  await context.close();
});

test('R24 winning the last level of a world welcomes you to the next one', async () => {
  const { page, context, problems } = await openPage(env);
  // Level 50 in progress, set up so the first clear wins it.
  const lg = { ...newGame(levelFor(50), { attempt: 0 }), goal: 1 };
  await setSave(page, { level: 50, levelGame: lg, seenTutorial: true, seenTips: SEEN_TIPS });
  assert.equal(await theme(page), 'tropical');
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-cell]');
  for (let i = 0; i < 200; i++) {
    const s = await page.evaluate(() => window.__kcs.state);
    if (s.status !== 'playing') break;
    const m = await page.evaluate(async () => (await import('./engine/bot.js')).chooseMove(window.__kcs.state));
    await page.evaluate(([a, b]) => window.__kcs.place(a, b), [m.tray, m.cell]);
    await waitIdle(page);
  }
  assert.equal((await page.evaluate(() => window.__kcs.state)).status, 'won');
  await page.waitForSelector('#new-world');
  await zoomDone(page);
  assert.match(await page.textContent('#new-world'), /Welcome to the Arctic!/);
  assert.match(await page.textContent('#new-world'), /Levels 51–100/);
  assert.equal(await page.getAttribute('#new-world', 'data-theme'), 'arctic');
  assert.ok(await page.$('#new-world svg[data-theme-art="arctic"]'), 'a preview of the new world');
  // An ordinary win has no card.
  assert.equal(themeFor(51).id, 'arctic');
  await page.click('#modal .modal-btn >> nth=0');
  await page.waitForFunction(() => document.body.dataset.theme === 'arctic');
  assert.deepEqual(problems, []);
  await context.close();
});

test('R24 an ordinary win shows no new-world card', async () => {
  const { page, context, problems } = await openPage(env);
  const lg = { ...newGame(levelFor(49), { attempt: 0 }), goal: 1 };
  await setSave(page, { level: 49, levelGame: lg, seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-cell]');
  for (let i = 0; i < 200; i++) {
    const s = await page.evaluate(() => window.__kcs.state);
    if (s.status !== 'playing') break;
    const m = await page.evaluate(async () => (await import('./engine/bot.js')).chooseMove(window.__kcs.state));
    await page.evaluate(([a, b]) => window.__kcs.place(a, b), [m.tray, m.cell]);
    await waitIdle(page);
  }
  await page.waitForSelector('#modal .modal-btn');
  assert.equal(await page.$('#new-world'), null);
  assert.deepEqual(problems, []);
  await context.close();
});
