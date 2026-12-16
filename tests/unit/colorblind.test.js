import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE, COLORBLIND_PALETTE, paletteFor } from '../../web/engine/rules.js';
import { defaultSave, normalizeSave, makeBackupCode, readBackupCode } from '../../web/engine/save.js';

// Color-vision simulation: Machado, Oliveira & Fernandes (2009), full severity, on linear RGB.
const VISION = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'red-blind (protanopia)': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'green-blind (deuteranopia)': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  'blue-blind (tritanopia)': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const toLinear = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** CIELAB of a color as seen with the given vision. */
function seen(hex, m) {
  const n = parseInt(hex.slice(1), 16);
  const lin = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(toLinear);
  const [r, g, b] = m.map((row) => Math.min(1, Math.max(0, row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2])));
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
/** The closest two colors of a palette (CIELAB distance) for each kind of vision. */
function closest(palette) {
  const out = {};
  for (const [kind, m] of Object.entries(VISION)) {
    const labs = palette.map((p) => seen(p.hex, m));
    let d = Infinity;
    for (let i = 0; i < labs.length; i++) {
      for (let j = i + 1; j < labs.length; j++) d = Math.min(d, Math.hypot(...labs[i].map((v, k) => v - labs[j][k])));
    }
    out[kind] = d;
  }
  return out;
}

test('R25 the color-blind colors stay clearly different for every kind of color vision', () => {
  const cb = closest(COLORBLIND_PALETTE);
  for (const [kind, d] of Object.entries(cb)) assert.ok(d >= 20, `${kind}: closest pair is ${d.toFixed(1)} apart`);
  // Why the mode exists: with the usual colors, two colors nearly match for green-blind vision.
  const usual = closest(PALETTE);
  assert.ok(usual['green-blind (deuteranopia)'] < 10);
  for (const kind of Object.keys(VISION).slice(1)) assert.ok(cb[kind] > usual[kind] * 1.5, `${kind} improves`);
});

test('R25 color-blind colors are the same eight tiles, only drawn differently', () => {
  assert.equal(COLORBLIND_PALETTE.length, PALETTE.length);
  assert.equal(new Set(COLORBLIND_PALETTE.map((p) => p.hex)).size, PALETTE.length);
  assert.equal(new Set(COLORBLIND_PALETTE.map((p) => p.name)).size, PALETTE.length);
  COLORBLIND_PALETTE.forEach((p, i) => {
    assert.equal(p.id, i);
    assert.equal(p.emoji, PALETTE[i].emoji, 'shared results look the same for everyone');
    assert.match(p.hex, /^#[0-9A-F]{6}$/);
  });
  assert.equal(paletteFor({ colorblind: false }), PALETTE);
  assert.equal(paletteFor({ colorblind: true }), COLORBLIND_PALETTE);
  assert.equal(paletteFor(undefined), PALETTE);
});

test('R25 color-blind mode is off by default, saved, and kept in backup codes', () => {
  assert.equal(defaultSave().settings.colorblind, false);
  assert.equal(normalizeSave({ settings: { colorblind: 'yes' } }).settings.colorblind, false);
  const s = normalizeSave({ level: 9, settings: { sound: true, symbols: false, colorblind: true } });
  assert.equal(s.settings.colorblind, true);
  assert.equal(readBackupCode(makeBackupCode(s)).save.settings.colorblind, true);
  // Saves from before 1.5 load with the mode off.
  assert.equal(normalizeSave({ level: 9, settings: { sound: false, symbols: true } }).settings.colorblind, false);
});
