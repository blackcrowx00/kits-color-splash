// Kit's Color Splash: screens, input, and saving. The rules live in ../engine/.

import { drawLogo, el } from './art.js';
import { applyTheme, drawThemeSky, themeGradient } from './themes.js';
import { themeFor, themeRange } from '../engine/themes.js';
import { BoardView, drawStack, drawIce, drawLock, setPalette } from './boardview.js';
import { Sound } from './sound.js';
import { loadSave, writeSave, askPersistent, todayKey } from './storage.js';
import { applyAction, iceOf, locksOf } from '../engine/engine.js';
import { levelFor } from '../engine/catalog.js';
import { dailyLevel, dailyNumber } from '../engine/daily.js';
import { dailyShareText } from '../engine/share.js';
import { beginLevel, updateLevelGame, beginDaily, updateDailyGame, startOver, beginReplay, updateReplayGame, levelStat, tryAgain } from '../engine/progress.js';
import { makeBackupCode, readBackupCode, dailyStreak } from '../engine/save.js';
import { cleanName, cleanCode, playerId, playerRecord, leaderboard, todayText, levelScores } from '../engine/family.js';
import { cloudReady, listFamily, putRecord } from './cloud.js';
import { prettyDate } from '../engine/calendar.js';
import { PALETTE, paletteFor } from '../engine/rules.js';
import { VERSION } from '../version.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const FAST = params.has('fast');
const TOUCH_LIFT = 64; // px the dragged stack floats above a finger

const $ = (id) => document.getElementById(id);

/** Small helper to build HTML elements. */
function h(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'onclick') e.addEventListener('click', v);
    else if (k === 'class') e.className = v;
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}

let save = loadSave();
let game = null; // { kind: 'level' | 'daily' | 'replay', key, state }
let busy = false;
let selected = -1;
let drag = null;
const dailyCache = new Map();

const sound = new Sound();
sound.enabled = save.settings.sound;
const view = new BoardView($('board'), { fast: FAST });
view.sound = sound;
view.onCombo = (n) => showBanner(`Combo ×${n}!`);

function persist() {
  writeSave(save);
}

function getDaily(key) {
  if (!dailyCache.has(key)) dailyCache.set(key, dailyLevel(key));
  return dailyCache.get(key);
}

// ---------------------------------------------------------------- home

function showScreen(id) {
  $('home').classList.toggle('hidden', id !== 'home');
  $('game').classList.toggle('hidden', id !== 'game');
}

function renderHome() {
  applyTheme(themeFor(save.level).id, $('sky'));
  applyColors();
  const lvl = levelFor(save.level);
  $('play-title').textContent = `Play Level ${save.level}`;
  $('play-sub').textContent = save.levelGame && save.levelGame.moves > 0 ? `${lvl.name} · keep going` : lvl.name;

  const key = todayKey();
  const entry = save.daily[key];
  $('daily-title').textContent = `Daily Splash #${dailyNumber(key)}`;
  const streak = dailyStreak(save, key);
  $('daily-sub').textContent = prettyDate(key) + (streak >= 2 ? ` · 🔥 ${streak} days` : '');
  const go = $('daily-go');
  go.classList.remove('done');
  const inProgress = save.dailyGame && save.dailyGame.key === key && save.dailyGame.state.status === 'playing' && save.dailyGame.state.moves > 0;
  if (entry && entry.won) {
    go.textContent = 'Done ✓';
    go.classList.add('done');
  } else if (inProgress) {
    go.textContent = 'Resume';
  } else if (entry && entry.tries) {
    go.textContent = 'Try again';
  } else {
    go.textContent = 'Play';
  }
  $('daily-share-btn').classList.toggle('hidden', !(entry && entry.last));
  const st = save.stats;
  $('home-stats').textContent = `Levels cleared: ${st.levelsWon} · Tiles splashed: ${st.tilesCleared.toLocaleString()}`;
}

function goHome() {
  closeModal();
  cancelDrag();
  game = null;
  selected = -1;
  renderHome();
  showScreen('home');
}

// ---------------------------------------------------------------- game

function startGame(kind, key, state) {
  game = { kind, key, state };
  // R24: a level (or replay) shows its own world; the daily shows yours.
  applyTheme(themeFor(kind === 'daily' ? save.level : state.levelN).id, $('sky'));
  selected = -1;
  applyColors();
  view.setLevel(state);
  view.render(state.board, iceOf(state), locksOf(state));
  renderTray();
  renderHud();
  showScreen('game');
  closeModal();
  if (state.status === 'lost') loseModal();
  else if (state.status === 'won' && kind === 'daily') dailyDoneModal();
  else if (!save.seenTutorial) howToModal(true);
  else showNewTips();
}

/** The first time a game has frozen stacks or locked spaces, explain them (R20, R21). */
function showNewTips() {
  if (!game) return;
  const s = game.state;
  if (!save.seenTips.frozen && iceOf(s).some((n) => n > 0)) tipModal('frozen');
  else if (!save.seenTips.locks && locksOf(s).some((n) => n > 0)) tipModal('locks');
}

const TIPS = {
  frozen: {
    title: 'New: Frozen stacks',
    text: "A frozen stack can't slide or be stacked on. Splash 10 tiles right next to it to melt one layer of ice. The number on the snowflake shows how many layers are left.",
  },
  locks: {
    title: 'New: Locked spaces',
    text: 'A locked space opens once you have splashed the number of tiles shown on it in this level. Until then you can\'t place a stack there.',
  },
};

function tipPicture(kind) {
  const svg = el('svg', { viewBox: kind === 'frozen' ? '-14 -30 28 40' : '-12 -14 24 26', class: 'tip-art', 'aria-hidden': 'true' });
  if (kind === 'frozen') {
    const stack = [1, 1, 1, 0, 0, 0, 0];
    drawIce(drawStack(svg, stack, 0, 0), 0, 0, stack.length, 2);
  } else {
    drawLock(svg, 0, 0, 40);
  }
  return svg;
}

function tipModal(kind) {
  openModal(
    h('h2', {}, TIPS[kind].title),
    tipPicture(kind),
    h('p', {}, TIPS[kind].text),
    h('p', { class: 'small-note' }, 'You can read this again any time under How to play.'),
    btns(
      h('button', { class: 'modal-btn coral', id: 'tip-ok', onclick: () => {
        save.seenTips[kind] = true;
        persist();
        closeModal();
        showNewTips();
      } }, 'Got it'),
    ),
  );
}

function playLevel() {
  const r = beginLevel(save, levelFor);
  save = r.save;
  persist();
  startGame('level', null, r.state);
}

function playDaily({ fresh = false } = {}) {
  const key = todayKey();
  const entry = save.daily[key];
  const sameDay = save.dailyGame && save.dailyGame.key === key;
  if (!fresh && entry && entry.won && (!sameDay || save.dailyGame.state.status !== 'playing')) {
    dailyDoneModal(key);
    return;
  }
  const r = beginDaily(save, key, getDaily, { fresh });
  save = r.save;
  persist();
  startGame('daily', key, r.state);
}

function renderHud() {
  const s = game.state;
  // Short titles so the top bar fits the smallest iPhone; the kind of game goes underneath.
  $('level-title').textContent = game.kind === 'daily' ? `Daily #${dailyNumber(game.key)}` : `Level ${s.levelN}`;
  $('level-sub').textContent = game.kind === 'replay' ? `Replay · ${s.label}` : s.label;
  const shown = Math.min(s.cleared, s.goal);
  $('goal-text').textContent = `${shown} / ${s.goal}`;
  $('goal-fill').style.width = `${((100 * shown) / s.goal).toFixed(1)}%`;
  $('moves-text').textContent = String(s.moves);
  $('undo-count').textContent = String(s.undoLeft);
  $('undo-btn').disabled = busy || s.undoLeft <= 0 || !s.history.length || s.status === 'won';
  $('restart-btn').disabled = busy || s.status !== 'playing';
  $('hint').classList.toggle('hidden', !(game.kind === 'level' && s.levelN === 1 && s.moves === 0));
}

function renderTray(tray = game.state.tray) {
  const box = $('tray');
  box.replaceChildren();
  tray.forEach((stack, i) => {
    const b = h('button', {
      class: 'tray-slot' + (i === selected ? ' selected' : ''),
      'data-slot': i,
      'aria-label': stack ? `Stack ${i + 1}: ${describeStack(stack)}` : `Empty slot ${i + 1}`,
      disabled: !stack,
    });
    if (stack) {
      const svg = el('svg', { viewBox: '-11 -25 22 35', 'aria-hidden': 'true' });
      drawStack(svg, stack, 0, 0, { symbols: symbolsOn() });
      b.appendChild(svg);
      b.addEventListener('pointerdown', (e) => onSlotDown(e, i));
    }
    box.appendChild(b);
  });
}

function describeStack(stack) {
  const parts = [];
  for (let i = stack.length - 1; i >= 0; ) {
    let j = i;
    while (j > 0 && stack[j - 1] === stack[i]) j--;
    parts.push(`${i - j + 1} ${paletteFor(save.settings)[stack[i]].name}`);
    i = j - 1;
  }
  return parts.join(', then ');
}

/** Update which tray stack looks selected without rebuilding the tray (a drag may be holding a button). */
function markSelected() {
  for (const b of $('tray').children) b.classList.toggle('selected', Number(b.dataset.slot) === selected);
}

function select(slot) {
  selected = selected === slot ? -1 : slot;
  markSelected();
  view.setDropTargets(selected >= 0);
  if (selected >= 0) sound.play('tap');
}

async function doPlace(slot, cell) {
  if (busy || !game || game.state.status !== 'playing') return false;
  const before = game.state;
  const action = { type: 'place', tray: slot, cell };
  const r = applyAction(before, action);
  if (r.error) return false;
  busy = true;
  const bestBefore = game.kind === 'daily' ? null : (levelStat(save, before.levelN)?.best ?? null);
  selected = -1;
  view.clearPreview();
  view.setDropTargets(false);
  view.setHover(-1);
  // Save first, so nothing is lost if the phone closes mid-animation.
  commit(before, r.state, action);
  game.state = r.state;
  renderTray(before.tray.map((t, i) => (i === slot ? null : t)));
  renderHud();
  $('undo-btn').disabled = true;
  $('restart-btn').disabled = true;
  try {
    await view.play(r.events, before.board, iceOf(before), locksOf(before));
  } finally {
    view.render(r.state.board, iceOf(r.state), locksOf(r.state));
    renderTray();
    busy = false;
    renderHud();
  }
  if (r.state.status !== 'playing') requestSync();
  if (r.state.status === 'won') {
    sound.play('win');
    const kind = game.kind;
    setTimeout(() => (kind === 'level' ? winModal(r.state) : kind === 'replay' ? replayWinModal(r.state, bestBefore) : dailyDoneModal()), FAST ? 0 : 450);
  } else if (r.state.status === 'lost') {
    sound.play('lose');
    setTimeout(() => (game.kind === 'daily' ? dailyDoneModal() : loseModal()), FAST ? 0 : 450);
  }
  return true;
}

function commit(before, after, action) {
  if (game.kind === 'level') save = updateLevelGame(save, before, after, action);
  else if (game.kind === 'replay') save = updateReplayGame(save, before, after, action);
  else save = updateDailyGame(save, game.key, before, after, action);
  persist();
}

async function doTurn(dir) {
  // Not mid-drag: the cell under the finger would turn away (R27).
  if (busy || !game || drag) return;
  busy = true;
  sound.play('tap');
  view.setHover(-1);
  try {
    await view.rotate(dir);
  } finally {
    busy = false;
  }
  view.setDropTargets(selected >= 0);
}

function doUndo() {
  if (busy || !game) return;
  const before = game.state;
  const r = applyAction(before, { type: 'undo' });
  if (r.error) return;
  commit(before, r.state, { type: 'undo' });
  game.state = r.state;
  closeModal();
  selected = -1;
  view.clearPreview();
  view.render(r.state.board, iceOf(r.state), locksOf(r.state));
  renderTray();
  renderHud();
  sound.play('tap');
}

// ---------------------------------------------------------------- input

function onSlotDown(e, slot) {
  sound.unlock();
  if (busy || !game || game.state.status !== 'playing' || !game.state.tray[slot]) return;
  e.preventDefault();
  cancelDrag();
  const target = e.currentTarget;
  target.setPointerCapture?.(e.pointerId);
  drag = { slot, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, cell: -1, target, lift: e.pointerType === 'mouse' ? 0 : TOUCH_LIFT };
  target.addEventListener('pointermove', onDragMove);
  target.addEventListener('pointerup', onDragUp);
  target.addEventListener('pointercancel', onDragCancel);
}

function onDragMove(e) {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
  if (!drag.moved) {
    drag.moved = true;
    selected = -1;
    markSelected();
    drag.target.classList.add('dragging');
    view.setDropTargets(true);
    showGhost(game.state.tray[drag.slot]);
  }
  const y = e.clientY - drag.lift;
  moveGhost(e.clientX, y);
  const cell = view.cellAt(e.clientX, y);
  const ok = view.isOpen(cell) ? cell : -1;
  if (ok !== drag.cell) {
    drag.cell = ok;
    view.setHover(ok);
    if (ok >= 0) {
      const r = applyAction(game.state, { type: 'place', tray: drag.slot, cell: ok });
      view.showPreview(ok, game.state.tray[drag.slot], r.events || null);
    } else {
      view.clearPreview();
    }
  }
}

function onDragUp(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { slot, moved, cell } = drag;
  cancelDrag();
  if (!moved) select(slot);
  else if (cell >= 0) doPlace(slot, cell);
}

function onDragCancel() {
  cancelDrag();
}

function cancelDrag() {
  if (drag) {
    const t = drag.target;
    t.removeEventListener('pointermove', onDragMove);
    t.removeEventListener('pointerup', onDragUp);
    t.removeEventListener('pointercancel', onDragCancel);
    t.classList.remove('dragging');
  }
  drag = null;
  $('ghost').classList.add('hidden');
  if (game) {
    view.clearPreview();
    view.setHover(-1);
    if (selected < 0) view.setDropTargets(false);
  }
}

function showGhost(stack) {
  const g = $('ghost');
  g.replaceChildren();
  const scale = view.pixelScale();
  g.setAttribute('viewBox', '-14 -44 28 58');
  g.style.width = `${28 * scale}px`;
  g.style.height = `${58 * scale}px`;
  g.dataset.scale = String(scale);
  drawStack(g, stack, 0, 0, { symbols: symbolsOn() });
  g.classList.remove('hidden');
}

function moveGhost(x, y) {
  const g = $('ghost');
  const scale = Number(g.dataset.scale) || 1;
  g.style.transform = `translate(${(x - 14 * scale).toFixed(1)}px, ${(y - 44 * scale).toFixed(1)}px)`;
}

$('board').addEventListener('click', (e) => {
  sound.unlock();
  if (busy || !game) return;
  const cell = view.cellAt(e.clientX, e.clientY);
  if (cell < 0) return;
  const ice = iceOf(game.state)[cell];
  const lock = locksOf(game.state)[cell];
  if (ice > 0) {
    toast(`Frozen: splash 10 next to it to melt the ice (${ice} ${ice === 1 ? 'layer' : 'layers'} left).`);
    return;
  }
  if (lock > 0 && !game.state.board[cell].length) {
    toast(`Locked: opens when you've splashed ${lock} tiles (${game.state.cleared} so far).`);
    return;
  }
  if (selected >= 0 && view.isOpen(cell)) doPlace(selected, cell);
});

// ---------------------------------------------------------------- modals

function openModal(...children) {
  const m = $('modal');
  m.replaceChildren(...children.filter(Boolean));
  $('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  $('modal-backdrop').classList.add('hidden');
  $('modal').replaceChildren();
}

function btns(...list) {
  return h('div', { class: 'modal-btns' }, ...list.filter(Boolean));
}

/** A card announcing the world that starts at level n (R24). */
function newWorldCard(n) {
  const t = themeFor(n);
  const { from, to } = themeRange(n);
  const art = h('div', { class: 'world-art', 'aria-hidden': 'true' });
  art.style.background = themeGradient(t.id);
  drawThemeSky(art, t.id, { bottom: true });
  return h(
    'div',
    { class: 'new-world', id: 'new-world', 'data-theme': t.id },
    art,
    h('div', { class: 'world-text' }, h('div', { class: 'world-title' }, `${t.emoji} ${t.welcome}`), h('div', { class: 'world-sub' }, `Levels ${from}–${to} have a brand-new look.`)),
  );
}

function winModal(state) {
  const firstTry = !state.attempt;
  const newWorld = themeFor(state.levelN + 1).id !== themeFor(state.levelN).id;
  if (newWorld) sound.play('world');
  openModal(
    h('div', { class: 'emoji' }, '🌺'),
    h('h2', {}, `Level ${state.levelN} complete!`),
    h('p', {}, `You splashed ${state.cleared} tiles in ${state.moves} moves.`),
    state.bestCombo >= 2 ? h('p', {}, `🔥 Best combo ×${state.bestCombo}`) : null,
    firstTry
      ? h('p', { class: 'small-note', id: 'score-note' }, `⭐ Your score: ${state.moves} moves on the first-try board.`)
      : h('p', { class: 'small-note', id: 'score-note' }, `Won on try ${state.attempt + 1}! Replay it from Levels to set a score on the first-try board.`),
    scoreList(state.levelN),
    newWorld ? newWorldCard(state.levelN + 1) : null,
    btns(
      h('button', { class: 'modal-btn coral', id: 'next-btn', onclick: () => playLevel() }, `Play Level ${state.levelN + 1}`),
      h('button', { class: 'modal-btn', onclick: goHome }, 'Home'),
    ),
  );
}

function undoButton() {
  const s = game.state;
  if (s.undoLeft <= 0 || !s.history.length) return null;
  return h('button', { class: 'modal-btn teal', id: 'modal-undo-btn', onclick: doUndo }, `Undo last move (${s.undoLeft} left)`);
}

/** R26: give up the game in progress (or just lost) and start the next try. */
function startNextTry() {
  const r = tryAgain(save, game, { levelFor, dailyLevel: getDaily });
  if (r.error) return;
  save = r.save;
  persist();
  startGame(game.kind, game.key, r.state);
}

/** R26: the top-bar Try again button asks first, since it counts as a try. */
function restartModal() {
  if (busy || !game || game.state.status !== 'playing') return;
  const n = game.state.levelN;
  const text = {
    level: `You'll get a new set of stacks. This counts as a try.`,
    replay: `Same board as before. This counts as another replay.`,
    daily: `Same board as before. This counts as another try.`,
  }[game.kind];
  const title = { level: `Start Level ${n} again?`, replay: `Replay Level ${n} from the start?`, daily: `Start the Daily Splash again?` }[game.kind];
  openModal(
    h('div', { class: 'emoji' }, '🔄'),
    h('h2', {}, title),
    h('p', {}, text),
    btns(
      h('button', { class: 'modal-btn coral', id: 'restart-confirm-btn', onclick: startNextTry }, 'Try again'),
      h('button', { class: 'modal-btn', id: 'restart-cancel-btn', onclick: closeModal }, 'Keep playing'),
    ),
  );
}

function loseModal() {
  const s = game.state;
  openModal(
    h('div', { class: 'emoji' }, '🌊'),
    h('h2', {}, "The board's full!"),
    h('p', {}, `You splashed ${s.cleared} of ${s.goal} tiles.`),
    btns(
      undoButton(),
      h('button', { class: 'modal-btn coral', id: 'retry-btn', onclick: startNextTry }, 'Try again'),
      h('button', { class: 'modal-btn', onclick: goHome }, 'Home'),
    ),
  );
}

function dailyDoneModal(keyIn) {
  const key = keyIn || game.key;
  const entry = save.daily[key];
  const last = entry && entry.last;
  if (!last) return;
  const text = shareText(key);
  const lost = game && game.kind === 'daily' && game.state.status === 'lost';
  openModal(
    h('div', { class: 'emoji' }, last.won ? '🎉' : '🌊'),
    h('h2', {}, last.won ? `Daily #${dailyNumber(key)} done!` : 'So close!'),
    h('p', {}, last.won ? `Splashed in ${last.moves} moves.` : `${last.cleared} of ${last.goal} tiles.`),
    h('div', { class: 'share-preview', id: 'share-preview' }, text),
    btns(
      h('button', { class: 'modal-btn coral', id: 'share-btn', onclick: () => shareDaily(key) }, 'Share with family'),
      lost ? undoButton() : null,
      h('button', { class: 'modal-btn teal', id: 'daily-again-btn', onclick: () => playDaily({ fresh: true }) }, last.won ? 'Play it again' : 'Try again'),
      save.family ? h('button', { class: 'modal-btn', id: 'daily-family-btn', onclick: familyModal }, 'Family results') : null,
      h('button', { class: 'modal-btn', onclick: goHome }, 'Home'),
    ),
  );
}

function shareUrl() {
  return location.origin + location.pathname.replace(/index\.html$/, '');
}

function shareText(key) {
  const last = save.daily[key].last;
  return dailyShareText({
    number: dailyNumber(key),
    pretty: prettyDate(key),
    won: last.won,
    moves: last.moves,
    cleared: last.cleared,
    goal: last.goal,
    tries: last.try,
    bestCombo: last.bestCombo,
    clearLog: last.clearLog,
    url: shareUrl(),
  });
}

async function shareDaily(key) {
  const text = shareText(key);
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied! Paste it into Messages.');
  } catch {
    openModal(
      h('h2', {}, 'Copy your result'),
      h('p', { class: 'small-note' }, 'Press and hold the text, choose Select All, then Copy.'),
      h('textarea', { readonly: true, id: 'share-fallback' }, text),
      btns(h('button', { class: 'modal-btn', onclick: closeModal }, 'Done')),
    );
  }
}

function howToModal(first = false) {
  const step = (n, text) => h('div', { class: 'howto-step' }, h('span', { class: 'num' }, n), h('p', {}, text));
  openModal(
    h('h2', {}, 'How to play'),
    step('1', 'Drag a stack from the bottom onto any empty spot. (Or tap a stack, then tap a spot.)'),
    step('2', 'When touching stacks show the same top color, those tiles all slide together onto one stack.'),
    step('3', 'Get 10 of one color on top and they splash away! Splash enough tiles to finish the level.'),
    step('4', "If the board fills up, use Undo or try again. Stuck? The circle arrow at the top starts a fresh try any time. There's no timer — take your time."),
    step('5', "Can't see behind a tall stack? The buttons beside the goal bar turn the board around."),
    save.seenTips.frozen ? step('❄', TIPS.frozen.text) : null,
    save.seenTips.locks ? step('🔒', TIPS.locks.text) : null,
    btns(
      h('button', { class: 'modal-btn coral', id: 'howto-ok', onclick: () => {
        if (!save.seenTutorial) {
          save.seenTutorial = true;
          persist();
        }
        closeModal();
      } }, first ? "Let's play!" : 'Got it'),
    ),
  );
}

function toggleRow(label, id, on, onChange) {
  const t = h('button', { class: 'toggle', role: 'switch', id, 'aria-checked': on ? 'true' : 'false', 'aria-label': label });
  t.addEventListener('click', () => {
    const v = t.getAttribute('aria-checked') !== 'true';
    t.setAttribute('aria-checked', v ? 'true' : 'false');
    onChange(v);
  });
  return h('div', { class: 'setting-row' }, h('span', {}, label), t);
}

/** Color symbols show when switched on, and always in color-blind mode (R25). */
function symbolsOn() {
  return save.settings.symbols || save.settings.colorblind;
}

/** Draw tiles in the colors the settings ask for (R25). */
function applyColors() {
  setPalette(paletteFor(save.settings));
  view.symbols = symbolsOn();
}

function settingsModal() {
  const symbolsRow = toggleRow('Color symbols', 'symbols-toggle', symbolsOn(), (v) => {
    save.settings.symbols = v;
    applyColors();
    persist();
  });
  const symbolsToggle = symbolsRow.querySelector('.toggle');
  symbolsToggle.disabled = save.settings.colorblind;
  openModal(
    h('h2', {}, 'Settings'),
    toggleRow('Sounds', 'sound-toggle', save.settings.sound, (v) => {
      save.settings.sound = v;
      sound.enabled = v;
      if (v) sound.unlock();
      persist();
    }),
    toggleRow('Color-blind mode', 'colorblind-toggle', save.settings.colorblind, (v) => {
      save.settings.colorblind = v;
      applyColors();
      symbolsToggle.disabled = v;
      symbolsToggle.setAttribute('aria-checked', symbolsOn() ? 'true' : 'false');
      persist();
    }),
    h('p', { class: 'small-note' }, 'Uses colors that stay different with red-green and blue-yellow color blindness, and always shows the symbols.'),
    symbolsRow,
    h('p', { class: 'small-note' }, 'Symbols put a shape on each color, to tell similar colors apart.'),
    btns(
      h('button', { class: 'modal-btn teal', id: 'backup-btn', onclick: backupModal }, 'Back up my progress'),
      h('button', { class: 'modal-btn', id: 'restore-btn', onclick: restoreModal }, 'Restore from a backup'),
      startOverButton(),
      h('button', { class: 'modal-btn coral', onclick: closeModal }, 'Done'),
    ),
    h('p', { class: 'version' }, `Version ${VERSION}`),
  );
}

/** Start the levels over from level 1. Asks twice: it can't be undone (except from a backup). */
function startOverButton() {
  const b = h('button', { class: 'modal-btn', id: 'start-over-btn' }, 'Start over from Level 1');
  b.addEventListener('click', () => {
    if (b.dataset.confirm !== 'yes') {
      b.dataset.confirm = 'yes';
      b.textContent = `Yes, leave Level ${save.level} and start over`;
      return;
    }
    save = startOver(save);
    persist();
    closeModal();
    goHome();
    toast('Back to Level 1. Have fun!');
    requestSync();
  });
  return b;
}

function backupModal() {
  const code = makeBackupCode(save);
  const ta = h('textarea', { readonly: true, id: 'backup-code' }, code);
  openModal(
    h('h2', {}, 'Your backup code'),
    h('p', { class: 'small-note' }, 'Copy this code and keep it somewhere safe, like a note or a text to yourself. It saves your level, stats and settings.'),
    ta,
    btns(
      h('button', { class: 'modal-btn coral', id: 'copy-backup-btn', onclick: async () => {
        try {
          await navigator.clipboard.writeText(code);
          toast('Backup code copied!');
        } catch {
          ta.focus();
          ta.select();
          toast('Press and hold the code, then Copy.');
        }
      } }, 'Copy code'),
      h('button', { class: 'modal-btn', onclick: settingsModal }, 'Back'),
    ),
  );
}

function restoreModal() {
  const ta = h('textarea', { id: 'restore-code', placeholder: 'Paste your backup code here' });
  ta.style.userSelect = 'text';
  const msg = h('p', { class: 'small-note', id: 'restore-msg' }, 'This replaces the progress on this phone.');
  const go = h('button', { class: 'modal-btn coral', id: 'restore-go' }, 'Restore');
  go.addEventListener('click', () => {
    const r = readBackupCode(ta.value);
    if (r.error) {
      msg.textContent = "That code didn't work. Make sure you copied all of it.";
      return;
    }
    if (go.dataset.confirm !== 'yes') {
      go.dataset.confirm = 'yes';
      go.textContent = `Yes, restore Level ${r.save.level}`;
      msg.textContent = `The backup is at Level ${r.save.level}. Tap again to restore it.`;
      return;
    }
    save = { ...r.save, family: save.family }; // this phone stays in its family
    sound.enabled = save.settings.sound;
    persist();
    goHome();
    toast(`Restored! You're on Level ${save.level}.`);
    requestSync();
  });
  openModal(h('h2', {}, 'Restore progress'), msg, ta, btns(go, h('button', { class: 'modal-btn', onclick: settingsModal }, 'Back')));
}

// ---------------------------------------------------------------- levels and replays (R22, R23)

const LEVEL_GROUP = 50;

function playReplay(n, { fresh = false } = {}) {
  const r = beginReplay(save, n, levelFor, { fresh });
  if (r.error) return;
  save = r.save;
  persist();
  startGame('replay', null, r.state);
}

/** Everyone's records for comparing scores: the family's cached ones plus this phone's own, fresh. */
function familyRecords() {
  if (!save.family) return [];
  const myId = playerId(save.family.name);
  return familyCache()
    .records.filter((r) => playerId(r.name) !== myId)
    .concat([myRecord()]);
}

/** One line of a player's score on a level, e.g. "won on try 3 · replayed 2×". */
function scoreDetail(r) {
  const bits = [];
  if (r.tries > 0) bits.push(r.tries === 1 ? 'won on try 1' : `won on try ${r.tries}`);
  if (r.replays > 0) bits.push(`replayed ${r.replays}×`);
  return bits.join(' · ');
}

/** The family's scores on level n (only when in a family and someone else has played it). Refreshes after a sync. */
function scoreList(n) {
  if (!save.family) return null;
  const list = h('ol', { class: 'score-list', id: 'score-list' });
  const draw = () => {
    const rows = levelScores(familyRecords(), n, { myId: playerId(save.family.name) });
    list.classList.toggle('hidden', rows.length < 2);
    list.replaceChildren(
      h('li', { class: 'score-head' }, 'Family on this board'),
      ...rows.map((r) =>
        h(
          'li',
          { class: 'score-row' + (r.me ? ' me' : '') },
          h('span', { class: 'sc-name' }, (r.top ? '🏆 ' : '') + r.name + (r.me ? ' (you)' : '')),
          h('span', { class: 'sc-best' }, r.best === null ? 'no score' : `${r.best} moves`),
          h('span', { class: 'sc-detail' }, scoreDetail(r)),
        ),
      ),
    );
  };
  draw();
  if (syncing) syncing.then(() => document.body.contains(list) && draw());
  return list;
}

function replayWinModal(state, bestBefore) {
  const m = state.moves;
  const note =
    bestBefore === null ? '⭐ Your first score on this board!' : m < bestBefore ? `⭐ New best! (was ${bestBefore} moves)` : m === bestBefore ? 'You tied your best.' : `Your best is still ${bestBefore} moves.`;
  openModal(
    h('div', { class: 'emoji' }, '🏝️'),
    h('h2', {}, 'Replay complete!'),
    h('p', {}, `Level ${state.levelN} in ${m} moves.`),
    h('p', { class: 'small-note', id: 'score-note' }, note),
    scoreList(state.levelN),
    btns(
      h('button', { class: 'modal-btn coral', id: 'replay-again-btn', onclick: () => playReplay(state.levelN, { fresh: true }) }, 'Replay again'),
      h('button', { class: 'modal-btn teal', id: 'levels-back-btn', onclick: () => levelsModal(groupOf(state.levelN)) }, 'Levels'),
      h('button', { class: 'modal-btn', onclick: goHome }, 'Home'),
    ),
  );
}

const groupOf = (n) => Math.floor((n - 1) / LEVEL_GROUP);

/** Levels this phone holds the family best on (R22: only levels with 2+ bests). */
function myFamilyBests() {
  const out = new Set();
  if (!save.family) return out;
  const records = familyRecords();
  const myId = playerId(save.family.name);
  for (const k of Object.keys(save.levelStats)) {
    const rows = levelScores(records, Number(k), { myId });
    if (rows.filter((r) => r.best !== null).length >= 2 && rows.some((r) => r.me && r.top)) out.add(Number(k));
  }
  return out;
}

function levelsModal(groupIn) {
  const won = save.level - 1;
  if (won < 1) {
    openModal(
      h('h2', {}, 'Levels'),
      h('p', {}, 'Win Level 1 and it shows up here, ready to replay.'),
      btns(h('button', { class: 'modal-btn coral', onclick: closeModal }, 'OK')),
    );
    return;
  }
  const groups = groupOf(won) + 1;
  const group = Math.min(groups - 1, Math.max(0, groupIn ?? groups - 1));
  const tops = myFamilyBests();
  const from = group * LEVEL_GROUP + 1;
  const to = Math.min(won, from + LEVEL_GROUP - 1);
  const grid = h('div', { class: 'level-grid', id: 'level-grid' });
  for (let n = from; n <= to; n++) {
    const st = levelStat(save, n);
    grid.append(
      h(
        'button',
        { class: 'lvl-btn' + (tops.has(n) ? ' top' : ''), 'data-level': n, 'aria-label': `Level ${n}` + (st && st.best !== null ? `, best ${st.best} moves` : ''), onclick: () => levelDetailModal(n) },
        h('span', { class: 'lvl-n' }, String(n)),
        h('span', { class: 'lvl-best' }, tops.has(n) ? `🏆${st.best}` : st && st.best !== null ? `${st.best}` : '–'),
      ),
    );
  }
  const tabs =
    groups > 1
      ? h(
          'div',
          { class: 'group-tabs' },
          ...Array.from({ length: groups }, (_, g) =>
            h('button', { class: 'group-btn' + (g === group ? ' on' : ''), 'data-group': g, 'aria-label': `${themeFor(g * LEVEL_GROUP + 1).name}, levels ${g * LEVEL_GROUP + 1} to ${(g + 1) * LEVEL_GROUP}`, onclick: () => levelsModal(g) }, `${themeFor(g * LEVEL_GROUP + 1).emoji} ${g * LEVEL_GROUP + 1}–${(g + 1) * LEVEL_GROUP}`),
          ),
        )
      : null;
  openModal(
    h('h2', {}, 'Levels'),
    h('p', { class: 'small-note' }, 'Tap a level to replay it. The number under it is your fewest moves on its first-try board, the same board everyone gets.'),
    tabs,
    grid,
    btns(h('button', { class: 'modal-btn coral', onclick: closeModal }, 'Close')),
  );
}

function levelDetailModal(n) {
  const st = levelStat(save, n) || { best: null, tries: 0, replays: 0 };
  const lvl = levelFor(n);
  const resuming = save.replayGame && save.replayGame.levelN === n && save.replayGame.moves > 0;
  const detail = scoreDetail(st);
  openModal(
    h('h2', {}, `Level ${n}`),
    h('p', { class: 'small-note' }, lvl.name),
    h('p', { id: 'my-score' }, st.best === null ? 'No score yet: win a replay to set one.' : `Your best: ${st.best} moves`),
    detail ? h('p', { class: 'small-note', id: 'my-detail' }, detail[0].toUpperCase() + detail.slice(1)) : null,
    scoreList(n),
    btns(
      h('button', { class: 'modal-btn coral', id: 'replay-btn', onclick: () => playReplay(n) }, resuming ? 'Resume replay' : 'Replay'),
      h('button', { class: 'modal-btn teal', id: 'levels-back-btn', onclick: () => levelsModal(groupOf(n)) }, 'Back to levels'),
    ),
  );
}

// ---------------------------------------------------------------- family

const FAMILY_CACHE_KEY = 'kits-color-splash/family-cache';
const SYNC_PENDING_KEY = 'kits-color-splash/sync-pending';
let syncing = null;
let syncAgain = false;

function familyCache() {
  try {
    const c = JSON.parse(localStorage.getItem(FAMILY_CACHE_KEY) || 'null');
    if (c && c.code === save.family?.code && Array.isArray(c.records)) return c;
  } catch {
    // ignore a damaged cache
  }
  return { code: save.family?.code, records: [], fetched: '' };
}

function myRecord() {
  const key = todayKey();
  return playerRecord(save, { name: save.family.name, backup: makeBackupCode(save), todayKey: key, now: new Date().toISOString(), streak: dailyStreak(save, key) });
}

/** Mark that the family should get this phone's latest progress, and try now. */
function requestSync() {
  if (!save.family) return;
  try {
    localStorage.setItem(SYNC_PENDING_KEY, '1');
  } catch {
    // storage full: we'll still try now
  }
  syncFamily();
}

/** Upload this phone's record, then fetch the family's. Quiet: never interrupts play. */
async function syncFamily() {
  if (!save.family || !cloudReady()) return { error: 'off' };
  if (syncing) {
    syncAgain = true;
    return syncing;
  }
  syncing = (async () => {
    const { code } = save.family;
    const put = await putRecord(code, myRecord());
    if (!put.error) {
      try {
        localStorage.removeItem(SYNC_PENDING_KEY);
      } catch {
        // ignore
      }
    }
    const list = await listFamily(code);
    if (!list.error) {
      try {
        localStorage.setItem(FAMILY_CACHE_KEY, JSON.stringify({ code, records: list.records, fetched: new Date().toISOString() }));
      } catch {
        // ignore: the leaderboard just won't be cached
      }
    }
    return put.error ? put : list;
  })();
  const result = await syncing;
  syncing = null;
  if (syncAgain) {
    syncAgain = false;
    return syncFamily();
  }
  return result;
}

function syncIfPending() {
  let pending = false;
  try {
    pending = localStorage.getItem(SYNC_PENDING_KEY) === '1';
  } catch {
    // ignore
  }
  if (pending) syncFamily();
}

function agoText(iso) {
  const t = Date.parse(iso);
  if (!t) return '';
  const min = Math.round((Date.now() - t) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 60 * 24) return `${Math.round(min / 60)} h ago`;
  return prettyDate(new Date(t).toISOString().slice(0, 10));
}

function familyModal() {
  if (!cloudReady()) {
    openModal(
      h('h2', {}, 'Family leaderboard'),
      h('p', {}, "Family sync isn't switched on yet. Once it is, you'll see everyone's level and daily results here."),
      btns(h('button', { class: 'modal-btn coral', onclick: closeModal }, 'OK')),
    );
    return;
  }
  if (!save.family) joinModal();
  else boardModal();
}

function joinModal() {
  const name = h('input', { id: 'family-name', type: 'text', maxlength: '20', autocomplete: 'off', autocapitalize: 'words', placeholder: 'Your name (like Kit or Mom)' });
  const code = h('input', { id: 'family-code', type: 'text', maxlength: '12', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'Family code' });
  const msg = h('p', { class: 'small-note', id: 'family-msg' }, 'Your level and daily results show on the family leaderboard, and your progress is backed up automatically.');
  const go = h('button', { class: 'modal-btn coral', id: 'family-join' }, 'Join');
  go.addEventListener('click', async () => {
    const n = cleanName(name.value);
    const c = cleanCode(code.value);
    if (!n) return void (msg.textContent = 'Pick a name with letters or numbers (up to 20).');
    if (!c) return void (msg.textContent = 'Type the family code (letters and numbers).');
    go.disabled = true;
    go.textContent = 'Joining…';
    const r = await listFamily(c);
    go.disabled = false;
    go.textContent = 'Join';
    if (r.error) {
      msg.textContent =
        r.error === 'refused'
          ? "That family code didn't work. Check it and try again."
          : r.error === 'offline'
            ? "No internet right now. Try again when you're online."
            : 'Something went wrong. Try again in a minute.';
      return;
    }
    const mine = r.records.find((x) => playerId(x.name) === playerId(n));
    if (mine) welcomeBackModal(n, c, mine);
    else joinAs(n, c);
  });
  openModal(h('h2', {}, 'Join your family'), name, code, msg, btns(go, h('button', { class: 'modal-btn', onclick: closeModal }, 'Not now')));
}

function joinAs(name, code, restored = null) {
  if (restored) {
    save = { ...restored, family: { name, code } };
    sound.enabled = save.settings.sound;
  } else {
    save = { ...save, family: { name, code } };
  }
  persist();
  renderHome();
  requestSync();
  boardModal({ refresh: false });
}

function welcomeBackModal(name, code, record) {
  const restored = readBackupCode(record.backup);
  if (restored.error) return joinAs(name, code);
  const theirs = restored.save.level;
  openModal(
    h('h2', {}, `Welcome back, ${record.name}!`),
    h('p', {}, `The family has you on Level ${theirs}. This phone is on Level ${save.level}. Which one do you want to keep?`),
    btns(
      h('button', { class: 'modal-btn coral', id: 'family-use-cloud', onclick: () => joinAs(name, code, restored.save) }, `Use Level ${theirs} from the family`),
      h('button', { class: 'modal-btn', id: 'family-keep-phone', onclick: () => joinAs(name, code) }, `Keep this phone's Level ${save.level}`),
    ),
  );
}

function boardModal({ refresh = true } = {}) {
  const list = h('ol', { class: 'family-list', id: 'family-list' });
  const status = h('p', { class: 'small-note', id: 'family-status' });
  const draw = (cache, note) => {
    const myId = playerId(save.family.name);
    const records = cache.records.filter((r) => playerId(r.name) !== myId).concat([myRecord()]);
    const rows = leaderboard(records, { todayKey: todayKey(), myId });
    list.replaceChildren(
      ...rows.map((r) =>
        h(
          'li',
          { class: 'family-row' + (r.me ? ' me' : '') },
          h('span', { class: 'fam-name' }, r.name + (r.me ? ' (you)' : '')),
          h('span', { class: 'fam-level' }, `Level ${r.level}`),
          h('span', { class: 'fam-daily' }, `Daily: ${todayText(r.today)}` + (r.streak >= 2 ? ` · 🔥${r.streak}` : '') + (r.bests > 0 ? ` · 🏆${r.bests}` : '')),
        ),
      ),
    );
    status.textContent = note || (cache.fetched ? `Updated ${agoText(cache.fetched)}` : '');
  };
  const refreshBtn = h('button', { class: 'modal-btn teal', id: 'family-refresh' }, 'Refresh');
  const doRefresh = async () => {
    refreshBtn.disabled = true;
    status.textContent = 'Updating…';
    const r = await syncFamily();
    refreshBtn.disabled = false;
    if (!document.body.contains(list)) return;
    const cache = familyCache();
    if (r.error === 'offline') draw(cache, cache.fetched ? `No internet. Showing the update from ${agoText(cache.fetched)}.` : 'No internet. Your progress will be sent when you are back online.');
    else if (r.error === 'refused') draw(cache, "The family code didn't work. Leave the family and join again with the right code.");
    else if (r.error) draw(cache, "Couldn't reach the family. We'll try again later.");
    else draw(cache);
  };
  refreshBtn.addEventListener('click', doRefresh);
  const leave = h('button', { class: 'modal-btn', id: 'family-leave' }, 'Leave family on this phone');
  leave.addEventListener('click', () => {
    if (leave.dataset.confirm !== 'yes') {
      leave.dataset.confirm = 'yes';
      leave.textContent = 'Yes, leave (your progress stays)';
      return;
    }
    save = { ...save, family: null };
    persist();
    closeModal();
    toast('This phone left the family.');
  });
  openModal(
    h('h2', {}, 'Family leaderboard'),
    h('p', { class: 'small-note' }, `You're ${save.family.name} · family ${save.family.code}`),
    list,
    h('p', { class: 'small-note' }, '🏆 = levels where you have the fewest moves in the family (see Levels).'),
    status,
    btns(refreshBtn, h('button', { class: 'modal-btn coral', onclick: closeModal }, 'Close'), leave),
  );
  draw(familyCache());
  if (refresh) doRefresh();
  else if (syncing) syncing.then(() => document.body.contains(list) && draw(familyCache()));
}

window.addEventListener('online', syncIfPending);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncIfPending();
});

// ---------------------------------------------------------------- toast / banner

let toastTimer = 0;
function toast(text, action) {
  const t = $('toast');
  t.replaceChildren(text);
  if (action) {
    const b = h('button', { onclick: action.run }, action.label);
    t.append(b);
  }
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), action ? 15000 : 2600);
}

function showBanner(text) {
  if (FAST) return;
  const b = $('banner');
  b.textContent = text;
  b.classList.add('hidden');
  void b.offsetWidth; // restart the animation
  b.classList.remove('hidden');
  setTimeout(() => b.classList.add('hidden'), 950);
}

// ---------------------------------------------------------------- wiring

$('play-btn').addEventListener('click', () => {
  sound.unlock();
  playLevel();
});
$('daily-btn').addEventListener('click', () => {
  sound.unlock();
  playDaily();
});
$('daily-share-btn').addEventListener('click', () => shareDaily(todayKey()));
$('howto-btn').addEventListener('click', () => howToModal(false));
$('levels-btn').addEventListener('click', () => levelsModal());
$('family-btn').addEventListener('click', familyModal);
$('settings-btn').addEventListener('click', settingsModal);
$('home-btn').addEventListener('click', goHome);
$('undo-btn').addEventListener('click', doUndo);
$('restart-btn').addEventListener('click', restartModal);
$('turn-left-btn').addEventListener('click', () => doTurn(-1));
$('turn-right-btn').addEventListener('click', () => doTurn(1));
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !game) renderHome();
});

applyTheme(themeFor(save.level).id, $('sky'));
drawLogo($('logo-art'), PALETTE.map((p) => p.hex));
renderHome();
showScreen('home');
askPersistent();
if (save.family) syncFamily(); // quiet: shares the latest progress and fetches the family's

if ('serviceWorker' in navigator && !params.has('nosw')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    toast('A new version is ready.', { label: 'Update', run: () => location.reload() });
  });
}

if (TEST) {
  window.__kcs = {
    get state() {
      return game ? game.state : null;
    },
    get save() {
      return save;
    },
    get busy() {
      return busy;
    },
    place: doPlace,
    version: VERSION,
  };
}
