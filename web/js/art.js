// Decorations, drawn in code so the game needs no image files.

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb color. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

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

/** Background: sun, waves and palm leaves in the corners. */
export function drawSky(container) {
  const svg = el('svg', { viewBox: '0 0 400 800', preserveAspectRatio: 'xMidYMid slice' });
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
  container.appendChild(svg);
}

/** Logo: a little stack of colored hex tiles with a hibiscus. */
export function drawLogo(container, colors) {
  const svg = el('svg', { viewBox: '0 0 150 120' });
  const hex = (cx, cy, r) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 180) * (60 * i - 30);
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a) * 0.62).toFixed(1)}`;
    }).join(' ');
  const stacks = [
    { x: 48, y: 92, tiles: [colors[1], colors[1], colors[6], colors[6]] },
    { x: 102, y: 92, tiles: [colors[3], colors[2], colors[2], colors[2]] },
    { x: 75, y: 104, tiles: [colors[4], colors[0], colors[0], colors[0], colors[0]] },
  ];
  for (const s of stacks) {
    s.tiles.forEach((c, k) => {
      const y = s.y - k * 8;
      el('polygon', { points: hex(s.x, y + 6, 26), fill: shade(c, -0.3) }, svg);
      el('polygon', { points: hex(s.x, y, 26), fill: c, stroke: shade(c, 0.35), 'stroke-width': 1.5 }, svg);
    });
  }
  // hibiscus
  const f = el('g', { transform: 'translate(118 30)' }, svg);
  for (let i = 0; i < 5; i++) {
    el('ellipse', { cx: 0, cy: -13, rx: 10, ry: 14, fill: '#FF5A7A', transform: `rotate(${i * 72})` }, f);
  }
  el('circle', { r: 6, fill: '#FFC928' }, f);
  el('path', { d: 'M0 0 l 10 -16', stroke: '#FFE27A', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, f);
  container.appendChild(svg);
}

/** Simple white symbols, one per color, for the "color symbols" setting. */
export function symbolPath(colorId, r) {
  const s = r;
  switch (colorId) {
    case 0: // circle
      return `M ${-s} 0 a ${s} ${s} 0 1 0 ${2 * s} 0 a ${s} ${s} 0 1 0 ${-2 * s} 0`;
    case 1: // square
      return `M ${-s * 0.85} ${-s * 0.85} h ${s * 1.7} v ${s * 1.7} h ${-s * 1.7} Z`;
    case 2: // triangle
      return `M 0 ${-s} L ${s} ${s * 0.8} L ${-s} ${s * 0.8} Z`;
    case 3: // diamond
      return `M 0 ${-s * 1.1} L ${s} 0 L 0 ${s * 1.1} L ${-s} 0 Z`;
    case 4: // plus
      return `M ${-s * 0.35} ${-s} h ${s * 0.7} v ${s * 0.65} h ${s * 0.65} v ${s * 0.7} h ${-s * 0.65} v ${s * 0.65} h ${-s * 0.7} v ${-s * 0.65} h ${-s * 0.65} v ${-s * 0.7} h ${s * 0.65} Z`;
    case 5: {
      // star
      let d = '';
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? s * 1.1 : s * 0.45;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        d += `${i === 0 ? 'M' : 'L'} ${(rr * Math.cos(a)).toFixed(2)} ${(rr * Math.sin(a)).toFixed(2)} `;
      }
      return d + 'Z';
    }
    case 6: // ring
      return `M ${-s} 0 a ${s} ${s} 0 1 0 ${2 * s} 0 a ${s} ${s} 0 1 0 ${-2 * s} 0 Z M ${-s * 0.5} 0 a ${s * 0.5} ${s * 0.5} 0 1 1 ${s} 0 a ${s * 0.5} ${s * 0.5} 0 1 1 ${-s} 0 Z`;
    default: // heart
      return `M 0 ${s * 0.9} C ${-s * 1.4} ${-s * 0.1} ${-s * 0.6} ${-s * 1.2} 0 ${-s * 0.4} C ${s * 0.6} ${-s * 1.2} ${s * 1.4} ${-s * 0.1} 0 ${s * 0.9} Z`;
  }
}
