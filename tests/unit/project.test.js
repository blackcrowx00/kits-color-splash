// Project-wide checks: offline-only, pure engine, complete offline cache,
// matching versions, and every rule in docs/RULES.md has a test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = join(ROOT, 'web');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const webFiles = walk(WEB).map((p) => relative(WEB, p).split('\\').join('/'));
const textFiles = webFiles.filter((f) => /\.(js|html|css|svg|webmanifest|json)$/.test(f));

// The one web address the game may use: the family's cloud database, and only
// from js/cloud.js (family sync is optional; the game itself never needs it).
const CLOUD_API = 'https://firestore.googleapis.com/v1/projects/';

test('offline only: no web addresses in the game files (SVG namespace and the family cloud in js/cloud.js excepted)', () => {
  const bad = [];
  for (const f of textFiles) {
    let text = readFileSync(join(WEB, f), 'utf8').replaceAll('http://www.w3.org/2000/svg', '');
    if (f === 'js/cloud.js') {
      assert.equal(text.split(CLOUD_API).length - 1, 1, 'js/cloud.js names the cloud address exactly once');
      text = text.replaceAll(CLOUD_API, '');
    }
    const m = text.match(/https?:\/\/[^\s'"`)]+/g);
    if (m) bad.push(`${f}: ${m.join(', ')}`);
  }
  assert.deepEqual(bad, []);
});

test('the engine is pure: no randomness, clock, timers, network, storage or page access', () => {
  const banned = [/Math\.random/, /\bDate\b/, /setTimeout|setInterval|requestAnimationFrame/, /\bfetch\(/, /localStorage|sessionStorage/, /\bwindow\b|\bdocument\b|\bnavigator\b/, /from ['"]node:/, /import\(['"](?!\.)/, /from ['"](?!\.)/];
  const bad = [];
  for (const f of webFiles.filter((f) => f.startsWith('engine/') || f.startsWith('data/'))) {
    const text = readFileSync(join(WEB, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const re of banned) if (re.test(text)) bad.push(`${f}: ${re}`);
  }
  assert.deepEqual(bad, []);
});

test('every relative import ends in .js (so it runs unchanged in Safari)', () => {
  const bad = [];
  for (const f of webFiles.filter((f) => f.endsWith('.js'))) {
    const text = readFileSync(join(WEB, f), 'utf8');
    for (const m of text.matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)) if (!m[1].endsWith('.js')) bad.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual(bad, []);
});

test('the offline cache (sw.js) lists every game file, and only real files', () => {
  const sw = readFileSync(join(WEB, 'sw.js'), 'utf8');
  const list = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  const expected = webFiles.filter((f) => f !== 'sw.js').sort();
  assert.deepEqual(list.filter((f) => f !== './').sort(), expected);
  assert.ok(list.includes('./'));
});

test('sw.js and version.js carry the same version', async () => {
  const sw = readFileSync(join(WEB, 'sw.js'), 'utf8');
  const { VERSION } = await import('../../web/version.js');
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(sw.match(/const VERSION = '([^']+)'/)[1], VERSION);
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, VERSION);
});

test('every file the page links to exists', () => {
  const html = readFileSync(join(WEB, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 5);
  for (const r of refs) assert.ok(webFiles.includes(r), `missing ${r}`);
});

test('every rule in docs/RULES.md is named by at least one test', () => {
  const rules = readFileSync(join(ROOT, 'docs', 'RULES.md'), 'utf8');
  const ids = [...new Set([...rules.matchAll(/\*\*(R\d+)\b/g)].map((m) => m[1]))];
  assert.ok(ids.length >= 19);
  const testText = walk(join(ROOT, 'tests'))
    .filter((p) => p.endsWith('.test.js'))
    .map((p) => readFileSync(p, 'utf8'))
    .join('\n');
  const names = [...testText.matchAll(/test\(\s*['"`]([^'"`]+)['"`]/g)].map((m) => m[1]);
  const missing = ids.filter((id) => !names.some((n) => new RegExp(`\\b${id}\\b`).test(n)));
  assert.deepEqual(missing, []);
});
