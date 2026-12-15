import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave } from './harness.js';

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
