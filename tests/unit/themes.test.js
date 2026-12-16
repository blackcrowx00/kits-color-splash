import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, THEME_LEVELS, BOARD_IDS, themeFor, themeIndex, themeRange } from '../../web/engine/themes.js';
import { SHAPES } from '../../web/engine/shapes.js';
import { levelName } from '../../web/engine/levels.js';
import { LEVELS } from '../../web/data/levels.js';
import { THEME_STYLE, luminance, chipColor } from '../../web/js/themes.js';

const ORDER = ['tropical', 'arctic', 'space', 'arcade', 'japan', 'lantern', 'oldtown', 'west', 'city', 'ocean'];

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function hex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
/** An rgba() color laid over a #rrggbb color, as a #rrggbb color. */
function over(rgba, base) {
  const [r, g, b, a] = rgba.match(/[\d.]+/g).map(Number);
  const n = parseInt(base.slice(1), 16);
  const mix = (top, bottom) => top * a + bottom * (1 - a);
  return hex(mix(r, (n >> 16) & 255), mix(g, (n >> 8) & 255), mix(b, n & 255));
}

test('R24 there are ten worlds in the agreed order, each with its own look', () => {
  assert.equal(THEME_LEVELS, 50);
  assert.deepEqual(THEMES.map((t) => t.id), ORDER);
  for (const t of THEMES) {
    assert.ok(t.name && t.welcome && t.emoji, t.id);
    assert.ok(THEME_STYLE[t.id], `${t.id} has colors`);
    assert.ok(t.adjectives.length >= 12, `${t.id} has enough name words`);
    assert.equal(new Set(t.adjectives).size, t.adjectives.length, `${t.id} words are unique`);
  }
});

test('R24 every world names every board shape', () => {
  assert.deepEqual([...BOARD_IDS].sort(), Object.keys(SHAPES).concat('coral-reef').filter((v, i, a) => a.indexOf(v) === i).sort());
  for (const t of THEMES) {
    assert.deepEqual(Object.keys(t.boards).sort(), [...BOARD_IDS].sort(), t.id);
    for (const name of Object.values(t.boards)) assert.ok(name.length > 0 && name.length <= 16, name);
  }
});

test('R24 the world changes every 50 levels and repeats after level 500', () => {
  const cases = [[1, 'tropical'], [50, 'tropical'], [51, 'arctic'], [100, 'arctic'], [101, 'space'],
    [151, 'arcade'], [201, 'japan'], [251, 'lantern'], [301, 'oldtown'], [351, 'west'], [401, 'city'],
    [451, 'ocean'], [500, 'ocean'], [501, 'tropical'], [551, 'arctic'], [1000, 'ocean'], [1001, 'tropical']];
  for (const [n, id] of cases) assert.equal(themeFor(n).id, id, `level ${n}`);
  assert.equal(themeIndex(0), 0);
  assert.deepEqual(themeRange(1), { from: 1, to: 50 });
  assert.deepEqual(themeRange(77), { from: 51, to: 100 });
  assert.deepEqual(themeRange(523), { from: 501, to: 550 });
});

test('R24 level names come from the level\'s world, and levels 1-50 keep their names', () => {
  for (const lv of LEVELS) {
    const t = themeFor(lv.n);
    assert.equal(lv.name, levelName(lv.n, lv.shape.id), `level ${lv.n} data is current`);
    const board = t.boards[lv.shape.id];
    assert.ok(lv.name.endsWith(board), `level ${lv.n} "${lv.name}" uses the ${t.id} board name "${board}"`);
  }
  // The tropical names players already know.
  assert.equal(levelName(1, 'lagoon').endsWith('Lagoon'), true);
  const arctic = LEVELS.filter((lv) => themeFor(lv.n).id === 'arctic');
  assert.ok(arctic.every((lv) => !lv.name.includes('Palm') && !lv.name.includes('Lagoon')));
});

test('R24 text on every world is easy to read', () => {
  for (const id of ORDER) {
    const st = THEME_STYLE[id];
    // Small text (stats, goal) sits on a soft pill over the picture.
    for (const [stop] of st.bg) {
      const pill = over(chipColor(id), stop);
      assert.ok(contrast(st.onBg, pill) >= 4.5, `${id}: small text on ${stop} is ${contrast(st.onBg, pill).toFixed(2)}:1`);
    }
    // Level titles have an outline in the shadow color.
    assert.ok(contrast(st.title, st.titleShadow) >= 4.5, `${id}: title outline ${contrast(st.title, st.titleShadow).toFixed(2)}:1`);
    // Empty board spaces stand out from their outline.
    assert.ok(contrast(st.cell, st.cellStroke) >= 1.3, `${id}: board outline`);
  }
});

