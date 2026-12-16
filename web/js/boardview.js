// Draws the board, the stacks, the drop preview and the animations.

import { el, shade, symbolPath } from './art.js';
import { hexToPixel } from '../engine/hex.js';
import { topRun } from '../engine/engine.js';
import { PALETTE } from '../engine/rules.js';

/** The tile colors being drawn (R25: the color-blind set when that mode is on). */
let palette = PALETTE;
export function setPalette(p) {
  palette = p;
}

export const S = 10; // hex radius in board units
const TILE = 2.4; // tile thickness
const FACE = S * 0.9; // tile face radius

function hexPoints(x, y, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(x + r * Math.cos(a)).toFixed(2)},${(y + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function sidePoints(x, y, r, t) {
  // The three lower edges of the hex, pushed down by t: the visible side band.
  const c = (deg, dy) => {
    const a = (Math.PI / 180) * deg;
    return `${(x + r * Math.cos(a)).toFixed(2)},${(y + r * Math.sin(a) + dy).toFixed(2)}`;
  };
  return [c(-30, 0), c(30, 0), c(90, 0), c(150, 0), c(210, 0), c(210, t), c(150, t), c(90, t), c(30, t), c(-30, t)].join(' ');
}

/** Height step between tiles for a stack of this size (tall stacks squeeze). */
export function tileStep(len) {
  return len > 10 ? Math.max(1.2, 24 / len) : TILE;
}

/** Ice over a frozen stack (R20): a frosty shell and a badge with the layers left. */
export function drawIce(parent, x, y, len, layers) {
  const g = el('g', { class: 'ice', 'data-ice': layers }, parent);
  const step = tileStep(len);
  const topY = y - (len - 1) * step;
  const h = (len - 1) * step + TILE + 0.6;
  // Shell: the top face plus the full side, tinted icy blue.
  el('polygon', { points: sidePoints(x, topY, FACE + 0.6, h), class: 'ice-side' }, g);
  el('polygon', { points: hexPoints(x, topY, FACE + 0.6), class: 'ice-top' }, g);
  // A few frost streaks.
  el('path', { d: `M ${x - 5} ${topY - 2} l 3 2.4 M ${x + 2.5} ${topY - 4.5} l 2.6 2 M ${x - 1} ${topY + 3.5} l 3.2 1.8`, class: 'ice-streak' }, g);
  // Badge: snowflake and layers left.
  const bx = x + FACE * 0.62;
  const by = topY - FACE * 0.62;
  el('circle', { cx: bx, cy: by, r: 4.1, class: 'ice-badge' }, g);
  const flake = el('g', { class: 'ice-flake', transform: `translate(${(bx - 1.5).toFixed(2)} ${by.toFixed(2)})` }, g);
  for (const a of [0, 60, 120]) el('line', { x1: 0, y1: -2, x2: 0, y2: 2, transform: `rotate(${a})` }, flake);
  const t = el('text', { x: bx + 1.9, y: by + 1.7, class: 'ice-num' }, g);
  t.textContent = String(layers);
  return g;
}

/** A locked space (R21): a padlock and the tiles needed to open it. */
export function drawLock(parent, x, y, need) {
  const g = el('g', { class: 'lock', 'data-lock': need }, parent);
  el('polygon', { points: hexPoints(x, y, S * 0.93), class: 'lock-cell' }, g);
  el('path', { d: `M ${x - 2.6} ${y - 2.2} v -1.6 a 2.6 2.6 0 0 1 5.2 0 v 1.6`, class: 'lock-shackle' }, g);
  el('rect', { x: x - 3.6, y: y - 2.4, width: 7.2, height: 5.4, rx: 1.2, class: 'lock-body' }, g);
  const t = el('text', { x, y: y + 8.2, class: 'lock-num' }, g);
  t.textContent = String(need);
  return g;
}

/** Draw a stack (bottom -> top) with its base centered at (x, y). */
export function drawStack(parent, stack, x, y, { symbols = false, label = true } = {}) {
  const g = el('g', {}, parent);
  const step = tileStep(stack.length);
  stack.forEach((c, k) => {
    const color = palette[c].hex;
    const ty = y - k * step;
    el('polygon', { points: sidePoints(x, ty, FACE, step + 0.6), fill: shade(color, -0.32), stroke: shade(color, -0.5), 'stroke-width': 0.35 }, g);
    el('polygon', { points: hexPoints(x, ty, FACE), fill: color, stroke: shade(color, 0.3), 'stroke-width': 0.7 }, g);
  });
  if (label && stack.length) {
    const topY = y - (stack.length - 1) * step;
    const n = topRun(stack);
    const c = stack[stack.length - 1];
    if (symbols) {
      el('path', {
        d: symbolPath(c, 2.6),
        transform: `translate(${x} ${(topY - 2.4).toFixed(2)})`,
        fill: '#fff',
        stroke: 'rgba(0,0,0,0.45)',
        'stroke-width': 0.6,
        'fill-rule': 'evenodd',
      }, g);
      const t = el('text', { x, y: (topY + 6).toFixed(2), class: 'stack-num small' }, g);
      t.textContent = String(n);
    } else {
      const t = el('text', { x, y: (topY + 2.6).toFixed(2), class: 'stack-num' }, g);
      t.textContent = String(n);
    }
  }
  return g;
}

const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outBack: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};

export class BoardView {
  constructor(svg, { fast = false } = {}) {
    this.svg = svg;
    this.fast = fast;
    this.symbols = false;
    this.sound = null;
    this.onCombo = null;
  }

  tween(ms, fn, easing = ease.outCubic) {
    if (this.fast || ms <= 0) {
      fn(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        fn(easing(t));
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  wait(ms) {
    if (this.fast) return Promise.resolve();
    return new Promise((r) => setTimeout(r, ms));
  }

  /** Set up the board for a new game state (shape, cells, layers). */
  setLevel(state) {
    const svg = this.svg;
    svg.replaceChildren();
    this.centers = state.cells.map(([q, r]) => hexToPixel(q, r, S));
    const xs = this.centers.map((p) => p.x);
    const ys = this.centers.map((p) => p.y);
    const minX = Math.min(...xs) - S * 1.0;
    const maxX = Math.max(...xs) + S * 1.0;
    const minY = Math.min(...ys) - S * 2.0;
    const maxY = Math.max(...ys) + S * 1.35;
    svg.setAttribute('viewBox', `${minX.toFixed(1)} ${minY.toFixed(1)} ${(maxX - minX).toFixed(1)} ${(maxY - minY).toFixed(1)}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    // Draw order: rows from back (top) to front (bottom).
    this.order = state.cells.map((_, i) => i).sort((a, b) => this.centers[a].y - this.centers[b].y || this.centers[a].x - this.centers[b].x);

    const island = el('g', { class: 'island' }, svg);
    for (const p of this.centers) el('polygon', { points: hexPoints(p.x, p.y + 2.2, S * 1.12), fill: '#d8b86e' }, island);
    for (const p of this.centers) el('polygon', { points: hexPoints(p.x, p.y, S * 1.12), fill: '#f3dca0' }, island);

    this.cellLayer = el('g', { class: 'cells' }, svg);
    this.cellEls = this.centers.map((p, i) => {
      const poly = el('polygon', { points: hexPoints(p.x, p.y, S * 0.93), class: 'cell', 'data-cell': i }, this.cellLayer);
      return poly;
    });
    this.stackLayer = el('g', { class: 'stacks' }, svg);
    this.previewLayer = el('g', { class: 'preview', 'pointer-events': 'none' }, svg);
    this.fxLayer = el('g', { class: 'fx', 'pointer-events': 'none' }, svg);
    this.stackEls = new Array(state.cells.length).fill(null);
    this.ice = null;
    this.locks = null;
  }

  /** Draw every stack, the ice on frozen stacks and the locked spaces. */
  render(board, ice = this.ice, locks = this.locks) {
    this.ice = ice || board.map(() => 0);
    this.locks = locks || board.map(() => 0);
    this.stackLayer.replaceChildren();
    this.stackEls = new Array(board.length).fill(null);
    for (const i of this.order) {
      const p = this.centers[i];
      if (!board[i].length) {
        if (this.locks[i]) drawLock(this.stackLayer, p.x, p.y, this.locks[i]).setAttribute('data-locked', i);
        continue;
      }
      const g = drawStack(this.stackLayer, board[i], p.x, p.y, { symbols: this.symbols });
      g.setAttribute('data-stack', i);
      if (this.ice[i]) drawIce(g, p.x, p.y, board[i].length, this.ice[i]);
      this.stackEls[i] = g;
    }
    this.board = board;
    this.cellEls.forEach((c, i) => {
      c.classList.toggle('filled', board[i].length > 0);
      c.classList.toggle('locked', !board[i].length && this.locks[i] > 0);
    });
  }

  /** True if a stack can be placed on cell i (empty and not locked). */
  isOpen(i) {
    return i >= 0 && !this.board[i].length && !this.locks[i];
  }

  setDropTargets(on) {
    this.cellEls.forEach((c, i) => c.classList.toggle('target', on && this.isOpen(i)));
  }

  setHover(cell) {
    this.cellEls.forEach((c, i) => c.classList.toggle('hover', i === cell));
  }

  /** Index of the empty-or-not cell under a screen point, or -1. */
  cellAt(clientX, clientY) {
    const ctm = this.svg.getScreenCTM();
    if (!ctm) return -1;
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    let best = -1;
    let bestD = S * 0.98;
    this.centers.forEach((p, i) => {
      const d = Math.hypot(p.x - pt.x, p.y - pt.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** Screen pixels per board unit. */
  pixelScale() {
    const ctm = this.svg.getScreenCTM();
    return ctm ? ctm.a : 1;
  }

  clearPreview() {
    this.previewLayer.replaceChildren();
  }

  /** Show what placing `stack` on `cell` will do, from the engine's events. */
  showPreview(cell, stack, events) {
    this.clearPreview();
    const p = this.centers[cell];
    const ghost = drawStack(this.previewLayer, stack, p.x, p.y, { symbols: this.symbols });
    ghost.setAttribute('opacity', '0.6');
    if (!events) return;
    const touched = new Set();
    for (const e of events) if (e.type === 'move') touched.add(e.from).add(e.to);
    for (const i of touched) {
      const c = this.centers[i];
      el('polygon', { points: hexPoints(c.x, c.y, S * 0.98), class: 'pv-move' }, this.previewLayer);
    }
    const clears = new Map();
    for (const e of events) if (e.type === 'clear') clears.set(e.cell, (clears.get(e.cell) || 0) + e.count);
    for (const [i, n] of clears) {
      const c = this.centers[i];
      el('polygon', { points: hexPoints(c.x, c.y, S * 1.02), class: 'pv-clear' }, this.previewLayer);
      const t = el('text', { x: c.x, y: c.y - S * 1.3, class: 'pv-plus' }, this.previewLayer);
      t.textContent = `+${n}`;
    }
  }


  /** Animate a move's events, starting from board `start` (and its ice and locks). */
  async play(events, start, startIce, startLocks) {
    const display = start.map((s) => s.slice());
    this.ice = (startIce || start.map(() => 0)).slice();
    this.locks = (startLocks || start.map(() => 0)).slice();
    for (const e of events) {
      if (e.type === 'place') {
        display[e.cell] = e.stack.slice();
        this.render(display);
        this.sound?.play('place');
        const g = this.stackEls[e.cell];
        await this.tween(170, (t) => g.setAttribute('transform', `translate(0 ${(-14 * (1 - t)).toFixed(2)})`), ease.outBack);
      } else if (e.type === 'move') {
        const src = display[e.from];
        const base = src.length - e.count;
        display[e.from] = src.slice(0, base);
        this.render(display);
        const destLen = display[e.to].length;
        const a = this.centers[e.from];
        const b = this.centers[e.to];
        const stepA = tileStep(src.length);
        const stepB = tileStep(destLen + e.count);
        const flyers = [];
        for (let k = 0; k < e.count; k++) {
          const g = drawStack(this.fxLayer, [e.color], 0, 0, { label: false });
          flyers.push({ g, k, y0: a.y - (base + k) * stepA, y1: b.y - (destLen + k) * stepB });
        }
        this.sound?.play('slide', e.count);
        const stagger = Math.min(28, 160 / e.count);
        const dur = 230;
        await this.tween(dur + stagger * (e.count - 1), (t) => {
          const total = dur + stagger * (e.count - 1);
          for (const f of flyers) {
            const local = Math.max(0, Math.min(1, (t * total - f.k * stagger) / dur));
            const u = ease.inOut(local);
            const x = a.x + (b.x - a.x) * u;
            const y = f.y0 + (f.y1 - f.y0) * u - Math.sin(Math.PI * u) * S * 1.1;
            f.g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
          }
        }, (t) => t);
        for (const f of flyers) f.g.remove();
        for (let k = 0; k < e.count; k++) display[e.to].push(e.color);
        this.render(display);
      } else if (e.type === 'clear') {
        const st = display[e.cell];
        const top = { x: this.centers[e.cell].x, y: this.centers[e.cell].y - (st.length - 1) * tileStep(st.length) };
        display[e.cell] = st.slice(0, st.length - e.count);
        this.render(display);
        this.sound?.play('clear', e.wave);
        this.burst(top.x, top.y, palette[e.color].hex, e.count);
        await this.wait(260);
      } else if (e.type === 'thaw') {
        this.ice[e.cell] = e.left;
        this.render(display);
        this.sound?.play('thaw');
        const p = this.centers[e.cell];
        const st = display[e.cell];
        this.burst(p.x, p.y - (st.length - 1) * tileStep(st.length), '#bfeaff', 0, { text: e.left ? `❄${e.left}` : 'Thawed!' });
        await this.wait(e.left ? 220 : 320);
      } else if (e.type === 'unlock') {
        this.locks[e.cell] = 0;
        this.render(display);
        this.sound?.play('unlock');
        const p = this.centers[e.cell];
        this.burst(p.x, p.y, '#ffc928', 0, { text: 'Open!' });
        await this.wait(260);
      } else if (e.type === 'combo' && e.waves >= 2) {
        this.onCombo?.(e.waves);
      }
    }
    return display;
  }

  /** Splash particles and a floating "+N" (or other text). Does not block. */
  burst(x, y, color, count, { text = `+${count}` } = {}) {
    if (this.fast) return;
    const g = el('g', {}, this.fxLayer);
    const parts = [];
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + (i % 2) * 0.2;
      const r = i % 3 === 0 ? 2.2 : 1.5;
      const c = el('circle', { r, fill: i % 4 === 0 ? '#ffffff' : color }, g);
      parts.push({ c, a, d: S * (1.4 + (i % 3) * 0.5) });
    }
    const ring = el('circle', { cx: x, cy: y, r: 2, fill: 'none', stroke: color, 'stroke-width': 1.6 }, g);
    const txt = el('text', { x, y, class: 'fx-plus' }, g);
    txt.textContent = text;
    this.tween(650, (t) => {
      for (const p of parts) {
        p.c.setAttribute('cx', (x + Math.cos(p.a) * p.d * t).toFixed(2));
        p.c.setAttribute('cy', (y + Math.sin(p.a) * p.d * t + 4 * t * t).toFixed(2));
        p.c.setAttribute('opacity', (1 - t).toFixed(2));
      }
      ring.setAttribute('r', (2 + S * 1.6 * t).toFixed(2));
      ring.setAttribute('opacity', (1 - t).toFixed(2));
      txt.setAttribute('y', (y - S * 1.6 * t).toFixed(2));
      txt.setAttribute('opacity', (t < 0.7 ? 1 : (1 - t) / 0.3).toFixed(2));
    }).then(() => g.remove());
  }
}
