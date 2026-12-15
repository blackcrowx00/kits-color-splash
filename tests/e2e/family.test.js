// Family code: joining, the leaderboard, automatic backup and restore on a new phone.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, botMove, waitIdle, startLevel, FakeCloud } from './harness.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

const save = (page) => page.evaluate(() => window.__kcs.save);

async function join(page, name, code) {
  await page.click('#family-btn');
  await page.fill('#family-name', name);
  await page.fill('#family-code', code);
  await page.click('#family-join');
}

/** Win the current level with the bot (level 1 is a short tutorial). */
async function winLevel(page) {
  await startLevel(page);
  for (let i = 0; i < 200; i++) {
    const s = await page.evaluate(() => window.__kcs.state);
    if (s.status !== 'playing') break;
    const m = await botMove(page);
    await page.evaluate((mv) => window.__kcs.place(mv.tray, mv.cell), m);
    await waitIdle(page);
  }
  assert.equal((await save(page)).level, 2, 'level 1 was won');
}

async function rows(page) {
  await page.waitForFunction(() => document.querySelectorAll('#family-list li').length > 0);
  return page.$$eval('#family-list li', (lis) => lis.map((li) => li.textContent));
}

test('family: without a cloud set up, the Family button explains it is not switched on', async () => {
  const { page, context, problems } = await openPage(env);
  await page.click('#family-btn');
  assert.match(await page.textContent('#modal'), /isn't switched on yet/);
  assert.deepEqual(problems, []);
  await context.close();
});

test('family: a wrong code is refused and nothing is saved', async () => {
  const cloud = new FakeCloud('TESTFAM');
  const { page, context, problems } = await openPage(env, { cloud });
  await join(page, 'Kit', 'nope');
  await page.waitForFunction(() => /didn't work/.test(document.getElementById('family-msg').textContent));
  assert.equal((await save(page)).family, null);
  assert.equal(cloud.docs.size, 0);
  // Bad names and codes are caught before asking the cloud.
  await page.fill('#family-name', '   ');
  await page.click('#family-join');
  assert.match(await page.textContent('#family-msg'), /Pick a name/);
  // The browser logs the cloud's refusal; that is the only message allowed.
  assert.deepEqual(problems, ['console: Failed to load resource: the server responded with a status of 403 (Forbidden)']);
  await context.close();
});

test('family: join, win a level, and the family sees it; a second phone joins and both show', async () => {
  const cloud = new FakeCloud('TESTFAM');
  const a = await openPage(env, { cloud });
  await join(a.page, ' Kit ', 'testfam');
  const r1 = await rows(a.page);
  assert.equal(r1.length, 1);
  assert.match(r1[0], /Kit \(you\)Level 1/);
  await a.page.waitForFunction(() => document.getElementById('family-refresh')?.disabled === false);
  assert.deepEqual((await save(a.page)).family, { name: 'Kit', code: 'TESTFAM' });
  assert.equal(cloud.record('kit').level, 1);

  await a.page.click('#modal .modal-btn.coral'); // Close
  await winLevel(a.page);
  // The win was sent to the family without asking.
  for (let i = 0; i < 50 && cloud.record('kit').level !== 2; i++) await a.page.waitForTimeout(50);
  assert.equal(cloud.record('kit').level, 2);

  const b = await openPage(env, { cloud });
  await join(b.page, 'Mom', 'TESTFAM');
  await b.page.waitForFunction(() => document.querySelectorAll('#family-list li').length === 2);
  const r2 = await rows(b.page);
  assert.match(r2[0], /^KitLevel 2/, 'highest level first');
  assert.match(r2[1], /^Mom \(you\)Level 1/);
  assert.deepEqual(a.problems, []);
  assert.deepEqual(b.problems, []);
  await a.context.close();
  await b.context.close();
});

test('family: on a new phone, joining with your name offers your saved level back', async () => {
  const cloud = new FakeCloud('TESTFAM');
  const old = await openPage(env, { cloud });
  await setSave(old.page, { level: 37, stats: { levelsWon: 36, games: 50, tilesCleared: 3000, bestCombo: 3 } });
  await join(old.page, 'Kit', 'TESTFAM');
  await old.page.waitForFunction(() => document.getElementById('family-refresh')?.disabled === false);
  assert.equal(cloud.record('kit').level, 37);
  await old.context.close();

  const fresh = await openPage(env, { cloud });
  await join(fresh.page, 'kit', 'TESTFAM');
  await fresh.page.waitForSelector('#family-use-cloud');
  assert.match(await fresh.page.textContent('#modal'), /Level 37/);
  await fresh.page.click('#family-use-cloud');
  await fresh.page.waitForSelector('#family-list li');
  const s = await save(fresh.page);
  assert.equal(s.level, 37);
  assert.equal(s.stats.tilesCleared, 3000);
  assert.deepEqual(s.family, { name: 'kit', code: 'TESTFAM' });
  await fresh.page.click('#modal .modal-btn.coral');
  assert.equal(await fresh.page.textContent('#play-title'), 'Play Level 37');

  // "Keep this phone's level" instead overwrites the family copy.
  const other = await openPage(env, { cloud });
  await join(other.page, 'Kit', 'TESTFAM');
  await other.page.click('#family-keep-phone');
  await other.page.waitForFunction(() => document.getElementById('family-refresh')?.disabled === false);
  for (let i = 0; i < 50 && cloud.record('kit').level !== 1; i++) await other.page.waitForTimeout(50);
  assert.equal(cloud.record('kit').level, 1);
  assert.deepEqual(fresh.problems, []);
  assert.deepEqual(other.problems, []);
  await fresh.context.close();
  await other.context.close();
});

test('family: with no internet, joining says so and progress is sent once back online', async () => {
  const cloud = new FakeCloud('TESTFAM');
  const { page, context, problems } = await openPage(env, { cloud });
  cloud.offline = true;
  await join(page, 'Kit', 'TESTFAM');
  await page.waitForFunction(() => /No internet/.test(document.getElementById('family-msg').textContent));
  cloud.offline = false;
  await page.click('#family-join');
  await page.waitForSelector('#family-list li');
  await page.waitForFunction(() => document.getElementById('family-refresh')?.disabled === false);
  await page.click('#modal .modal-btn.coral');

  // Offline: start over, which should be sent later.
  cloud.offline = true;
  await setSave(page, { level: 9 });
  await page.waitForTimeout(100);
  await page.click('#settings-btn');
  await page.click('#start-over-btn');
  await page.click('#start-over-btn');
  assert.equal(await page.evaluate(() => localStorage.getItem('kits-color-splash/sync-pending')), '1');
  const writesBefore = cloud.writes;
  cloud.offline = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(() => localStorage.getItem('kits-color-splash/sync-pending') === null);
  assert.ok(cloud.writes > writesBefore, 'progress was sent once back online');
  assert.equal(cloud.record('kit').level, 1);
  assert.deepEqual(problems, []);
  await context.close();
});

test('family: leaving keeps your progress on the phone', async () => {
  const cloud = new FakeCloud('TESTFAM');
  const { page, context, problems } = await openPage(env, { cloud, phone: 'iphoneSE' });
  await join(page, 'Kit', 'TESTFAM');
  await page.waitForSelector('#family-list li');
  // Every button in the family popup is big enough to tap.
  await page.waitForFunction(() => document.getElementById('modal').getAnimations().length === 0); // the pop-in zoom is done
  const small = await page.$$eval('#modal button', (els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
  assert.equal(small, 0);
  await page.click('#family-leave');
  await page.click('#family-leave');
  const s = await save(page);
  assert.equal(s.family, null);
  assert.equal(s.level, 1);
  assert.deepEqual(problems, []);
  await context.close();
});
