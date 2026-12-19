// The rules engine. Pure: no DOM, no timers, no Math.random, no Date.
//   newGame(level, options) -> state
//   applyAction(state, action) -> { state, events } | { error }
// State is plain JSON. The input state is never changed.

import { Rng, hashString } from './rng.js';
import { neighborTable } from './hex.js';
import { shapeCells } from './shapes.js';
import { DEFAULT_RULES } from './rules.js';

export const STATE_VERSION = 1;

// ---------- stack helpers (a stack is an array of color ids, bottom -> top) ----------

export function top(stack) {
  return stack.length ? stack[stack.length - 1] : -1;
}

/** How many tiles of the top color sit together at the top of the stack. */
export function topRun(stack) {
  const n = stack.length;
  if (!n) return 0;
  const c = stack[n - 1];
  let i = n - 1;
  while (i > 0 && stack[i - 1] === c) i--;
  return n - i;
}

/** Number of color bands in a stack. */
export function bands(stack) {
  let b = 0;
  for (let i = 0; i < stack.length; i++) if (i === 0 || stack[i] !== stack[i - 1]) b++;
  return b;
}

/**
 * Make one random stack. `gen` = { colors, minH, maxH, maxSeg, helpPct, soloPct? }.
 * With soloPct set, that percent of stacks are one color and the rest have
 * 2..maxSeg bands. Without it (games saved by version 1.0), the band count is
 * 1..maxSeg, evenly.
 */
export function makeStack(rng, gen, board) {
  const h = rng.range(gen.minH, gen.maxH);
  const most = Math.min(gen.maxSeg, h);
  let segs;
  if (gen.soloPct === undefined) segs = rng.range(1, most);
  else segs = most < 2 || rng.chance(gen.soloPct) ? 1 : rng.range(2, most);
  const sizes = new Array(segs).fill(1);
  for (let extra = h - segs; extra > 0; extra--) sizes[rng.int(segs)]++;

  // Top color first. With helpPct, the top color may be one already showing
  // on top of a board stack, so offers are more often useful.
  const colors = [];
  let topColor = -1;
  if (gen.helpPct > 0 && board && rng.chance(gen.helpPct)) {
    const showing = [];
    for (const s of board) if (s.length && !showing.includes(top(s))) showing.push(top(s));
    showing.sort((a, b) => a - b);
    if (showing.length) topColor = rng.pick(showing);
  }
  if (topColor < 0) topColor = rng.int(gen.colors);
  colors.push(topColor);
  while (colors.length < segs) {
    let c = rng.int(gen.colors - 1);
    if (c >= colors[colors.length - 1]) c++; // never the same as the band above
    colors.push(c);
  }
  // colors[0] is the top band; build bottom -> top.
  const stack = [];
  for (let i = segs - 1; i >= 0; i--) for (let k = 0; k < sizes[i]; k++) stack.push(colors[i]);
  return stack;
}

function tileCount(stacks) {
  let n = 0;
  for (const s of stacks) if (s) n += s.length;
  return n;
}

// ---------- game setup ----------

/**
 * Build the starting state for a level.
 * level: { n, name, shape, colors, minH, maxH, maxSeg, helpPct, startStacks, goal, seed, dealSalt? }
 * options: { attempt = 0, mode = 'level', rules = DEFAULT_RULES, label }
 */
export function newGame(level, options = {}) {
  const rules = { ...DEFAULT_RULES, ...(options.rules || {}) };
  const attempt = options.attempt || 0;
  const cells = shapeCells(level.shape);
  const nbrs = neighborTable(cells);
  const gen = {
    colors: level.colors,
    minH: level.minH,
    maxH: level.maxH,
    maxSeg: level.maxSeg,
    helpPct: level.helpPct || 0,
  };
  if (level.soloPct !== undefined) gen.soloPct = level.soloPct;
  const board = cells.map(() => []);

  // Starting stacks depend only on the level, so every attempt starts the same.
  const setup = new Rng(hashString(`start:${level.seed}`));
  const startGen = { ...gen, helpPct: 0 };
  let placed = 0;
  for (let tries = 0; placed < (level.startStacks || 0) && tries < 400; tries++) {
    const cell = setup.int(cells.length);
    if (board[cell].length) continue;
    const stack = makeStack(setup, startGen, null);
    if (topRun(stack) >= rules.clearThreshold) continue;
    if (nbrs[cell].some((n) => board[n].length && top(board[n]) === top(stack))) continue;
    board[cell] = stack;
    placed++;
  }

  // Frozen stacks (R20): starting stacks under ice, on cells with at least 3
  // neighbors (so clears can reach them), never touching another frozen stack.
  const ice = cells.map(() => 0);
  let frozen = 0;
  for (let tries = 0; frozen < (level.frozen || 0) && tries < 400; tries++) {
    const cell = setup.int(cells.length);
    if (board[cell].length || nbrs[cell].length < 3) continue;
    if (nbrs[cell].some((n) => ice[n] > 0)) continue;
    const stack = makeStack(setup, startGen, null);
    if (topRun(stack) >= rules.clearThreshold) continue;
    board[cell] = stack;
    ice[cell] = setup.range(1, Math.max(1, level.iceMax || 1));
    frozen++;
  }

  // Locked spaces (R21): empty cells that open when enough tiles are cleared.
  const locks = cells.map(() => 0);
  for (const need of level.locks || []) {
    for (let tries = 0; tries < 400; tries++) {
      const cell = setup.int(cells.length);
      if (board[cell].length || locks[cell]) continue;
      locks[cell] = need;
      break;
    }
  }

  // dealSalt (endless and daily levels) gives a fresh run of stacks while the
  // board layout stays that of the tuned level it borrows.
  const dealKey = level.dealSalt ? `deal:${level.seed}:${level.dealSalt}:${attempt}` : `deal:${level.seed}:${attempt}`;
  const rng = new Rng(hashString(dealKey));
  const tray = [];
  for (let i = 0; i < rules.traySize; i++) tray.push(makeStack(rng, gen, board));

  return {
    v: STATE_VERSION,
    mode: options.mode || 'level',
    levelN: level.n,
    label: options.label || level.name || '',
    attempt,
    rules: { clearThreshold: rules.clearThreshold, traySize: rules.traySize },
    cells,
    nbrs,
    gen,
    board,
    ice,
    locks,
    tray,
    rng: rng.state,
    goal: level.goal,
    cleared: 0,
    clearedByColor: new Array(level.colors).fill(0),
    clearLog: [],
    moves: 0,
    bestCombo: 0,
    dealt: tileCount(board) + tileCount(tray),
    undoLeft: rules.undoPerAttempt,
    history: [],
    status: 'playing',
  };
}

// ---------- resolution ----------

function pickDestination(board, cands) {
  let best = cands[0];
  let bestPure = topRun(board[best]) === board[best].length ? 1 : 0;
  let bestRun = topRun(board[best]);
  for (let i = 1; i < cands.length; i++) {
    const c = cands[i];
    const run = topRun(board[c]);
    const pure = run === board[c].length ? 1 : 0;
    if (pure > bestPure || (pure === bestPure && run > bestRun)) {
      best = c;
      bestPure = pure;
      bestRun = run;
    }
  }
  return best;
}

function moveRun(board, from, to, events) {
  const src = board[from];
  const count = topRun(src);
  const color = top(src);
  src.length -= count;
  const dst = board[to];
  for (let k = 0; k < count; k++) dst.push(color);
  if (events) events.push({ type: 'move', from, to, color, count });
}

/**
 * Let matching tops slide together, then clear full stacks, and repeat until
 * nothing changes. Changes `board` in place. See docs/RULES.md (R5-R9).
 * Returns { cleared, waves, byColor }.
 */
export function resolveBoard(board, nbrs, startCells, threshold, maxSteps, events, ice = null) {
  const frozen = (i) => ice !== null && ice[i] > 0;
  let queue = startCells.slice();
  let steps = 0;
  let cleared = 0;
  let waves = 0;
  const byColor = [];
  for (;;) {
    // Slide phase.
    for (let qi = 0; qi < queue.length; qi++) {
      if (++steps > maxSteps) throw new Error('resolveBoard: too many steps');
      const x = queue[qi];
      const sx = board[x];
      if (!sx.length || frozen(x)) continue;
      const color = top(sx);
      // The whole touching group with this top color (R7), spreading out from
      // x in neighbor order, so ties still go to x, then clockwise from the right (R6).
      const group = [x];
      for (let gi = 0; gi < group.length; gi++) {
        for (const n of nbrs[group[gi]]) {
          if (board[n].length && !frozen(n) && top(board[n]) === color && !group.includes(n)) group.push(n);
        }
      }
      if (group.length < 2) continue;
      const dest = pickDestination(board, group);
      for (const g of group) {
        if (g === dest) continue;
        moveRun(board, g, dest, events);
        queue.push(g);
      }
      queue.push(dest);
    }
    // Clear phase.
    const clearedCells = [];
    for (let i = 0; i < board.length; i++) {
      const run = topRun(board[i]);
      if (run >= threshold && !frozen(i)) {
        const color = top(board[i]);
        board[i].length -= run;
        cleared += run;
        byColor[color] = (byColor[color] || 0) + run;
        clearedCells.push(i);
        if (events) events.push({ type: 'clear', cell: i, color, count: run, wave: waves + 1 });
      }
    }
    if (!clearedCells.length) break;
    waves++;
    // Each clear melts one layer of ice on each frozen neighbor (R20). A stack
    // whose ice is gone joins the next round of sliding.
    const thawed = [];
    if (ice !== null) {
      for (const c of clearedCells) {
        for (const n of nbrs[c]) {
          if (ice[n] > 0) {
            ice[n]--;
            if (events) events.push({ type: 'thaw', cell: n, left: ice[n] });
            if (ice[n] === 0) thawed.push(n);
          }
        }
      }
    }
    queue = clearedCells.concat(thawed);
  }
  return { cleared, waves, byColor };
}

// ---------- actions ----------

function snapshot(s) {
  return {
    board: s.board.map((x) => x.slice()),
    ice: iceOf(s).slice(),
    locks: locksOf(s).slice(),
    tray: s.tray.map((x) => (x ? x.slice() : null)),
    rng: s.rng,
    cleared: s.cleared,
    clearedByColor: s.clearedByColor.slice(),
    clearLog: s.clearLog.slice(),
    moves: s.moves,
    bestCombo: s.bestCombo,
    dealt: s.dealt,
    status: s.status,
  };
}

function cloneState(s) {
  return {
    ...s,
    rules: { ...s.rules },
    gen: { ...s.gen },
    cells: s.cells,
    nbrs: s.nbrs,
    board: s.board.map((x) => x.slice()),
    ice: iceOf(s).slice(),
    locks: locksOf(s).slice(),
    tray: s.tray.map((x) => (x ? x.slice() : null)),
    clearedByColor: s.clearedByColor.slice(),
    clearLog: s.clearLog.slice(),
    history: s.history.slice(),
  };
}

/** Ice per cell (0 = not frozen). Games saved before 1.2 have none. */
export function iceOf(state) {
  return state.ice || state.board.map(() => 0);
}

/** Tiles needed to open each cell (0 = not locked). Games saved before 1.2 have none. */
export function locksOf(state) {
  return state.locks || state.board.map(() => 0);
}

/** Cells you can place on: empty and not locked. */
export function emptyCells(state) {
  const locks = locksOf(state);
  const out = [];
  for (let i = 0; i < state.board.length; i++) if (!state.board[i].length && !locks[i]) out.push(i);
  return out;
}

/**
 * Apply a player action.
 *   { type: 'place', tray: <slot>, cell: <cell index> }
 *   { type: 'undo' }
 */
export function applyAction(state, action, rulesIn) {
  const rules = { ...DEFAULT_RULES, ...(rulesIn || {}), ...state.rules };
  if (!action || typeof action !== 'object') return { error: 'bad-action' };

  if (action.type === 'undo') {
    if (state.status === 'won') return { error: 'game-over' };
    if (state.undoLeft <= 0) return { error: 'no-undo-left' };
    if (!state.history.length) return { error: 'nothing-to-undo' };
    const s = cloneState(state);
    const snap = s.history.pop();
    Object.assign(s, snapshot(snap));
    s.undoLeft -= 1;
    return { state: s, events: [{ type: 'undo' }] };
  }

  if (action.type !== 'place') return { error: 'bad-action' };
  if (state.status !== 'playing') return { error: 'game-over' };
  const slot = action.tray;
  const cell = action.cell;
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.tray.length) return { error: 'bad-tray-slot' };
  if (!state.tray[slot]) return { error: 'tray-slot-empty' };
  if (!Number.isInteger(cell) || cell < 0 || cell >= state.board.length) return { error: 'bad-cell' };
  if (state.board[cell].length) return { error: 'cell-taken' };
  if (locksOf(state)[cell]) return { error: 'cell-locked' };

  const s = cloneState(state);
  s.history.push(snapshot(state));
  if (s.history.length > rules.undoPerAttempt) s.history.shift();

  const events = [];
  const stack = s.tray[slot];
  s.tray[slot] = null;
  s.board[cell] = stack.slice();
  events.push({ type: 'place', tray: slot, cell, stack: stack.slice() });

  const res = resolveBoard(s.board, s.nbrs, [cell], rules.clearThreshold, rules.maxResolveSteps, events, s.ice);
  s.moves += 1;
  s.cleared += res.cleared;
  res.byColor.forEach((n, c) => {
    if (n) s.clearedByColor[c] = (s.clearedByColor[c] || 0) + n;
  });
  for (const e of events) if (e.type === 'clear') s.clearLog.push(e.color);
  if (res.waves > s.bestCombo) s.bestCombo = res.waves;
  if (res.waves) events.push({ type: 'combo', waves: res.waves, cleared: res.cleared });

  // Locked spaces open once enough tiles are cleared (R21), before win and lose.
  for (let i = 0; i < s.locks.length; i++) {
    if (s.locks[i] && s.cleared >= s.locks[i]) {
      s.locks[i] = 0;
      events.push({ type: 'unlock', cell: i });
    }
  }

  if (s.cleared >= s.goal) {
    s.status = 'won';
    events.push({ type: 'won' });
    return { state: s, events };
  }

  if (s.tray.every((t) => !t)) {
    const rng = new Rng(s.rng);
    for (let i = 0; i < s.tray.length; i++) s.tray[i] = makeStack(rng, s.gen, s.board);
    s.rng = rng.state;
    s.dealt += tileCount(s.tray);
    events.push({ type: 'refill', tray: s.tray.map((t) => t.slice()) });
  }

  if (!emptyCells(s).length) {
    s.status = 'lost';
    events.push({ type: 'lost' });
  }
  return { state: s, events };
}

/**
 * Check the state's invariants. Returns a list of problems (empty = healthy).
 * Used by tests and the simulator.
 */
export function checkInvariants(s) {
  const problems = [];
  const t = s.rules.clearThreshold;
  const onBoard = tileCount(s.board);
  const inTray = tileCount(s.tray);
  if (onBoard + inTray + s.cleared !== s.dealt) {
    problems.push(`tiles: board ${onBoard} + tray ${inTray} + cleared ${s.cleared} != dealt ${s.dealt}`);
  }
  const ice = iceOf(s);
  const locks = locksOf(s);
  if (ice.length !== s.board.length || locks.length !== s.board.length) problems.push('ice or locks has the wrong length');
  s.board.forEach((st, i) => {
    if (!(Number.isInteger(ice[i]) && ice[i] >= 0)) problems.push(`cell ${i} has bad ice ${ice[i]}`);
    if (!(Number.isInteger(locks[i]) && locks[i] >= 0)) problems.push(`cell ${i} has bad lock ${locks[i]}`);
    if (ice[i] > 0 && !st.length) problems.push(`cell ${i} is frozen but empty`);
    if (locks[i] > 0 && st.length) problems.push(`cell ${i} is locked but holds a stack`);
    if (locks[i] > 0 && s.cleared >= locks[i]) problems.push(`cell ${i} should have opened at ${locks[i]}`);
    if (topRun(st) >= t) problems.push(`cell ${i} has ${topRun(st)} on top but should have cleared`);
    for (const n of s.nbrs[i]) {
      if (ice[i] > 0 || ice[n] > 0) continue;
      if (n > i && st.length && s.board[n].length && top(st) === top(s.board[n])) {
        problems.push(`cells ${i} and ${n} share top color ${top(st)} but did not slide`);
      }
    }
    for (const c of st) if (!(c >= 0 && c < s.gen.colors)) problems.push(`cell ${i} has bad color ${c}`);
  });
  if (s.status === 'playing') {
    if (!s.tray.some(Boolean)) problems.push('tray is empty while playing');
    if (!emptyCells(s).length) problems.push('no open cell while playing');
    if (s.cleared >= s.goal) problems.push('goal reached but still playing');
  }
  const sumColors = s.clearedByColor.reduce((a, b) => a + b, 0);
  if (sumColors !== s.cleared) problems.push(`clearedByColor sums to ${sumColors}, not ${s.cleared}`);
  return problems;
}
