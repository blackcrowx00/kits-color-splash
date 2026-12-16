// Theme looks (R24): colors and background art for each world in
// web/engine/themes.js. Everything is drawn in code (no image files), and the
// tile colors never change. The busy parts of each picture sit in the corners
// and along the top and bottom, so the board in the middle stays calm.

import { el, shade } from './art.js';

/**
 * Colors per theme.
 * bg: background stops [color, percent] from top to bottom.
 * onBg: text drawn straight on the background (goal text, home stats).
 * title / titleShadow: the level title in the game's top bar.
 * cell / cellStroke: empty board spaces. tray: the strip behind offered stacks.
 */
export const THEME_STYLE = {
  tropical: {
    bg: [['#38c6d9', 0], ['#7fe0e6', 38], ['#c9f4ea', 62], ['#fff0c4', 100]],
    onBg: '#23324a', title: '#ffffff', titleShadow: '#0b5566',
    cell: '#fff7e0', cellStroke: '#e8cf96', tray: 'rgba(255, 255, 255, 0.55)', bar: '#38c6d9',
  },
  arctic: {
    bg: [['#9cd3f2', 0], ['#cbeafb', 40], ['#e9f7ff', 70], ['#ffffff', 100]],
    onBg: '#1d3557', title: '#163a63', titleShadow: '#ffffff',
    cell: '#f6fcff', cellStroke: '#9fc8e3', tray: 'rgba(255, 255, 255, 0.6)', bar: '#9cd3f2',
  },
  space: {
    bg: [['#0b1026', 0], ['#1b1f4b', 40], ['#2c2461', 75], ['#3a2c6a', 100]],
    onBg: '#f2f4ff', title: '#ffffff', titleShadow: '#000000',
    cell: '#eceeff', cellStroke: '#9aa3e0', tray: 'rgba(255, 255, 255, 0.18)', bar: '#0b1026',
  },
  arcade: {
    bg: [['#14072a', 0], ['#2a0c4d', 45], ['#45105e', 80], ['#5a1468', 100]],
    onBg: '#fdf0ff', title: '#ffe86b', titleShadow: '#2a0050',
    cell: '#f7eeff', cellStroke: '#c58cf0', tray: 'rgba(255, 255, 255, 0.16)', bar: '#14072a',
  },
  japan: {
    bg: [['#ffd6e0', 0], ['#ffeaf0', 40], ['#fff6ee', 70], ['#eef3df', 100]],
    onBg: '#3d2a3a', title: '#8e1f3f', titleShadow: '#ffffff',
    cell: '#fffaf4', cellStroke: '#e6c3b4', tray: 'rgba(255, 255, 255, 0.6)', bar: '#ffd6e0',
  },
  lantern: {
    bg: [['#160d33', 0], ['#2f1442', 45], ['#4a1835', 80], ['#2a0f22', 100]],
    onBg: '#fff2dc', title: '#ffd66b', titleShadow: '#000000',
    cell: '#fff5e6', cellStroke: '#e3b27a', tray: 'rgba(255, 220, 170, 0.18)', bar: '#160d33',
  },
  oldtown: {
    bg: [['#8ccbf2', 0], ['#bfe4fa', 40], ['#fbeccf', 75], ['#f3dcb4', 100]],
    onBg: '#2b2540', title: '#1f3a5f', titleShadow: '#ffffff',
    cell: '#fffaf0', cellStroke: '#d8c29d', tray: 'rgba(255, 255, 255, 0.55)', bar: '#8ccbf2',
  },
  west: {
    bg: [['#f7a35c', 0], ['#fbc57e', 40], ['#fde2b0', 72], ['#efcf98', 100]],
    onBg: '#3b2414', title: '#5a2a0a', titleShadow: '#ffe9c2',
    cell: '#fff6e6', cellStroke: '#d4a46a', tray: 'rgba(255, 255, 255, 0.5)', bar: '#f7a35c',
  },
  city: {
    bg: [['#121836', 0], ['#262b63', 45], ['#4a3580', 80], ['#221d3c', 100]],
    onBg: '#f4f1ff', title: '#ffffff', titleShadow: '#000000',
    cell: '#f3f1ff', cellStroke: '#a59bd6', tray: 'rgba(255, 255, 255, 0.16)', bar: '#121836',
  },
  ocean: {
    bg: [['#0a6890', 0], ['#09577f', 40], ['#08436b', 75], ['#063454', 100]],
    onBg: '#ffffff', title: '#ffffff', titleShadow: '#02283d',
    cell: '#e8fbff', cellStroke: '#7cc7dc', tray: 'rgba(255, 255, 255, 0.18)', bar: '#0a6890',
  },
};

/** A small repeatable random generator, so every picture is the same each time. */
function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let uid = 0;
const newId = (name) => `${name}-${++uid}`;

// ------------------------------------------------------------------ tropical

function palmLeaf(parent, x, y, angle, scale, color) {
  const g = el('g', { transform: `translate(${x} ${y}) rotate(${angle}) scale(${scale})` }, parent);
  el('path', { d: 'M0 0 C 40 -30, 110 -30, 160 0 C 110 -10, 40 -8, 0 0 Z', fill: color }, g);
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const px = 160 * t;
    const py = -22 * Math.sin(Math.PI * t) + 2;
    el('path', { d: `M${px} ${py} q 6 ${14 + 10 * Math.sin(Math.PI * t)} ${14} ${18 + 8 * Math.sin(Math.PI * t)}`, stroke: color, 'stroke-width': 7, 'stroke-linecap': 'round', fill: 'none' }, g);
    el('path', { d: `M${px} ${py - 2} q 6 ${-14 - 8 * Math.sin(Math.PI * t)} ${16} ${-16 - 6 * Math.sin(Math.PI * t)}`, stroke: color, 'stroke-width': 6, 'stroke-linecap': 'round', fill: 'none' }, g);
  }
  return g;
}

function drawTropical(svg) {
  const sun = el('g', { opacity: 0.9 }, svg);
  el('circle', { cx: 330, cy: 90, r: 46, fill: '#FFE27A' }, sun);
  el('circle', { cx: 330, cy: 90, r: 62, fill: '#FFE27A', opacity: 0.35 }, sun);
  for (let i = 0; i < 3; i++) {
    const y = 640 + i * 46;
    el('path', {
      d: `M0 ${y} q 25 -16 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 V 800 H 0 Z`,
      fill: ['#7FE0E6', '#A6EEE6', '#FFF0C4'][i],
      opacity: 0.55,
    }, svg);
  }
  palmLeaf(svg, -20, 30, 18, 1.05, '#2FA65A');
  palmLeaf(svg, -30, 70, 42, 0.9, '#3CC46B');
  palmLeaf(svg, 420, 760, 200, 0.9, '#2FA65A');
  palmLeaf(svg, 430, 720, 222, 0.75, '#3CC46B');
}

// ------------------------------------------------------------------ arctic

function snowflake(parent, x, y, s, opacity) {
  const g = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})`, opacity: opacity.toFixed(2), stroke: '#ffffff', 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' }, parent);
  for (let a = 0; a < 180; a += 60) {
    const arm = el('g', { transform: `rotate(${a})` }, g);
    el('path', { d: 'M0 -10 V10 M0 -6 l-3 -3 M0 -6 l3 -3 M0 6 l-3 3 M0 6 l3 3' }, arm);
  }
}

function pine(parent, x, base, h, color) {
  const g = el('g', {}, parent);
  el('rect', { x: x - 3, y: base - 10, width: 6, height: 12, fill: '#6b4a32' }, g);
  for (let i = 0; i < 3; i++) {
    const top = base - h + i * h * 0.27;
    const w = h * (0.28 + i * 0.12);
    el('path', { d: `M${x} ${top} L${x + w} ${top + h * 0.42} H${x - w} Z`, fill: color }, g);
    el('path', { d: `M${x} ${top} L${x + w * 0.45} ${top + h * 0.19} Q${x} ${top + h * 0.25} ${x - w * 0.45} ${top + h * 0.19} Z`, fill: '#ffffff' }, g);
  }
}

function drawArctic(svg) {
  // Aurora ribbons across the top.
  [['#7cf5c8', 0.4, 95], ['#6fd3ff', 0.3, 135], ['#b49cff', 0.22, 170]].forEach(([c, o, y]) => {
    el('path', {
      d: `M-20 ${y} C 80 ${y - 60}, 160 ${y + 50}, 240 ${y - 10} S 380 ${y - 70}, 430 ${y - 20} L 430 ${y + 34} C 360 ${y - 16}, 300 ${y + 56}, 220 ${y + 26} S 60 ${y + 8}, -20 ${y + 56} Z`,
      fill: c,
      opacity: o,
    }, svg);
  });
  const r = rand(11);
  for (let i = 0; i < 18; i++) snowflake(svg, r() * 400, 30 + r() * 560, 0.5 + r() * 0.9, 0.55 + r() * 0.4);
  // Snowy hills.
  el('path', { d: 'M-10 640 Q 90 585 200 630 T 410 610 V 800 H -10 Z', fill: '#dff1fb' }, svg);
  el('path', { d: 'M-10 690 Q 120 640 230 685 T 410 670 V 800 H -10 Z', fill: '#ffffff' }, svg);
  // Igloo.
  const ig = el('g', { transform: 'translate(78 700)' }, svg);
  el('path', { d: 'M-52 0 A 52 46 0 0 1 52 0 Z', fill: '#f4fbff', stroke: '#9fc8e3', 'stroke-width': 2 }, ig);
  for (const y of [-14, -28]) el('path', { d: `M${-Math.sqrt(52 * 52 - ((y * 52) / 46) ** 2).toFixed(1)} ${y} H${Math.sqrt(52 * 52 - ((y * 52) / 46) ** 2).toFixed(1)}`, stroke: '#b9d8ec', 'stroke-width': 1.5 }, ig);
  el('path', { d: 'M-14 0 V-12 A 14 14 0 0 1 14 -12 V0 Z', fill: '#3d6d8f' }, ig);
  pine(svg, 318, 705, 92, '#2f6d5a');
  pine(svg, 366, 715, 70, '#3a8068');
  pine(svg, 280, 722, 56, '#3a8068');
}

// ------------------------------------------------------------------ space

function sparkle(parent, x, y, s, color) {
  el('path', { d: `M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`, fill: color }, parent);
}

function drawSpace(svg) {
  const defs = el('defs', {}, svg);
  const glow = (id, color) => {
    const g = el('radialGradient', { id }, defs);
    el('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': 0.55 }, g);
    el('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': 0 }, g);
  };
  const n1 = newId('neb');
  const n2 = newId('neb');
  glow(n1, '#c04fd8');
  glow(n2, '#2fb7c9');
  el('ellipse', { cx: 70, cy: 300, rx: 190, ry: 110, fill: `url(#${n1})` }, svg);
  el('ellipse', { cx: 350, cy: 560, rx: 170, ry: 100, fill: `url(#${n2})` }, svg);
  const r = rand(5);
  for (let i = 0; i < 90; i++) el('circle', { cx: (r() * 400).toFixed(1), cy: (r() * 800).toFixed(1), r: (0.6 + r() * 1.4).toFixed(2), fill: '#ffffff', opacity: (0.35 + r() * 0.65).toFixed(2) }, svg);
  for (let i = 0; i < 9; i++) sparkle(svg, 20 + r() * 360, 20 + r() * 760, 4 + r() * 5, '#fff7c2');
  // Ringed planet.
  const p = el('g', { transform: 'translate(318 128) rotate(-18)' }, svg);
  el('ellipse', { cx: 0, cy: 0, rx: 78, ry: 18, fill: 'none', stroke: '#f6c56b', 'stroke-width': 7, opacity: 0.9 }, p);
  el('circle', { cx: 0, cy: 0, r: 42, fill: '#f08a5d' }, p);
  el('path', { d: 'M-40 -10 Q0 -18 40 -10 M-41 6 Q0 -2 41 6', stroke: '#d9694a', 'stroke-width': 6, fill: 'none', opacity: 0.8 }, p);
  el('path', { d: 'M-78 0 A 78 18 0 0 0 78 0', fill: 'none', stroke: '#f6c56b', 'stroke-width': 7 }, p);
  // Moon.
  el('circle', { cx: 62, cy: 712, r: 48, fill: '#d9dcf0' }, svg);
  for (const [x, y, rr] of [[48, 700, 9], [78, 724, 6], [70, 690, 4], [44, 730, 5]]) el('circle', { cx: x, cy: y, r: rr, fill: '#b9bddb' }, svg);
  // Rocket.
  const k = el('g', { transform: 'translate(335 690) rotate(35)' }, svg);
  el('path', { d: 'M-9 34 Q0 58 9 34 Z', fill: '#ffb347' }, k);
  el('path', { d: 'M-5 34 Q0 48 5 34 Z', fill: '#fff07a' }, k);
  el('path', { d: 'M-16 30 L-16 14 L-8 6 Z M16 30 L16 14 L8 6 Z', fill: '#ff5a7a' }, k);
  el('path', { d: 'M0 -40 C 18 -20, 14 20, 10 34 H-10 C -14 20, -18 -20, 0 -40 Z', fill: '#f4f6ff' }, k);
  el('circle', { cx: 0, cy: -6, r: 6, fill: '#4fc3f7', stroke: '#9aa3e0', 'stroke-width': 2 }, k);
}

// ------------------------------------------------------------------ retro arcade

function pixelArt(parent, x, y, size, rows, color) {
  const g = el('g', { fill: color }, parent);
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (ch === '#') el('rect', { x: x + i * size, y: y + j * size, width: size, height: size }, g);
    });
  });
}

function drawArcade(svg) {
  const r = rand(8);
  for (let i = 0; i < 40; i++) {
    const s = r() < 0.2 ? 4 : 2;
    el('rect', { x: (r() * 400).toFixed(0), y: (r() * 520).toFixed(0), width: s, height: s, fill: '#ffffff', opacity: (0.4 + r() * 0.6).toFixed(2) }, svg);
  }
  // Striped sunset sun on the horizon.
  const defs = el('defs', {}, svg);
  const grad = newId('sun');
  const g = el('linearGradient', { id: grad, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0%', 'stop-color': '#ffe86b' }, g);
  el('stop', { offset: '100%', 'stop-color': '#ff4fa3' }, g);
  const mask = newId('stripes');
  const m = el('mask', { id: mask }, defs);
  el('rect', { x: 0, y: 0, width: 400, height: 800, fill: '#ffffff' }, m);
  for (let i = 0; i < 6; i++) el('rect', { x: 0, y: 560 + i * 13, width: 400, height: 3 + i * 1.3, fill: '#000000' }, m);
  el('circle', { cx: 290, cy: 600, r: 86, fill: `url(#${grad})`, mask: `url(#${mask})` }, svg);
  // Mountains on the horizon, then the neon grid floor.
  el('path', { d: 'M-10 642 L60 590 L110 625 L170 570 L240 630 L300 600 L350 625 L410 585 V 642 Z', fill: '#2b0e55', stroke: '#9b5cff', 'stroke-width': 2 }, svg);
  el('rect', { x: -10, y: 642, width: 420, height: 170, fill: '#1c0838' }, svg);
  const grid = el('g', { stroke: '#ff4fd8', 'stroke-width': 1.6, opacity: 0.75 }, svg);
  for (let i = -10; i <= 10; i++) el('line', { x1: 200, y1: 642, x2: 200 + i * 60, y2: 810 }, grid);
  for (let k = 1; k < 9; k++) {
    const y = 642 + k * k * 2.4;
    el('line', { x1: -10, y1: y.toFixed(1), x2: 410, y2: y.toFixed(1) }, grid);
  }
  el('line', { x1: -10, y1: 642, x2: 410, y2: 642, stroke: '#ff9cf0', 'stroke-width': 2.5 }, svg);
  // Pixel heart, coin and star in the top corner.
  pixelArt(svg, 22, 34, 5, [' ## ## ', '#######', '#######', ' ##### ', '  ###  ', '   #   '], '#ff4f7a');
  pixelArt(svg, 74, 78, 5, ['  ###  ', ' ##### ', '### ###', '### ###', '### ###', ' ##### ', '  ###  '], '#ffd23f');
  pixelArt(svg, 340, 300, 4, ['   #   ', '   #   ', '#######', ' ##### ', '  ###  ', ' ## ## ', '#     #'], '#6ff7ff');
}

// ------------------------------------------------------------------ japanese garden

function blossom(parent, x, y, s) {
  const g = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})` }, parent);
  for (let i = 0; i < 5; i++) el('ellipse', { cx: 0, cy: -6, rx: 4.6, ry: 6.4, fill: '#ffb7cb', transform: `rotate(${i * 72})` }, g);
  el('circle', { r: 2.6, fill: '#ff6f91' }, g);
}

function drawJapan(svg) {
  el('circle', { cx: 312, cy: 150, r: 54, fill: '#ff7a7a', opacity: 0.45 }, svg);
  // Mountain with a snowy cap.
  el('path', { d: 'M-30 700 L150 520 Q175 500 200 520 L430 720 V 800 H -30 Z', fill: '#b8a6d8', opacity: 0.6 }, svg);
  el('path', { d: 'M126 544 L150 520 Q175 500 200 520 L226 545 L210 552 L196 540 L180 556 L164 542 L146 556 Z', fill: '#ffffff' }, svg);
  // Hills and a pond.
  el('path', { d: 'M-10 690 Q 100 650 210 690 T 410 680 V 800 H -10 Z', fill: '#cfe5bf' }, svg);
  el('ellipse', { cx: 300, cy: 748, rx: 120, ry: 26, fill: '#9fd3e0' }, svg);
  // Red arched bridge.
  const b = el('g', { stroke: '#d9363e', 'stroke-linecap': 'round', fill: 'none' }, svg);
  el('path', { d: 'M196 744 Q300 676 404 744', 'stroke-width': 9 }, b);
  el('path', { d: 'M204 722 Q300 660 396 722', 'stroke-width': 4 }, b);
  for (const x of [226, 263, 300, 337, 374]) {
    const yTop = 722 - 62 * (1 - ((x - 300) / 96) ** 2);
    const yDeck = 744 - 68 * (1 - ((x - 300) / 104) ** 2);
    el('line', { x1: x, y1: yTop.toFixed(1), x2: x, y2: yDeck.toFixed(1), 'stroke-width': 3 }, b);
  }
  // Cherry branch from the top-left corner.
  const br = el('g', { stroke: '#6b4334', 'stroke-linecap': 'round', fill: 'none' }, svg);
  el('path', { d: 'M-10 52 C 50 70, 110 40, 200 74', 'stroke-width': 8 }, br);
  el('path', { d: 'M80 58 C 100 90, 120 100, 150 112', 'stroke-width': 5 }, br);
  el('path', { d: 'M140 62 C 160 40, 180 34, 214 30', 'stroke-width': 4 }, br);
  const r = rand(21);
  const spots = [[20, 60], [46, 66], [70, 58], [96, 76], [118, 96], [146, 110], [160, 66], [186, 70], [206, 76], [170, 42], [200, 32], [130, 52], [104, 50], [36, 52]];
  for (const [x, y] of spots) blossom(svg, x + r() * 6 - 3, y + r() * 6 - 3, 0.9 + r() * 0.6);
  // Falling petals.
  for (let i = 0; i < 18; i++) {
    const cx = (r() * 400).toFixed(1);
    const cy = (120 + r() * 520).toFixed(1);
    el('ellipse', { cx, cy, rx: 3.4, ry: 2, fill: '#ffb7cb', opacity: (0.6 + r() * 0.4).toFixed(2), transform: `rotate(${(r() * 180).toFixed(0)} ${cx} ${cy})` }, svg);
  }
}

// ------------------------------------------------------------------ lantern festival

function lantern(parent, x, y, s) {
  const g = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})` }, parent);
  el('circle', { r: 30, fill: '#ff9b4a', opacity: 0.22 }, g);
  el('line', { x1: 0, y1: -30, x2: 0, y2: -20, stroke: '#ffd27a', 'stroke-width': 1.5 }, g);
  el('rect', { x: -9, y: -22, width: 18, height: 5, rx: 1.5, fill: '#f2b636' }, g);
  el('ellipse', { cx: 0, cy: 0, rx: 18, ry: 18, fill: '#e8322e' }, g);
  el('path', { d: 'M-9 -16 Q-14 0 -9 16 M0 -18 V18 M9 -16 Q14 0 9 16', stroke: '#b51f22', 'stroke-width': 1.6, fill: 'none' }, g);
  el('rect', { x: -9, y: 16, width: 18, height: 5, rx: 1.5, fill: '#f2b636' }, g);
  el('path', { d: 'M0 21 V34 M-3 21 V31 M3 21 V31', stroke: '#f2b636', 'stroke-width': 1.4 }, g);
}

function eavedRoof(parent, x, top, w, color) {
  el('path', { d: `M${x - 14} ${top + 6} Q${x + 4} ${top + 2} ${x + w * 0.22} ${top - 14} H${x + w * 0.78} Q${x + w - 4} ${top + 2} ${x + w + 14} ${top + 6} Z`, fill: color }, parent);
}

function drawLantern(svg) {
  el('circle', { cx: 318, cy: 128, r: 72, fill: '#ffe9a8', opacity: 0.18 }, svg);
  el('circle', { cx: 318, cy: 128, r: 48, fill: '#ffe9a8' }, svg);
  const r = rand(4);
  for (let i = 0; i < 40; i++) el('circle', { cx: (r() * 400).toFixed(1), cy: (r() * 560).toFixed(1), r: (0.5 + r()).toFixed(2), fill: '#fff2dc', opacity: (0.3 + r() * 0.6).toFixed(2) }, svg);
  // Two strings of lanterns.
  for (const [y0, sag, n, s] of [[30, 90, 6, 0.95], [70, 70, 5, 0.75]]) {
    el('path', { d: `M-10 ${y0} Q200 ${y0 + sag * 2} 410 ${y0}`, stroke: '#ffd27a', 'stroke-width': 1.4, fill: 'none', opacity: 0.8 }, svg);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const x = (1 - t) * (1 - t) * -10 + 2 * (1 - t) * t * 200 + t * t * 410;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
      lantern(svg, x, y + 22 * s, s);
    }
  }
  // Floating sky lanterns.
  for (const [x, y] of [[40, 330], [370, 410], [24, 520]]) {
    el('circle', { cx: x, cy: y, r: 16, fill: '#ffb347', opacity: 0.25 }, svg);
    el('rect', { x: x - 7, y: y - 9, width: 14, height: 18, rx: 5, fill: '#ffb347' }, svg);
  }
  // Rooftops with upturned eaves, and a pagoda.
  const town = el('g', {}, svg);
  const houses = [[-20, 90, 690], [70, 80, 705], [150, 100, 680], [255, 70, 700], [330, 90, 685]];
  for (const [x, w, top] of houses) {
    el('rect', { x, y: top, width: w, height: 820 - top, fill: '#22122e' }, town);
    eavedRoof(town, x, top, w, '#3c1b3c');
    for (let wx = x + 12; wx < x + w - 10; wx += 22) el('rect', { x: wx, y: top + 26, width: 10, height: 14, fill: '#ffb347', opacity: 0.85 }, town);
  }
  const pg = el('g', {}, svg);
  for (let i = 0; i < 4; i++) {
    const w = 64 - i * 12;
    const top = 640 - i * 34;
    el('rect', { x: 52 - w / 2, y: top, width: w, height: 36, fill: '#2b1636' }, pg);
    eavedRoof(pg, 52 - w / 2, top, w, '#4a1f3e');
  }
  el('line', { x1: 52, y1: 538, x2: 52, y2: 515, stroke: '#f2b636', 'stroke-width': 3 }, pg);
}

// ------------------------------------------------------------------ european old town

function cloud(parent, x, y, s) {
  const g = el('g', { transform: `translate(${x} ${y}) scale(${s})`, fill: '#ffffff', opacity: 0.85 }, parent);
  for (const [cx, cy, rr] of [[0, 0, 18], [20, -8, 22], [42, 0, 17], [20, 6, 18]]) el('circle', { cx, cy, r: rr }, g);
}

function drawOldTown(svg) {
  el('circle', { cx: 330, cy: 96, r: 40, fill: '#fff3b0', opacity: 0.9 }, svg);
  cloud(svg, 220, 70, 1);
  cloud(svg, 30, 210, 0.8);
  cloud(svg, 300, 330, 0.7);
  // Bunting across the top-left corner.
  el('path', { d: 'M-10 28 Q110 96 230 40', stroke: '#8a6a4a', 'stroke-width': 1.5, fill: 'none' }, svg);
  const flags = ['#ff5a7a', '#ffc928', '#3cc46b', '#12b5c4', '#8f6bff'];
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = (1 - t) * (1 - t) * -10 + 2 * (1 - t) * t * 110 + t * t * 230;
    const y = (1 - t) * (1 - t) * 28 + 2 * (1 - t) * t * 96 + t * t * 40;
    el('path', { d: `M${(x - 9).toFixed(1)} ${(y - 2).toFixed(1)} L${(x + 9).toFixed(1)} ${(y - 2).toFixed(1)} L${x.toFixed(1)} ${(y + 18).toFixed(1)} Z`, fill: flags[i % flags.length] }, svg);
  }
  // Hot-air balloon.
  const hb = el('g', { transform: 'translate(352 230)' }, svg);
  el('path', { d: 'M0 -34 C 30 -34, 30 8, 6 22 H-6 C -30 8, -30 -34, 0 -34 Z', fill: '#ff8a5c' }, hb);
  el('path', { d: 'M0 -34 C 12 -34, 12 8, 3 22 H-3 C -12 8, -12 -34, 0 -34 Z', fill: '#ffd23f' }, hb);
  el('path', { d: 'M-6 22 L-5 32 M6 22 L5 32', stroke: '#6b4a32', 'stroke-width': 1.2 }, hb);
  el('rect', { x: -6, y: 32, width: 12, height: 8, rx: 2, fill: '#8a5a32' }, hb);
  // A row of narrow houses with a clock tower.
  const colors = ['#f4a6a6', '#f7d488', '#9fd8c8', '#a8c8f0', '#f2b880', '#c9b3f0', '#f7d488', '#9fd8c8'];
  const r = rand(9);
  let x = -12;
  let i = 0;
  while (x < 410) {
    const w = 42 + Math.floor(r() * 18);
    const top = 650 + Math.floor(r() * 50);
    const c = colors[i % colors.length];
    if (i === 3) {
      el('rect', { x, y: 560, width: 44, height: 260, fill: '#e8d6b8' }, svg);
      el('path', { d: `M${x - 4} 562 L${x + 22} 520 L${x + 48} 562 Z`, fill: '#5b7fa6' }, svg);
      el('circle', { cx: x + 22, cy: 590, r: 13, fill: '#ffffff', stroke: '#6b5a48', 'stroke-width': 2 }, svg);
      el('path', { d: `M${x + 22} 590 V581 M${x + 22} 590 H${x + 29}`, stroke: '#3b2f25', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
      x += 44;
      i++;
      continue;
    }
    el('rect', { x, y: top, width: w, height: 820 - top, fill: c }, svg);
    el('path', { d: `M${x - 3} ${top + 2} L${x + w / 2} ${top - 26} L${x + w + 3} ${top + 2} Z`, fill: shade(c, -0.35) }, svg);
    for (let wy = top + 14; wy < 760; wy += 30) {
      el('rect', { x: x + 8, y: wy, width: 10, height: 14, fill: '#fffaf0', stroke: shade(c, -0.4), 'stroke-width': 1.2 }, svg);
      el('rect', { x: x + w - 18, y: wy, width: 10, height: 14, fill: '#fffaf0', stroke: shade(c, -0.4), 'stroke-width': 1.2 }, svg);
    }
    x += w;
    i++;
  }
  el('rect', { x: -10, y: 772, width: 420, height: 40, fill: '#c9b49a' }, svg);
  for (let k = 0; k < 26; k++) el('ellipse', { cx: (k * 17 + (k % 2) * 8).toFixed(0), cy: 784 + (k % 2) * 8, rx: 7, ry: 3.5, fill: '#b19c82' }, svg);
}

// ------------------------------------------------------------------ wild west

function cactus(parent, x, base, h, color) {
  const g = el('g', { stroke: color, 'stroke-linecap': 'round', fill: 'none' }, parent);
  el('path', { d: `M${x} ${base} V${base - h}`, 'stroke-width': 22 }, g);
  el('path', { d: `M${x - 10} ${base - h * 0.45} H${x - 26} V${base - h * 0.78}`, 'stroke-width': 15 }, g);
  el('path', { d: `M${x + 10} ${base - h * 0.32} H${x + 25} V${base - h * 0.62}`, 'stroke-width': 15 }, g);
  el('path', { d: `M${x - 4} ${base - 8} V${base - h + 6}`, stroke: shade(color, 0.25), 'stroke-width': 3 }, g);
}

function drawWest(svg) {
  el('circle', { cx: 310, cy: 140, r: 84, fill: '#fff1b8', opacity: 0.35 }, svg);
  el('circle', { cx: 310, cy: 140, r: 58, fill: '#fff1b8', opacity: 0.9 }, svg);
  for (const [x, y, s] of [[70, 120, 1], [110, 150, 0.7], [170, 100, 0.8]]) {
    el('path', { d: `M${x} ${y} q ${6 * s} ${-6 * s} ${12 * s} 0 q ${6 * s} ${-6 * s} ${12 * s} 0`, stroke: '#6b3a1c', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' }, svg);
  }
  el('path', { d: 'M-10 640 L40 600 L90 625 L150 585 L220 620 L290 590 L350 615 L410 595 V 700 H -10 Z', fill: '#e39a6b', opacity: 0.55 }, svg);
  // Mesas.
  el('path', { d: 'M-10 700 L-10 610 H70 L90 650 L110 652 L118 700 Z', fill: '#c4623a' }, svg);
  el('path', { d: 'M250 700 L268 630 H360 L376 664 L410 666 V 700 Z', fill: '#b5532f' }, svg);
  el('path', { d: 'M-10 690 Q 200 660 410 690 V 800 H -10 Z', fill: '#e9bb7d' }, svg);
  el('path', { d: 'M-10 740 Q 200 715 410 745 V 800 H -10 Z', fill: '#dfa968' }, svg);
  cactus(svg, 58, 770, 110, '#3f8a4f');
  cactus(svg, 352, 760, 90, '#4a9a5a');
  // Tumbleweed.
  const tw = el('g', { stroke: '#9c6b3a', 'stroke-width': 1.4, fill: 'none', opacity: 0.85 }, svg);
  for (let a = 0; a < 6; a++) el('ellipse', { cx: 205, cy: 762, rx: 15, ry: 9, transform: `rotate(${a * 30} 205 762)` }, tw);
}

// ------------------------------------------------------------------ city skyline

function drawCity(svg) {
  const r = rand(13);
  for (let i = 0; i < 55; i++) el('circle', { cx: (r() * 400).toFixed(1), cy: (r() * 470).toFixed(1), r: (0.5 + r() * 1.2).toFixed(2), fill: '#ffffff', opacity: (0.3 + r() * 0.6).toFixed(2) }, svg);
  // Crescent moon.
  el('circle', { cx: 322, cy: 110, r: 40, fill: '#fff4c9' }, svg);
  el('circle', { cx: 340, cy: 98, r: 36, fill: '#121836' }, svg);
  // Far skyline, then near buildings with lit windows.
  let x = -10;
  while (x < 410) {
    const w = 26 + Math.floor(r() * 30);
    const h = 150 + Math.floor(r() * 170);
    el('rect', { x, y: 800 - h, width: w, height: h, fill: '#2e3470' }, svg);
    x += w + 2;
  }
  x = -14;
  let i = 0;
  while (x < 410) {
    const w = 40 + Math.floor(r() * 34);
    const h = 90 + Math.floor(r() * 150);
    const top = 800 - h;
    el('rect', { x, y: top, width: w, height: h, fill: '#191d40' }, svg);
    if (i === 2) {
      el('line', { x1: x + w / 2, y1: top, x2: x + w / 2, y2: top - 36, stroke: '#191d40', 'stroke-width': 4 }, svg);
      el('circle', { cx: x + w / 2, cy: top - 38, r: 3, fill: '#ff5a7a' }, svg);
    }
    if (i === 4) {
      el('rect', { x: x + 8, y: top - 26, width: 22, height: 18, rx: 4, fill: '#191d40' }, svg);
      el('path', { d: `M${x + 6} ${top - 26} L${x + 19} ${top - 38} L${x + 32} ${top - 26} Z`, fill: '#191d40' }, svg);
      el('path', { d: `M${x + 11} ${top - 8} V${top} M${x + 27} ${top - 8} V${top}`, stroke: '#191d40', 'stroke-width': 3 }, svg);
    }
    for (let wy = top + 10; wy < 790; wy += 16) {
      for (let wx = x + 6; wx < x + w - 8; wx += 12) {
        if (r() < 0.42) el('rect', { x: wx, y: wy, width: 6, height: 8, fill: r() < 0.8 ? '#ffd56b' : '#8fe3ff', opacity: 0.9 }, svg);
      }
    }
    x += w + 4;
    i++;
  }
}

// ------------------------------------------------------------------ under the sea

function fish(parent, x, y, s, color, flip) {
  const g = el('g', { transform: `translate(${x} ${y}) scale(${flip ? -s : s} ${s})` }, parent);
  el('path', { d: 'M14 0 L26 -9 L26 9 Z', fill: shade(color, -0.2) }, g);
  el('ellipse', { cx: 0, cy: 0, rx: 17, ry: 10, fill: color }, g);
  el('path', { d: 'M-2 -9 Q2 0 -2 9', stroke: shade(color, 0.4), 'stroke-width': 2, fill: 'none' }, g);
  el('circle', { cx: -9, cy: -2, r: 2.4, fill: '#102030' }, g);
}

function drawOcean(svg) {
  const rays = el('g', { fill: '#ffffff' }, svg);
  for (const [x, w, o] of [[40, 50, 0.1], [140, 70, 0.08], [260, 46, 0.1], [330, 60, 0.07]]) {
    el('path', { d: `M${x} -10 H${x + w} L${x + w * 2.2} 620 H${x + w * 0.9} Z`, opacity: o }, rays);
  }
  const r = rand(17);
  for (let i = 0; i < 26; i++) el('circle', { cx: (r() * 400).toFixed(1), cy: (60 + r() * 600).toFixed(1), r: (2.5 + r() * 7).toFixed(1), fill: 'none', stroke: '#ffffff', 'stroke-width': 1.5, opacity: (0.3 + r() * 0.4).toFixed(2) }, svg);
  fish(svg, 52, 170, 1.1, '#ffb347', false);
  fish(svg, 352, 250, 0.9, '#ff5a7a', true);
  fish(svg, 30, 470, 0.8, '#ffd23f', false);
  fish(svg, 372, 520, 1, '#8f6bff', true);
  // Sand, seaweed and coral.
  el('path', { d: 'M-10 740 Q 120 712 230 738 T 410 730 V 800 H -10 Z', fill: '#e9d3a0' }, svg);
  const weed = el('g', { stroke: '#2fbf71', 'stroke-width': 9, 'stroke-linecap': 'round', fill: 'none' }, svg);
  for (const [x, h] of [[18, 150], [40, 110], [372, 140], [392, 100]]) el('path', { d: `M${x} 760 q 14 ${-h / 4} 0 ${-h / 2} q -14 ${-h / 4} 0 ${-h / 2}` }, weed);
  const coral = (x, c) => {
    const g = el('g', { stroke: c, 'stroke-width': 8, 'stroke-linecap': 'round', fill: 'none' }, svg);
    el('path', { d: `M${x} 760 V700 M${x} 726 L${x - 20} 700 V684 M${x} 716 L${x + 20} 692 V676 M${x - 20} 704 L${x - 32} 692` }, g);
  };
  coral(110, '#ff7f6e');
  coral(300, '#d96fd1');
  el('path', { d: 'M180 768 q 10 -26 20 0 q 10 -26 20 0', fill: '#ffb347' }, svg);
}

const DRAW = { tropical: drawTropical, arctic: drawArctic, space: drawSpace, arcade: drawArcade, japan: drawJapan, lantern: drawLantern, oldtown: drawOldTown, west: drawWest, city: drawCity, ocean: drawOcean };

/**
 * Draw a theme's background picture into a container (replacing what's there).
 * `bottom` frames the scenery near the ground, for a short, wide box.
 */
export function drawThemeSky(container, id, { bottom = false } = {}) {
  const box = bottom ? '0 440 400 300' : '0 0 400 800';
  const svg = el('svg', { viewBox: box, preserveAspectRatio: 'xMidYMid slice', 'data-theme-art': id });
  (DRAW[id] || drawTropical)(svg);
  container.replaceChildren(svg);
}

/** The background as a CSS gradient. */
export function themeGradient(id) {
  const st = THEME_STYLE[id] || THEME_STYLE.tropical;
  return `linear-gradient(180deg, ${st.bg.map(([c, p]) => `${c} ${p}%`).join(', ')})`;
}

/** '#rrggbb' as an rgba() color with the given opacity. */
function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Relative luminance (WCAG) of a #rrggbb color, 0 (black) to 1 (white). */
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}

/** The soft pill behind small text on the picture: dark under light text, light under dark text. */
export function chipColor(id) {
  const st = THEME_STYLE[id] || THEME_STYLE.tropical;
  return luminance(st.onBg) > 0.5 ? 'rgba(10, 14, 40, 0.55)' : 'rgba(255, 255, 255, 0.72)';
}

let current = '';

/** Switch the page to a theme: colors, background picture and the status-bar color. */
export function applyTheme(id, skyEl) {
  if (!THEME_STYLE[id]) id = 'tropical';
  if (id === current) return;
  current = id;
  const st = THEME_STYLE[id];
  const root = document.documentElement.style;
  root.setProperty('--bg', themeGradient(id));
  root.setProperty('--on-bg', st.onBg);
  root.setProperty('--title', st.title);
  root.setProperty('--title-shadow', withAlpha(st.titleShadow, 0.45));
  root.setProperty('--cell', st.cell);
  root.setProperty('--cell-stroke', st.cellStroke);
  root.setProperty('--tray-bg', st.tray);
  root.setProperty('--chip', chipColor(id));
  document.body.dataset.theme = id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', st.bar);
  if (skyEl) drawThemeSky(skyEl, id);
}
