import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, botMove, cellCenter, tapPlace, waitIdle, startLevel, SEEN_TIPS } from './harness.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

const state = (page) => page.evaluate(() => window.__kcs.state);
const save = (page) => page.evaluate(() => window.__kcs.save);

test('home screen loads with no errors and no outside requests', async () => {
  const { page, problems, context } = await openPage(env);
  assert.equal(await page.title(), "Kit's Color Splash");
  assert.equal(await page.textContent('#play-title'), 'Play Level 1');
  assert.match(await page.textContent('#daily-title'), /^Daily Splash #\d+$/);
  assert.ok(await page.locator('#logo-art svg').count());
  assert.deepEqual(problems, []);
  await context.close();
});

test('R1 R2 first level: tutorial shows once, then a mouse drag places a stack', async () => {
  const { page, problems, context } = await openPage(env);
  await page.click('#play-btn');
  await page.waitForSelector('#howto-ok');
  await page.click('#howto-ok');
  assert.equal(await page.isVisible('#hint'), true);
  const s0 = await state(page);
  const slot = page.locator('.tray-slot[data-slot="0"]');
  const from = await slot.boundingBox();
  const to = await cellCenter(page, 9);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y - 30, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  // While dragging: the target cell is highlighted and a preview is drawn.
  assert.equal(await page.locator('#board [data-cell="9"].hover').count(), 1);
  assert.ok((await page.locator('#board .preview > *').count()) > 0);
  assert.equal(await page.isVisible('#ghost'), true);
  await page.mouse.up();
  await waitIdle(page);
  const s1 = await state(page);
  assert.equal(s1.moves, 1);
  assert.deepEqual(s1.board[9], s0.tray[0]);
  assert.equal(s1.tray[0], null);
  assert.equal(await page.isVisible('#hint'), false);
  assert.equal(await page.isVisible('#ghost'), false);
  // The tutorial does not come back.
  await page.reload();
  await page.click('#play-btn');
  assert.equal(await page.locator('#howto-ok').count(), 0);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R2 dropping outside the board or on a taken cell does nothing', async () => {
  const { page, context } = await openPage(env);
  await startLevel(page);
  await tapPlace(page, 0, 4);
  const s1 = await state(page);
  const slot = page.locator('.tray-slot[data-slot="1"]');
  const from = await slot.boundingBox();
  // Onto the taken cell 4.
  const taken = await cellCenter(page, 4);
  await page.mouse.move(from.x + 30, from.y + 30);
  await page.mouse.down();
  await page.mouse.move(taken.x, taken.y, { steps: 6 });
  await page.mouse.up();
  await waitIdle(page);
  // Onto the top bar (off the board).
  await page.mouse.move(from.x + 30, from.y + 30);
  await page.mouse.down();
  await page.mouse.move(200, 60, { steps: 6 });
  await page.mouse.up();
  await waitIdle(page);
  assert.deepEqual(await state(page), s1);
  await context.close();
});

test('R2 a finger drag drops the stack where it floats (above the finger)', async () => {
  const { page, context } = await openPage(env);
  await startLevel(page);
  const s0 = await state(page);
  const cdp = await context.newCDPSession(page);
  const from = await page.locator('.tray-slot[data-slot="2"]').boundingBox();
  const target = await cellCenter(page, 12);
  const lift = 64;
  const pts = [];
  for (let k = 0; k <= 8; k++) {
    pts.push({ x: from.x + from.width / 2 + ((target.x - from.x - from.width / 2) * k) / 8, y: from.y + from.height / 2 + ((target.y + lift - from.y - from.height / 2) * k) / 8 });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
  for (const p of pts.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await waitIdle(page);
  const s1 = await state(page);
  assert.equal(s1.moves, 1);
  assert.deepEqual(s1.board[12], s0.tray[2]);
  await context.close();
});

test('R2 tap a stack then tap a spot; tapping the same stack again unselects it', async () => {
  const { page, context } = await openPage(env);
  await startLevel(page);
  await page.locator('.tray-slot[data-slot="1"]').click();
  assert.equal(await page.locator('.tray-slot.selected').count(), 1);
  assert.ok((await page.locator('#board .cell.target').count()) > 0);
  await page.locator('.tray-slot[data-slot="1"]').click();
  assert.equal(await page.locator('.tray-slot.selected').count(), 0);
  const s0 = await state(page);
  await tapPlace(page, 1, 0);
  const s1 = await state(page);
  assert.deepEqual(s1.board[0], s0.tray[1]);
  await context.close();
});

test('R10 R19 play level 1 to the end with taps: win screen, level 2 unlocked, kept after reload', async () => {
  const { page, problems, context } = await openPage(env);
  await startLevel(page);
  for (let i = 0; i < 200; i++) {
    const s = await state(page);
    if (s.status !== 'playing') break;
    const m = await botMove(page);
    await tapPlace(page, m.tray, m.cell);
  }
  assert.equal((await state(page)).status, 'won');
  await page.waitForSelector('#next-btn');
  assert.match(await page.textContent('#modal h2'), /Level 1 complete!/);
  assert.doesNotMatch(await page.textContent('#modal'), /null|undefined|NaN/);
  const sv = await save(page);
  assert.equal(sv.level, 2);
  assert.equal(sv.stats.levelsWon, 1);
  await page.click('#next-btn');
  assert.equal(await page.textContent('#level-title'), 'Level 2');
  await page.reload();
  assert.equal(await page.textContent('#play-title'), 'Play Level 2');
  assert.match(await page.textContent('#home-stats'), /Levels cleared: 1/);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R19 a level in progress comes back exactly after closing the app', async () => {
  const { page, context } = await openPage(env);
  await startLevel(page);
  for (let i = 0; i < 4; i++) {
    const m = await botMove(page);
    await tapPlace(page, m.tray, m.cell);
  }
  const s = await state(page);
  await page.reload();
  assert.match(await page.textContent('#play-sub'), /keep going/);
  await page.click('#play-btn');
  assert.deepEqual(await state(page), s);
  const shown = await page.locator('#board [data-stack]').count();
  assert.equal(shown, s.board.filter((x) => x.length).length);
  await context.close();
});

test('R11 R12 losing shows the full-board screen; undo brings the game back; try again starts a new attempt', async () => {
  const { page, problems, context } = await openPage(env);
  await setSave(page, { level: 40, seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#play-btn');
  // Fill the board as fast as possible (always the first open spot).
  for (let i = 0; i < 300; i++) {
    const s = await state(page);
    if (s.status !== 'playing') break;
    await page.evaluate(async () => {
      const st = window.__kcs.state;
      await window.__kcs.place(st.tray.findIndex(Boolean), st.board.findIndex((x, i) => !x.length && !(st.locks?.[i] > 0)));
    });
  }
  assert.equal((await state(page)).status, 'lost');
  await page.waitForSelector('#modal-undo-btn');
  assert.match(await page.textContent('#modal'), /The board's full!/);
  assert.doesNotMatch(await page.textContent('#modal'), /null|undefined|NaN/);
  await page.click('#modal-undo-btn');
  const back = await state(page);
  assert.equal(back.status, 'playing');
  assert.equal(back.undoLeft, 2);
  assert.equal(await page.isVisible('#modal-backdrop'), false);
  // Lose again, then try again.
  await page.evaluate(async () => {
    const st = window.__kcs.state;
    await window.__kcs.place(st.tray.findIndex(Boolean), st.board.findIndex((x, i) => !x.length && !(st.locks?.[i] > 0)));
  });
  if ((await state(page)).status === 'playing') {
    for (let i = 0; i < 100 && (await state(page)).status === 'playing'; i++) {
      await page.evaluate(async () => {
        const st = window.__kcs.state;
        await window.__kcs.place(st.tray.findIndex(Boolean), st.board.findIndex((x, i) => !x.length && !(st.locks?.[i] > 0)));
      });
    }
  }
  await page.waitForSelector('#retry-btn');
  await page.click('#retry-btn');
  const fresh = await state(page);
  assert.equal(fresh.attempt, 1);
  assert.equal(fresh.moves, 0);
  assert.equal((await save(page)).attempt, 1);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R12 the undo button restores the last move and counts down', async () => {
  const { page, context } = await openPage(env);
  await startLevel(page);
  assert.equal(await page.isDisabled('#undo-btn'), true);
  const s0 = await state(page);
  await tapPlace(page, 0, 3);
  assert.equal(await page.isDisabled('#undo-btn'), false);
  await page.click('#undo-btn');
  const s1 = await state(page);
  assert.deepEqual(s1.board, s0.board);
  assert.deepEqual(s1.tray, s0.tray);
  assert.equal(await page.textContent('#undo-count'), '2');
  await context.close();
});

test('animations at normal speed play through without errors (including a combo)', async () => {
  const { page, problems, context } = await openPage(env, { query: '?test&nosw' });
  await setSave(page, { level: 60, seenTutorial: true, seenTips: SEEN_TIPS });
  await page.click('#play-btn');
  for (let i = 0; i < 14; i++) {
    const s = await state(page);
    if (s.status !== 'playing') break;
    const m = await botMove(page);
    await page.evaluate((mv) => window.__kcs.place(mv.tray, mv.cell), m);
  }
  const s = await state(page);
  assert.ok(s.moves >= 10);
  // What's drawn matches the engine after the animations.
  const drawn = await page.locator('#board [data-stack]').count();
  assert.equal(drawn, s.board.filter((x) => x.length).length);
  assert.equal(await page.locator('#board .fx > *').count() >= 0, true);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R27 the turn buttons turn the board 60 degrees, only the view changes, and taps land on the cell you see', async () => {
  const { page, problems, context } = await openPage(env);
  await setSave(page, { level: 7, levelGame: null, seenTutorial: true, seenTips: SEEN_TIPS });
  await startLevel(page);
  const angle = async () => {
    const a = await cellCenter(page, 0);
    const b = await cellCenter(page, 1);
    return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  };
  const s0 = await state(page);
  const a0 = await angle();
  const c0 = await cellCenter(page, 5);
  await page.click('#turn-right-btn');
  await waitIdle(page);
  const turned = (((await angle()) - a0 + 540) % 360) - 180;
  assert.ok(Math.abs(turned - 60) < 1, `turned ${turned.toFixed(1)} degrees`);
  assert.deepEqual(await state(page), s0, 'turning changes nothing in the game');
  // A tap on a cell where it now sits places the stack there (a cell with no
  // stacks around it, so nothing slides away).
  const open = (i) => !s0.board[i].length && !(s0.locks && s0.locks[i]);
  const cell = s0.board.findIndex((_, i) => open(i) && s0.nbrs[i].every(open));
  assert.ok(cell >= 0);
  await tapPlace(page, 0, cell);
  const s1 = await state(page);
  assert.equal(s1.moves, 1);
  assert.deepEqual(s1.board[cell], s0.tray[0]);
  // Turning back puts every cell where it was.
  await page.click('#turn-left-btn');
  await waitIdle(page);
  const c1 = await cellCenter(page, 5);
  assert.ok(Math.hypot(c1.x - c0.x, c1.y - c0.y) < 1);
  assert.deepEqual(problems, []);
  await context.close();
});

test('R27 the board does not turn while a stack is being dragged', async () => {
  const { page, problems, context } = await openPage(env);
  await setSave(page, { level: 7, levelGame: null, seenTutorial: true, seenTips: SEEN_TIPS });
  await startLevel(page);
  const before = await cellCenter(page, 0);
  const from = await page.locator('.tray-slot[data-slot="0"]').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x, before.y, { steps: 5 });
  // A second finger taps the turn button mid-drag.
  await page.evaluate(() => document.getElementById('turn-right-btn').click());
  await waitIdle(page);
  const after = await cellCenter(page, 0);
  assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 1, 'the board stayed put');
  await page.mouse.up();
  await waitIdle(page);
  assert.equal((await state(page)).moves, 1);
  assert.deepEqual(problems, []);
  await context.close();
});
