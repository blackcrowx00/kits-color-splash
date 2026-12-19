import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, openPage, setSave, SEEN_TIPS } from './harness.js';
import { LEVELS } from '../../web/data/levels.js';
import { SHAPES } from '../../web/engine/shapes.js';

let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env.close();
});

async function tooSmall(page, selector) {
  // Let any popup's grow-in animation finish first.
  await page.evaluate(() => Promise.all(document.getElementById('modal').getAnimations().map((a) => a.finished)));
  return page.$$eval(selector, (els) =>
    els
      .filter((e) => e.offsetParent !== null || e.getClientRects().length)
      .map((e) => ({ id: e.id || e.className || e.tagName, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
      .map(({ id, r }) => `${id} ${Math.round(r.width)}x${Math.round(r.height)}`),
  );
}

test('every button is at least 44x44 on the smallest iPhone (home, game, popups)', async () => {
  const { page, context } = await openPage(env, { phone: 'iphoneSE' });
  assert.deepEqual(await tooSmall(page, 'button'), []);
  await page.click('#settings-btn');
  assert.deepEqual(await tooSmall(page, '#modal button'), []);
  await page.click('#modal .modal-btn.coral');
  await page.click('#play-btn');
  assert.deepEqual(await tooSmall(page, '#modal button'), []);
  await page.click('#howto-ok');
  assert.deepEqual(await tooSmall(page, '#game button'), []);
  await context.close();
});

test('every board shape fits the smallest iPhone with cells at least 44px apart and no sideways scrolling', async () => {
  const { page, context } = await openPage(env, { phone: 'iphoneSE' });
  const shapeIds = [...Object.keys(SHAPES), 'coral-reef'];
  for (const id of shapeIds) {
    const lvl = LEVELS.find((l) => l.shape.id === id);
    assert.ok(lvl, `no level uses ${id}`);
    await setSave(page, { level: lvl.n, levelGame: null, seenTutorial: true, seenTips: SEEN_TIPS });
    await page.click('#play-btn');
    const m = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('#board .cell')].map((c) => {
        const r = c.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
      });
      let pitch = Infinity;
      for (let i = 0; i < cells.length; i++)
        for (let j = i + 1; j < cells.length; j++) pitch = Math.min(pitch, Math.hypot(cells[i].x - cells[j].x, cells[i].y - cells[j].y));
      const board = document.querySelector('#board').getBoundingClientRect();
      const minX = Math.min(...cells.map((c) => c.x - c.w / 2));
      const maxX = Math.max(...cells.map((c) => c.x + c.w / 2));
      return { pitch, minX, maxX, width: innerWidth, scrollW: document.scrollingElement.scrollWidth, boardBottom: board.bottom, trayTop: document.querySelector('#tray').getBoundingClientRect().top };
    });
    assert.ok(m.pitch >= 44, `${id}: cells only ${m.pitch.toFixed(1)}px apart`);
    assert.ok(m.minX >= 0 && m.maxX <= m.width, `${id}: board off screen`);
    assert.ok(m.scrollW <= m.width, `${id}: sideways scrolling`);
    assert.ok(m.boardBottom <= m.trayTop + 1, `${id}: board overlaps tray`);
    await page.click('#home-btn');
  }
  await context.close();
});

test('R27 every board shape fits the smallest iPhone at every turn, clear of the turn buttons', async () => {
  const { page, context } = await openPage(env, { phone: 'iphoneSE' });
  const shapeIds = [...Object.keys(SHAPES), 'coral-reef'];
  for (const id of shapeIds) {
    const lvl = LEVELS.find((l) => l.shape.id === id);
    await setSave(page, { level: lvl.n, levelGame: null, seenTutorial: true, seenTips: SEEN_TIPS });
    await page.click('#play-btn');
    for (let turn = 0; turn < 6; turn++) {
      const m = await page.evaluate(() => {
        const cells = [...document.querySelectorAll('#board .cell')].map((c) => c.getBoundingClientRect());
        const mid = cells.map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }));
        let pitch = Infinity;
        for (let i = 0; i < mid.length; i++)
          for (let j = i + 1; j < mid.length; j++) pitch = Math.min(pitch, Math.hypot(mid[i].x - mid[j].x, mid[i].y - mid[j].y));
        const buttons = ['#turn-left-btn', '#turn-right-btn'].map((b) => document.querySelector(b).getBoundingClientRect());
        const covered = cells.filter((c) => buttons.some((b) => c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top)).length;
        return {
          pitch,
          covered,
          minX: Math.min(...cells.map((c) => c.left)),
          maxX: Math.max(...cells.map((c) => c.right)),
          width: innerWidth,
          boardBottom: document.querySelector('#board').getBoundingClientRect().bottom,
          trayTop: document.querySelector('#tray').getBoundingClientRect().top,
        };
      });
      const at = `${id} turned ${turn * 60}`;
      assert.ok(m.pitch >= 44, `${at}: cells only ${m.pitch.toFixed(1)}px apart`);
      assert.ok(m.minX >= 0 && m.maxX <= m.width, `${at}: board off screen`);
      assert.ok(m.boardBottom <= m.trayTop + 1, `${at}: board overlaps tray`);
      assert.equal(m.covered, 0, `${at}: a turn button covers a cell`);
      await page.click('#turn-right-btn');
      await page.waitForFunction(() => !window.__kcs.busy);
    }
    await page.click('#home-btn');
  }
  await context.close();
});

test('the game works offline after the first visit (service worker)', async () => {
  const { page, problems, context } = await openPage(env, { query: '?test&fast' });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('#play-btn');
  assert.equal(await page.textContent('#play-title'), 'Play Level 1');
  await page.click('#play-btn');
  await page.click('#howto-ok');
  await page.evaluate(async () => {
    const { chooseMove } = await import('./engine/bot.js');
    const m = chooseMove(window.__kcs.state);
    await window.__kcs.place(m.tray, m.cell);
  });
  assert.equal(await page.evaluate(() => window.__kcs.state.moves), 1);
  // The daily needs no internet either.
  await page.click('#home-btn');
  await page.click('#daily-btn');
  assert.match(await page.textContent('#level-title'), /^Daily #\d+$/);
  await context.setOffline(false);
  assert.deepEqual(problems.filter((p) => !p.includes('failed request')), []);
  await context.close();
});

test('the page sets up an installable home-screen app', async () => {
  const { page, context } = await openPage(env);
  const meta = await page.evaluate(() => ({
    capable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content,
    icon: document.querySelector('link[rel="apple-touch-icon"]')?.href,
    manifest: document.querySelector('link[rel="manifest"]')?.href,
  }));
  assert.equal(meta.capable, 'yes');
  const icon = await page.request.get(meta.icon);
  assert.equal(icon.status(), 200);
  assert.equal(icon.headers()['content-type'], 'image/png');
  const man = await (await page.request.get(meta.manifest)).json();
  assert.equal(man.display, 'standalone');
  assert.equal(man.start_url, './');
  for (const i of man.icons) assert.equal((await page.request.get(new URL(i.src, meta.manifest).href)).status(), 200);
  await context.close();
});
