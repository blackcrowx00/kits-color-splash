// Hex grid helpers. Cells use axial coordinates [q, r] with pointy-top hexes.
// Neighbor order is fixed (clockwise from the right) because the rules use it
// to break ties.

export const DIRECTIONS = [
  [1, 0], // right
  [0, 1], // down-right
  [-1, 1], // down-left
  [-1, 0], // left
  [0, -1], // up-left
  [1, -1], // up-right
];

export function key(q, r) {
  return `${q},${r}`;
}

/** For a list of cells, the neighbor indexes of each cell (in DIRECTIONS order). */
export function neighborTable(cells) {
  const index = new Map(cells.map(([q, r], i) => [key(q, r), i]));
  return cells.map(([q, r]) => {
    const out = [];
    for (const [dq, dr] of DIRECTIONS) {
      const j = index.get(key(q + dq, r + dr));
      if (j !== undefined) out.push(j);
    }
    return out;
  });
}

/** Pixel center of a pointy-top hex of the given size (center-to-corner). */
export function hexToPixel(q, r, size) {
  return { x: size * Math.sqrt(3) * (q + r / 2), y: size * 1.5 * r };
}

/** Corner points of a pointy-top hex centered at (x, y). */
export function hexCorners(x, y, size) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    pts.push([x + size * Math.cos(a), y + size * Math.sin(a)]);
  }
  return pts;
}

/**
 * Parse a board picture in "doubled" coordinates. Each line is a row; an `x`
 * marks a cell. Rows are offset half a cell, so on row r an `x` must sit at a
 * character column c with (c - r) even. Example (7 cells):
 *
 *     " x x "
 *     "x x x"
 *     " x x "
 */
export function parseShape(lines) {
  const cells = [];
  lines.forEach((line, r) => {
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === ' ' || ch === '.') continue;
      if (ch !== 'x') throw new Error(`Shape: bad character "${ch}" at row ${r}`);
      if ((c - r) % 2 !== 0) throw new Error(`Shape: cell at row ${r}, column ${c} is off the grid`);
      cells.push([(c - r) / 2, r]);
    }
  });
  if (cells.length === 0) throw new Error('Shape: no cells');
  return cells;
}

/** Number of hex columns a shape spans (its widest row, in cells). */
export function shapeWidth(cells) {
  let min = Infinity;
  let max = -Infinity;
  for (const [q, r] of cells) {
    const x2 = 2 * q + r; // doubled column
    if (x2 < min) min = x2;
    if (x2 > max) max = x2;
  }
  return (max - min) / 2 + 1;
}

export function shapeHeight(cells) {
  let min = Infinity;
  let max = -Infinity;
  for (const [, r] of cells) {
    if (r < min) min = r;
    if (r > max) max = r;
  }
  return max - min + 1;
}

/** True if every cell can reach every other cell through neighbors. */
export function isConnected(cells) {
  const nb = neighborTable(cells);
  const seen = new Set([0]);
  const todo = [0];
  while (todo.length) {
    for (const j of nb[todo.pop()]) {
      if (!seen.has(j)) {
        seen.add(j);
        todo.push(j);
      }
    }
  }
  return seen.size === cells.length;
}
