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
