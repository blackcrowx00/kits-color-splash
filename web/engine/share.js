// The text you paste into the family group chat after a Daily Splash.

import { PALETTE } from './rules.js';

export const GAME_TITLE = "Kit's Color Splash";

/**
 * result: { number, pretty, label, won, moves, cleared, goal, tries, bestCombo, clearLog, url }
 * clearLog = color ids in the order stacks were cleared.
 */
export function dailyShareText(result) {
  const lines = [];
  lines.push(`🌴 ${GAME_TITLE} 🌺`);
  lines.push(`Daily #${result.number} · ${result.pretty}`);
  if (result.won) {
    lines.push(`✅ Splashed it in ${result.moves} moves!`);
  } else {
    lines.push(`🌊 So close! ${result.cleared}/${result.goal} tiles`);
  }
  const extras = [];
  extras.push(result.tries === 1 ? '🎯 First try' : `🔁 Try ${result.tries}`);
  if (result.bestCombo >= 2) extras.push(`🔥 Combo ×${result.bestCombo}`);
  lines.push(extras.join(' · '));
  const squares = (result.clearLog || []).slice(0, 12).map((c) => PALETTE[c]?.emoji || '⬜');
  if (squares.length) lines.push(squares.join(''));
  if (result.url) lines.push(result.url);
  return lines.join('\n');
}
