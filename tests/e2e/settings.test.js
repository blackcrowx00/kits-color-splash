import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, waitIdle } from './harness.js';
import { PALETTE, COLORBLIND_PALETTE } from '../../web/engine/rules.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

test('settings: sound and color-symbol switches stick after reload; symbols draw on the board', async () => {
  const { page, problems, context } = await openPage(env);
  await page.click('#settings-btn');
  assert.equal(await page.getAttribute('#sound-toggle', 'aria-checked'), 'true');
  await page.click('#sound-toggle');
  await page.click('#symbols-toggle');
  await page.reload();
  await page.click('#settings-btn');
  assert.equal(await page.getAttribute('#sound-toggle', 'aria-checked'), 'false');
  assert.equal(await page.getAttribute('#symbols-toggle', 'aria-checked'), 'true');
  assert.match(await page.textContent('#modal'), /Version \d+\.\d+\.\d+/);
  await page.click('#modal .modal-btn.coral');
  await page.click('#play-btn');
  await page.click('#howto-ok');
  // Tray stacks show a symbol path when symbols are on.
  assert.ok((await page.locator('.tray-slot svg path').count()) >= 3);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R25 color-blind mode: switches the tile colors, always shows symbols, and sticks after reload', async () => {
  const { page, problems, context } = await openPage(env);
  const fills = () => page.$$eval('.tray-slot svg polygon[fill]', (els) => els.map((e) => e.getAttribute('fill').toUpperCase()));
  const usual = new Set(PALETTE.map((p) => p.hex));
  const cb = new Set(COLORBLIND_PALETTE.map((p) => p.hex));
  await page.click('#settings-btn');
  assert.equal(await page.getAttribute('#colorblind-toggle', 'aria-checked'), 'false');
  assert.equal(await page.getAttribute('#symbols-toggle', 'aria-checked'), 'false');
  await page.click('#colorblind-toggle');
  assert.equal(await page.getAttribute('#colorblind-toggle', 'aria-checked'), 'true');
  assert.equal(await page.getAttribute('#symbols-toggle', 'aria-checked'), 'true', 'symbols show as on');
  assert.equal(await page.isDisabled('#symbols-toggle'), true, 'and can\'t be turned off while the mode is on');
  await page.reload();
  await page.click('#settings-btn');
  assert.equal(await page.getAttribute('#colorblind-toggle', 'aria-checked'), 'true');
  await page.click('#modal .modal-btn.coral');
  await page.click('#play-btn');
  await page.click('#howto-ok');
  const tops = (await fills()).filter((f) => cb.has(f));
  assert.ok(tops.length >= 3, 'tray tiles use the color-blind colors');
  assert.equal((await fills()).filter((f) => usual.has(f)).length, 0, 'no usual colors left');
  assert.ok((await page.locator('.tray-slot svg path').count()) >= 3, 'symbols on the tray stacks');
  const label = await page.getAttribute('.tray-slot >> nth=0', 'aria-label');
  assert.ok(COLORBLIND_PALETTE.some((p) => label.includes(p.name)), `spoken names match the colors: ${label}`);
  // Placed stacks on the board use the same colors.
  const m = await page.evaluate(async () => (await import('./engine/bot.js')).chooseMove(window.__kcs.state));
  await page.evaluate(([a, b]) => window.__kcs.place(a, b), [m.tray, m.cell]);
  await waitIdle(page);
  const board = await page.$$eval('#board polygon[fill]', (els) => els.map((e) => e.getAttribute('fill').toUpperCase()));
  assert.ok(board.some((f) => cb.has(f)) && !board.some((f) => usual.has(f)));

  // Off again: back to the usual colors and the player's own symbols choice (off).
  await page.click('#home-btn');
  await page.click('#settings-btn');
  await page.click('#colorblind-toggle');
  assert.equal(await page.getAttribute('#symbols-toggle', 'aria-checked'), 'false');
  assert.equal(await page.isDisabled('#symbols-toggle'), false);
  await page.click('#modal .modal-btn.coral');
  await page.click('#play-btn');
  assert.ok((await fills()).some((f) => usual.has(f)));
  assert.equal((await fills()).filter((f) => cb.has(f)).length, 0);
  assert.equal(await page.locator('.tray-slot svg path').count(), 0, 'no symbols');
  assert.deepEqual(problems, []);
  await context.close();
});

test('R19 backup code: copy on one phone, restore on another', async () => {
  const a = await openPage(env, { permissions: ['clipboard-read', 'clipboard-write'] });
  await setSave(a.page, { level: 57, seenTutorial: true, stats: { levelsWon: 56, games: 70, tilesCleared: 9000, bestCombo: 4 } });
  await a.page.click('#settings-btn');
  await a.page.click('#backup-btn');
  const code = await a.page.inputValue('#backup-code');
  assert.match(code, /^KCS1\./);
  await a.page.click('#copy-backup-btn');
  assert.equal(await a.page.evaluate(() => navigator.clipboard.readText()), code);
  await a.context.close();

  const b = await openPage(env);
  assert.equal(await b.page.textContent('#play-title'), 'Play Level 1');
  await b.page.click('#settings-btn');
  await b.page.click('#restore-btn');
  // A damaged code is refused and changes nothing.
  await b.page.fill('#restore-code', code.slice(0, -4) + 'zzzz');
  await b.page.click('#restore-go');
  assert.match(await b.page.textContent('#restore-msg'), /didn't work/);
  // The real code asks to confirm, then restores.
  await b.page.fill('#restore-code', `\n ${code} \n`);
  await b.page.click('#restore-go');
  assert.match(await b.page.textContent('#restore-go'), /Level 57/);
  await b.page.click('#restore-go');
  assert.equal(await b.page.textContent('#play-title'), 'Play Level 57');
  await b.page.reload();
  assert.equal(await b.page.textContent('#play-title'), 'Play Level 57');
  assert.match(await b.page.textContent('#home-stats'), /Levels cleared: 56/);
  assert.deepEqual(b.problems, []);
  await b.context.close();
});

test('the How to play button opens the rules card and Got it closes it', async () => {
  const { page, problems, context } = await openPage(env);
  await page.click('#howto-btn');
  assert.equal(await page.textContent('#modal h2'), 'How to play');
  assert.equal(await page.textContent('#howto-ok'), 'Got it');
  await page.click('#howto-ok');
  assert.equal(await page.isVisible('#modal-backdrop'), false);
  assert.deepEqual(problems, []);
  await context.close();
});

test('a damaged save on the phone does not break the game', async () => {
  const { page, problems, context } = await openPage(env);
  await page.evaluate(() => localStorage.setItem('kits-color-splash/save', '{not json'));
  await page.reload();
  assert.equal(await page.textContent('#play-title'), 'Play Level 1');
  await page.evaluate(() => localStorage.setItem('kits-color-splash/save', JSON.stringify({ level: 'eleven', levelGame: { v: 1, junk: true } })));
  await page.reload();
  assert.equal(await page.textContent('#play-title'), 'Play Level 1');
  await page.click('#play-btn');
  assert.equal(await page.textContent('#level-title'), 'Level 1');
  assert.deepEqual(problems, []);
  await context.close();
});
