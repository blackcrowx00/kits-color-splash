import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, cellCenter, waitIdle } from './harness.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

const state = (page) => page.evaluate(() => window.__kcs.state);
const save = (page) => page.evaluate(() => window.__kcs.save);
const iceCells = (s) => (s.ice || []).map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0);
const lockCells = (s) => (s.locks || []).map((n, i) => (n > 0 && !s.board[i].length ? i : -1)).filter((i) => i >= 0);

async function tapCell(page, i) {
  const c = await cellCenter(page, i);
  await page.mouse.click(c.x, c.y);
}

test('R20 frozen stacks: first meeting explains them once, ice is drawn, tapping one explains it', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 12, seenTutorial: true });
  await page.click('#play-btn');
  await page.waitForSelector('#tip-ok');
  assert.match(await page.textContent('#modal'), /Frozen stacks/);
  assert.ok(await page.locator('#modal .tip-art').count(), 'the tip has a picture');
  await page.click('#tip-ok');
  assert.equal((await save(page)).seenTips.frozen, true);

  const s = await state(page);
  const frozen = iceCells(s);
  assert.ok(frozen.length >= 1, 'level 12 introduces a frozen stack');
  assert.equal(await page.locator('#board .ice').count(), frozen.length);
  for (const i of frozen) assert.ok(s.board[i].length > 0, 'a frozen cell holds a stack');

  // Tapping a frozen stack (even with a tray stack picked) explains it and changes nothing.
  await page.locator('.tray-slot[data-slot="0"]').click();
  assert.equal(await page.locator(`#board [data-cell="${frozen[0]}"].target`).count(), 0);
  await tapCell(page, frozen[0]);
  await page.waitForFunction(() => /Frozen/.test(document.getElementById('toast').textContent));
  await waitIdle(page);
  assert.deepEqual((await state(page)).board, s.board);

  // How to play now lists frozen stacks; replaying does not show the tip again.
  await page.reload();
  await page.waitForSelector('#play-btn');
  await page.click('#howto-btn');
  assert.match(await page.textContent('#modal'), /frozen stack/i);
  await page.reload();
  await page.waitForSelector('#play-btn');
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-cell]');
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#tip-ok').count(), 0);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R21 locked spaces: first meeting explains them, padlocks are drawn, a locked space takes no stack', async () => {
  const { page, context, problems } = await openPage(env, { phone: 'iphoneSE' });
  await setSave(page, { level: 22, seenTutorial: true, seenTips: { frozen: true, locks: false } });
  await page.click('#play-btn');
  await page.waitForSelector('#tip-ok');
  assert.match(await page.textContent('#modal'), /Locked spaces/);
  // Every button in the tip is big enough to tap on the smallest iPhone.
  await page.waitForFunction(() => document.getElementById('modal').getAnimations().length === 0); // the pop-in zoom is done
  const small = await page.$$eval('#modal button', (els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
  assert.equal(small, 0);
  await page.click('#tip-ok');
  assert.equal((await save(page)).seenTips.locks, true);

  const s = await state(page);
  const locked = lockCells(s);
  assert.ok(locked.length >= 1, 'level 22 introduces a locked space');
  assert.equal(await page.locator('#board [data-locked]').count(), locked.length);
  assert.equal(await page.locator('#board [data-cell].locked').count(), locked.length);

  // With a tray stack picked, locked spaces are not offered as targets, and tapping one explains it.
  await page.locator('.tray-slot[data-slot="0"]').click();
  assert.ok((await page.locator('#board [data-cell].target').count()) > 0);
  for (const i of locked) assert.equal(await page.locator(`#board [data-cell="${i}"].target`).count(), 0);
  await tapCell(page, locked[0]);
  await page.waitForFunction(() => /Locked: opens when/.test(document.getElementById('toast').textContent));
  await waitIdle(page);
  const after1 = await state(page);
  assert.deepEqual(after1.board, s.board);
  assert.deepEqual(after1.tray, s.tray);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R21 a locked space opens on screen once enough tiles are splashed', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, { level: 22, seenTutorial: true, seenTips: { frozen: true, locks: true } });
  await page.click('#play-btn');
  await page.waitForSelector('#board [data-locked]');
  // Let the bot play until the lock opens (or the game ends).
  for (let i = 0; i < 200; i++) {
    const s = await state(page);
    if (s.status !== 'playing' || !lockCells(s).length) break;
    const move = await page.evaluate(async () => {
      const { chooseMove } = await import('./engine/bot.js');
      return chooseMove(window.__kcs.state);
    });
    await page.evaluate(([slot, cell]) => window.__kcs.place(slot, cell), [move.tray, move.cell]);
    await waitIdle(page);
  }
  const s = await state(page);
  const opened = (s.locks || []).every((n, i) => n === 0 || s.board[i].length || s.cleared < n);
  assert.ok(opened, 'no lock is still shut past its number');
  assert.equal(await page.locator('#board [data-locked]').count(), lockCells(s).length);
  assert.deepEqual(problems, []);
  await context.close();
});

test('Start over: two taps in Settings go back to Level 1 and keep settings', async () => {
  const { page, context, problems } = await openPage(env);
  await setSave(page, {
    level: 40,
    seenTutorial: true,
    seenTips: { frozen: true, locks: true },
    settings: { sound: false, symbols: true },
    stats: { levelsWon: 39, games: 60, tilesCleared: 5000, bestCombo: 4 },
  });
  await page.click('#settings-btn');
  await page.click('#start-over-btn');
  assert.match(await page.textContent('#start-over-btn'), /Level 40/);
  assert.equal((await save(page)).level, 40, 'one tap does nothing yet');
  await page.click('#start-over-btn');
  await page.waitForFunction(() => /Back to Level 1/.test(document.getElementById('toast').textContent));
  const s = await save(page);
  assert.equal(s.level, 1);
  assert.equal(s.stats.levelsWon, 0);
  assert.equal(s.seenTutorial, false);
  assert.deepEqual(s.seenTips, { frozen: false, locks: false });
  assert.equal(s.settings.sound, false);
  assert.equal(s.settings.symbols, true);
  assert.equal(await page.textContent('#play-title'), 'Play Level 1');
  assert.deepEqual(problems, []);
  await context.close();
});
