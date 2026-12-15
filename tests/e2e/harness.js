// Shared setup for browser tests: a local server and Chromium emulating a phone.
import { chromium, devices } from 'playwright';
import { startServer } from '../../tools/serve.js';

export const PHONES = {
  iphone13: { ...devices['iPhone 13'], deviceScaleFactor: 1 },
  // iPhone SE (2nd/3rd gen) size, the smallest current iPhone screen.
  iphoneSE: { ...devices['iPhone 13'], viewport: { width: 375, height: 667 }, screen: { width: 375, height: 667 }, deviceScaleFactor: 1 },
};

export async function setup() {
  const server = await startServer(0, '127.0.0.1');
  const port = server.address().port;
  const browser = await chromium.launch();
  return {
    base: `http://127.0.0.1:${port}/`,
    browser,
    async close() {
      await browser.close();
      await new Promise((r) => server.close(r));
    },
  };
}

/**
 * Open a page on a phone-sized context. Collects console errors, page errors
 * and any request that leaves the local server.
 */
export async function openPage(env, { phone = 'iphone13', query = '?test&fast&nosw', permissions = [], init } = {}) {
  const context = await env.browser.newContext({ ...PHONES[phone], permissions });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    if (!r.url().startsWith(env.base) && !r.url().startsWith('data:')) problems.push(`external request: ${r.url()}`);
  });
  page.on('requestfailed', (r) => problems.push(`failed request: ${r.url()}`));
  if (init) await page.addInitScript(init);
  await page.goto(env.base + query);
  await page.waitForSelector('#play-btn');
  return { context, page, problems };
}

/** Put a save in place before the app loads (then reload). */
export async function setSave(page, patch) {
  await page.evaluate((p) => {
    const key = 'kits-color-splash/save';
    const s = JSON.parse(localStorage.getItem(key) || 'null') || { v: 1, level: 1, attempt: 0, stats: {}, settings: {}, daily: {} };
    Object.assign(s, p);
    localStorage.setItem(key, JSON.stringify(s));
  }, patch);
  await page.reload();
  await page.waitForSelector('#play-btn');
}

/** The bot's next move for the game on screen. */
export async function botMove(page) {
  return page.evaluate(async () => {
    const { chooseMove } = await import('./engine/bot.js');
    return chooseMove(window.__kcs.state);
  });
}

/** Screen center of board cell i. */
export async function cellCenter(page, i) {
  const box = await page.locator(`#board [data-cell="${i}"]`).boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Place by tapping a tray stack, then tapping a board cell (the tap-tap way). */
export async function tapPlace(page, slot, cell) {
  await page.locator(`.tray-slot[data-slot="${slot}"]`).click();
  const c = await cellCenter(page, cell);
  await page.mouse.click(c.x, c.y);
  await page.waitForFunction(() => !window.__kcs.busy);
}

export async function waitIdle(page) {
  await page.waitForFunction(() => !window.__kcs.busy);
}

export async function startLevel(page) {
  await page.click('#play-btn');
  if (await page.locator('#howto-ok').count()) await page.click('#howto-ok');
}
