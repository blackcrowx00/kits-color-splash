import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, botMove, waitIdle, SEEN_TIPS } from './harness.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

const state = (page) => page.evaluate(() => window.__kcs.state);

async function finishDaily(page) {
  for (let i = 0; i < 400; i++) {
    const s = await state(page);
    if (s.status !== 'playing') break;
    const m = await botMove(page);
    await page.evaluate((mv) => window.__kcs.place(mv.tray, mv.cell), m);
    await waitIdle(page);
  }
}

const SHARE_STUB = () => {
  window.__shared = [];
  navigator.share = async (data) => {
    window.__shared.push(data);
  };
};

test('R17 R18 daily: play it, see the result, share it to the family (share sheet)', async () => {
  const { page, problems, context } = await openPage(env, { init: SHARE_STUB });
  await setSave(page, { seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#daily-btn');
  assert.match(await page.textContent('#level-title'), /^Daily Splash #\d+$/);
  await finishDaily(page);
  assert.equal((await state(page)).status, 'won');
  await page.waitForSelector('#share-btn');
  const preview = await page.textContent('#share-preview');
  assert.doesNotMatch(await page.textContent('#modal'), /null|undefined|NaN/);
  assert.match(preview, /^🌴 Kit's Color Splash 🌺\nDaily #\d+ · \w{3} \w{3} \d+\n✅ Splashed it in \d+ moves!\n🎯 First try/);
  assert.ok(preview.includes(env.base));
  await page.click('#share-btn');
  const shared = await page.evaluate(() => window.__shared);
  assert.equal(shared.length, 1);
  assert.equal(shared[0].text, preview);
  // Home now shows the daily as done, with a share button.
  await page.click('#modal .modal-btn:last-child');
  assert.equal(await page.textContent('#daily-go'), 'Done ✓');
  assert.equal(await page.isVisible('#daily-share-btn'), true);
  await page.click('#daily-share-btn');
  assert.equal((await page.evaluate(() => window.__shared)).length, 2);
  // Tapping the finished daily shows the result again rather than a new game.
  await page.click('#daily-btn');
  await page.waitForSelector('#daily-again-btn');
  // Play it again: try 2, the same deal as try 1.
  await page.click('#daily-again-btn');
  const s = await state(page);
  assert.equal(s.moves, 0);
  const sv = await page.evaluate(() => window.__kcs.save);
  const key = Object.keys(sv.daily)[0];
  assert.equal(sv.daily[key].tries, 2);
  assert.equal(sv.daily[key].won, true);
  const firstDeal = await page.evaluate(async (k) => {
    const { dailyLevel } = await import('./engine/daily.js');
    const { newGame } = await import('./engine/engine.js');
    return newGame(dailyLevel(k), { mode: 'daily' }).tray;
  }, key);
  assert.deepEqual(s.tray, firstDeal);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R18 without a share sheet the result is copied to the clipboard', async () => {
  const { page, context } = await openPage(env, {
    permissions: ['clipboard-read', 'clipboard-write'],
    init: () => {
      delete Navigator.prototype.share;
      delete navigator.share;
    },
  });
  await setSave(page, { seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#daily-btn');
  await finishDaily(page);
  await page.waitForSelector('#share-btn');
  const preview = await page.textContent('#share-preview');
  await page.click('#share-btn');
  await page.waitForSelector('#toast:not(.hidden)');
  assert.match(await page.textContent('#toast'), /Copied/);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(clip, preview);
  await context.close();
});

test('R17 the daily resumes after closing the app, and does not disturb the level in progress', async () => {
  const { page, context } = await openPage(env);
  await setSave(page, { seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#play-btn');
  const m = await botMove(page);
  await page.evaluate((mv) => window.__kcs.place(mv.tray, mv.cell), m);
  const levelState = await state(page);
  await page.click('#home-btn');
  await page.click('#daily-btn');
  const d = await botMove(page);
  await page.evaluate((mv) => window.__kcs.place(mv.tray, mv.cell), d);
  const dailyState = await state(page);
  await page.reload();
  assert.equal(await page.textContent('#daily-go'), 'Resume');
  await page.click('#daily-btn');
  assert.deepEqual(await state(page), dailyState);
  await page.click('#home-btn');
  await page.click('#play-btn');
  assert.deepEqual(await state(page), levelState);
  await context.close();
});
