// Saving to the phone (localStorage). Everything is checked by normalizeSave
// on the way in, so a damaged save can't break the game.

import { normalizeSave } from '../engine/save.js';

export const SAVE_KEY = 'kits-color-splash/save';

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return normalizeSave(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeSave(null);
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Ask the browser not to clear our storage when space runs low. */
export async function askPersistent() {
  try {
    if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
  } catch {
    // not supported: fine
  }
}

/** Today's date in the phone's own time zone, as YYYY-MM-DD. */
export function todayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
