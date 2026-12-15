// A simple, deterministic computer player. It tries every tray stack in every
// empty cell, looks one move ahead, and picks the best-looking result. It is
// used to prove levels can be won, to tune level goals, and by the simulator.
// Integer math only, so it plays identically in every browser.

import { resolveBoard, top, topRun, bands, applyAction, iceOf, locksOf } from './engine.js';

/** Score a board after a move. Higher is better. */
export function scoreBoard(board, nbrs, cleared, threshold, locks = null) {
  let score = cleared * 100;
  for (let i = 0; i < board.length; i++) {
    const s = board[i];
    if (!s.length) {
      if (!locks || !locks[i]) score += 30; // a locked space isn't room yet
      continue;
    }
    const run = Math.min(topRun(s), threshold);
    score += run * run;
    score -= 14 * (bands(s) - 1);
    score -= s.length;
    // Neighbors whose top color appears just under this top band could
    // join later; a small bonus for that kind of setup.
    const under = s.length > run ? s[s.length - run - 1] : -1;
    if (under >= 0) for (const n of nbrs[i]) if (board[n].length && top(board[n]) === under) score += 3;
  }
  return score;
}

/** Best { tray, cell } for this state, or null if no move exists. */
export function chooseMove(state) {
  const t = state.rules.clearThreshold;
  const ice = iceOf(state);
  const locks = locksOf(state);
  let best = null;
  let bestScore = -Infinity;
  for (let slot = 0; slot < state.tray.length; slot++) {
    const stack = state.tray[slot];
    if (!stack) continue;
    // Identical stacks in two slots give identical results; skip repeats.
    let dup = false;
    for (let j = 0; j < slot; j++) {
      const o = state.tray[j];
      if (o && o.length === stack.length && o.every((c, k) => c === stack[k])) dup = true;
    }
    if (dup) continue;
    for (let cell = 0; cell < state.board.length; cell++) {
      if (state.board[cell].length || locks[cell]) continue;
      const board = state.board.map((s) => s.slice());
      board[cell] = stack.slice();
      const res = resolveBoard(board, state.nbrs, [cell], t, 20000, null, ice.slice());
      const score = scoreBoard(board, state.nbrs, res.cleared, t, locks);
      if (score > bestScore) {
        bestScore = score;
        best = { tray: slot, cell };
      }
    }
  }
  return best;
}

/**
 * Play a whole game with the bot. Set ignoreGoal to keep playing until the
 * board fills (used for tuning: the bot ignores the goal, so how many tiles
 * it clears before the board fills tells us every goal it could reach).
 * stopAt ends the game early once that many tiles are cleared.
 * Returns { state, cleared, moves, won, capped }.
 */
export function playGame(state, { ignoreGoal = false, maxMoves = 600, stopAt = Infinity, onMove } = {}) {
  let s = ignoreGoal ? { ...state, goal: Number.MAX_SAFE_INTEGER } : state;
  let moves = 0;
  while (s.status === 'playing' && moves < maxMoves && s.cleared < stopAt) {
    const move = chooseMove(s);
    if (!move) throw new Error('bot: no move while playing');
    const r = applyAction(s, { type: 'place', ...move });
    if (r.error) throw new Error(`bot: engine refused ${JSON.stringify(move)}: ${r.error}`);
    s = r.state;
    moves++;
    if (onMove) onMove(s, move, r.events);
  }
  return {
    state: s,
    cleared: s.cleared,
    moves,
    won: s.status === 'won',
    capped: s.status === 'playing',
  };
}
