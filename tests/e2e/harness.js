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

export const CLOUD_API = 'https://firestore.googleapis.com/v1/projects/';
// Matches docs/firestore.rules: these fields, plus an optional 'levels' (R22 scores, from version 1.3).
const FIELDS = ['name', 'level', 'summary', 'backup', 'updated', 'v'];
const OPTIONAL = ['levels'];

/**
 * A stand-in for the family's Firestore database, holding records in memory.
 * It answers the two calls js/cloud.js makes (list players, save a player) and
 * enforces the same rules as docs/firestore.rules: only `code` may read or
 * write, and every field must have the right type and size.
 */
export class FakeCloud {
  constructor(code = 'TESTFAM', projectId = 'test-project') {
    this.code = code;
    this.projectId = projectId;
    this.docs = new Map(); // "family/player" -> fields
    this.offline = false;
    this.calls = [];
    this.writes = 0; // successful saves
  }

  async handle(route) {
    const req = route.request();
    const url = new URL(req.url());
    this.calls.push(`${req.method()} ${url.pathname}`);
    if (this.offline) return route.abort('internetdisconnected');
    const prefix = `/v1/projects/${this.projectId}/databases/(default)/documents/`;
    const path = decodeURIComponent(url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : '');
    const parts = path.split('/');
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PATCH', 'access-control-allow-headers': 'content-type' } });
    if (parts[0] !== 'families' || parts[2] !== 'players') return json(404, { error: { code: 404 } });
    if (parts[1] !== this.code) return json(403, { error: { code: 403, status: 'PERMISSION_DENIED' } });
    const docName = (id) => `projects/${this.projectId}/databases/(default)/documents/families/${parts[1]}/players/${id}`;
    if (req.method() === 'GET' && parts.length === 3) {
      const documents = [...this.docs.entries()].filter(([k]) => k.startsWith(`${parts[1]}/`)).map(([k, fields]) => ({ name: docName(k.split('/')[1]), fields }));
      return json(200, documents.length ? { documents } : {});
    }
    if (req.method() === 'PATCH' && parts.length === 4) {
      const fields = (req.postDataJSON() || {}).fields || {};
      const keys = Object.keys(fields).sort();
      const str = (k, max) => typeof fields[k]?.stringValue === 'string' && fields[k].stringValue.length <= max;
      const int = (k) => /^-?\d+$/.test(String(fields[k]?.integerValue ?? 'x'));
      const ok =
        parts[3].length >= 1 &&
        parts[3].length <= 40 &&
        JSON.stringify(keys.filter((k) => !OPTIONAL.includes(k))) === JSON.stringify([...FIELDS].sort()) &&
        keys.every((k) => FIELDS.includes(k) || OPTIONAL.includes(k)) &&
        (fields.levels === undefined || str('levels', 20000)) &&
        str('name', 20) &&
        fields.name.stringValue.length >= 1 &&
        int('level') &&
        Number(fields.level.integerValue) >= 1 &&
        str('summary', 4000) &&
        str('backup', 60000) &&
        str('updated', 40) &&
        int('v');
      if (!ok) return json(403, { error: { code: 403, status: 'PERMISSION_DENIED' } });
      this.docs.set(`${parts[1]}/${parts[3]}`, fields);
      this.writes++;
      return json(200, { name: docName(parts[3]), fields });
    }
    return json(400, { error: { code: 400 } });
  }

  /** A stored record as plain values (for test checks). */
  record(player) {
    const f = this.docs.get(`${this.code}/${player}`);
    if (!f) return null;
    return { name: f.name.stringValue, level: Number(f.level.integerValue), summary: JSON.parse(f.summary.stringValue), backup: f.backup.stringValue };
  }
}

/**
 * Open a page on a phone-sized context. Collects console errors, page errors
 * and any request that leaves the local server. Family sync is off unless a
 * FakeCloud is passed as `cloud`; the real cloud is never contacted.
 */
export async function openPage(env, { phone = 'iphone13', query = '?test&fast&nosw', permissions = [], init, cloud = null } = {}) {
  const context = await env.browser.newContext({ ...PHONES[phone], permissions });
  const page = await context.newPage();
  const config = `export const CLOUD = Object.freeze({ projectId: ${JSON.stringify(cloud ? cloud.projectId : '')}, apiKey: '' });`;
  await page.route('**/cloud-config.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: config }));
  if (cloud) await page.route(`${CLOUD_API}**`, (route) => cloud.handle(route));
  const problems = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // A cloud request blocked by "no internet" is expected; the browser logs it.
    const fromCloud = (m.location()?.url || '').startsWith(CLOUD_API);
    if (cloud && fromCloud && m.text().includes('ERR_INTERNET_DISCONNECTED')) return;
    problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    const toFake = cloud && r.url().startsWith(`${CLOUD_API}${cloud.projectId}/`);
    if (!r.url().startsWith(env.base) && !r.url().startsWith('data:') && !toFake) problems.push(`external request: ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    // An expected "no internet": the fake cloud only fails this way while offline.
    if (cloud && r.url().startsWith(CLOUD_API) && (r.failure()?.errorText || '').includes('ERR_INTERNET_DISCONNECTED')) return;
    problems.push(`failed request: ${r.url()}`);
  });
  if (init) await page.addInitScript(init);
  await page.goto(env.base + query);
  await page.waitForSelector('#play-btn');
  return { context, page, problems };
}

/** A returning player who has already read the frozen-stack and locked-space explanations. */
export const SEEN_TIPS = Object.freeze({ frozen: true, locks: true });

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
