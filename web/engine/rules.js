// Rule settings. Nothing in the engine hard-codes these numbers; tests and
// docs/RULES.md refer to them by name.

export const DEFAULT_RULES = Object.freeze({
  /** A stack clears when this many tiles of one color sit on top of it. */
  clearThreshold: 10,
  /** Stacks offered at the bottom of the screen. Refilled when all are used. */
  traySize: 3,
  /** Undos allowed per attempt. Undo also works right after losing. */
  undoPerAttempt: 3,
  /** Safety stop for one move's chain reaction (never reached in practice). */
  maxResolveSteps: 20000,
});

export const MAX_COLORS = 8;

/** Palette, in the order colors unlock. Index = color id. */
export const PALETTE = Object.freeze([
  { id: 0, name: 'Hibiscus', hex: '#F2385A', emoji: '🟥' },
  { id: 1, name: 'Ocean', hex: '#2F6FE4', emoji: '🟦' },
  { id: 2, name: 'Pineapple', hex: '#FFC928', emoji: '🟨' },
  { id: 3, name: 'Palm', hex: '#33B249', emoji: '🟩' },
  { id: 4, name: 'Orchid', hex: '#9550E0', emoji: '🟪' },
  { id: 5, name: 'Mango', hex: '#FF8A1F', emoji: '🟧' },
  { id: 6, name: 'Lagoon', hex: '#16C7C9', emoji: '🩵' },
  { id: 7, name: 'Flamingo', hex: '#FF7EC8', emoji: '🩷' },
]);

/**
 * R25 color-blind mode: the same eight tiles drawn in colors that stay apart
 * with red-blind, green-blind and blue-blind vision (tuned from the Okabe-Ito
 * palette; tests/unit/colorblind.test.js measures them). Same ids and share
 * emoji as PALETTE, so only how tiles look changes.
 */
export const COLORBLIND_PALETTE = Object.freeze([
  { id: 0, name: 'Vermilion', hex: '#C24800', emoji: '🟥' },
  { id: 1, name: 'Deep blue', hex: '#005B8F', emoji: '🟦' },
  { id: 2, name: 'Lemon', hex: '#F8EB49', emoji: '🟨' },
  { id: 3, name: 'Jade', hex: '#119856', emoji: '🟩' },
  { id: 4, name: 'Indigo', hex: '#4C29A0', emoji: '🟪' },
  { id: 5, name: 'Amber', hex: '#E88B00', emoji: '🟧' },
  { id: 6, name: 'Sky', hex: '#50BCFC', emoji: '🩵' },
  { id: 7, name: 'Rose', hex: '#D782B4', emoji: '🩷' },
]);

/** The tile colors to draw for a player's settings. */
export function paletteFor(settings) {
  return settings && settings.colorblind ? COLORBLIND_PALETTE : PALETTE;
}
