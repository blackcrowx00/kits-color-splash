// The Daily Splash: one puzzle per calendar day, the same for everyone in the
// family. It borrows the settings of a tuned level (easier early in the week,
// harder on the weekend) and picks a seed the bot can win, so every daily is
// known to be solvable.

import { LEVELS } from '../data/levels.js';
import { hashString } from './rng.js';
import { newGame } from './engine.js';
import { playGame } from './bot.js';
import { dayNumber, weekday, prettyDate } from './calendar.js';

/** Daily #1 is this date. */
export const DAILY_EPOCH = '2026-12-15';

/** Which tuned levels each weekday borrows from (0 = Sunday). */
export const DAILY_BANDS = [
  { from: 150, to: 300, label: 'Spicy Sunday' },
  { from: 20, to: 45, label: 'Mellow Monday' },
  { from: 40, to: 80, label: 'Tropical Tuesday' },
  { from: 60, to: 110, label: 'Wavy Wednesday' },
  { from: 80, to: 150, label: 'Toucan Thursday' },
  { from: 100, to: 200, label: 'Fruity Friday' },
  { from: 120, to: 250, label: 'Sunny Saturday' },
];

const MAX_SEED_TRIES = 30;

export function dailyNumber(key) {
  return dayNumber(key) - dayNumber(DAILY_EPOCH) + 1;
}

/**
 * The daily level for a date key. Returns the level object; its `daily`
 * field has { key, number, label, pretty, seedTry }.
 */
export function dailyLevel(key) {
  const band = DAILY_BANDS[weekday(key)];
  const pool = LEVELS.filter((l) => l.n >= band.from && l.n <= band.to && (l.kind === 'normal' || l.kind === 'breezy'));
  const pick = pool[hashString(`daily-template:${key}`) % pool.length];
  const number = dailyNumber(key);
  for (let t = 0; t < MAX_SEED_TRIES; t++) {
    // Keep the borrowed level's board layout (so its tuned difficulty holds);
    // the salt gives today's own run of stacks.
    const level = {
      ...pick,
      n: 0,
      dealSalt: `daily:${key}:${t}`,
      borrowedFrom: pick.n,
      name: `Daily Splash #${number}`,
      daily: { key, number, label: band.label, pretty: prettyDate(key), seedTry: t },
    };
    const result = playGame(newGame(level, { mode: 'daily' }), { maxMoves: 1000 });
    if (result.won) return level;
  }
  throw new Error(`No winnable daily found for ${key}`);
}
