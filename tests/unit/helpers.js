import { newGame } from '../../web/engine/engine.js';

export function testLevel(over = {}) {
  return {
    n: 1,
    name: 'Test',
    shape: { id: 'tide-pool' },
    colors: 4,
    minH: 2,
    maxH: 4,
    maxSeg: 2,
    helpPct: 0,
    startStacks: 0,
    goal: 1000,
    seed: 1,
    ...over,
  };
}

/** Cell index of axial (q, r) in a state. */
export function at(state, q, r) {
  const i = state.cells.findIndex(([a, b]) => a === q && b === r);
  if (i < 0) throw new Error(`no cell ${q},${r}`);
  return i;
}

/**
 * A state with a hand-made board and tray. board: { 'q,r': [colors] }.
 * `dealt` is recomputed so tile counting still balances.
 */
export function makeState({ board = {}, tray, level = {}, ...over } = {}) {
  const s = newGame(testLevel(level));
  s.board = s.cells.map(() => []);
  for (const [k, stack] of Object.entries(board)) {
    const [q, r] = k.split(',').map(Number);
    s.board[at(s, q, r)] = stack.slice();
  }
  if (tray) s.tray = tray.map((t) => (t ? t.slice() : null));
  Object.assign(s, over);
  s.dealt = s.cleared + [...s.board, ...s.tray].reduce((n, x) => n + (x ? x.length : 0), 0);
  return s;
}

/** Board contents as { 'q,r': [colors] } for non-empty cells. */
export function boardMap(state) {
  const out = {};
  state.board.forEach((st, i) => {
    if (st.length) out[state.cells[i].join(',')] = st;
  });
  return out;
}
