import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, normalizeSave, makeBackupCode, readBackupCode } from '../../web/engine/save.js';
import { beginLevel, retryLevel, updateLevelGame, beginReplay, updateReplayGame, levelStat, startOver } from '../../web/engine/progress.js';
import { levelFor } from '../../web/engine/catalog.js';
import { applyAction, emptyCells } from '../../web/engine/engine.js';
import { chooseMove } from '../../web/engine/bot.js';
import { encodeLevelStats, decodeLevelStats, levelScores, familyBests, playerRecord, validRecord, toFirestore, fromFirestore, leaderboard, LIMITS } from '../../web/engine/family.js';

/** Play a game to its end with the bot, reporting each move. */
function playOut(state, onEach) {
  let s = state;
  while (s.status === 'playing') {
    const action = { type: 'place', ...chooseMove(s) };
    const next = applyAction(s, action).state;
    onEach(s, next, action);
    s = next;
  }
  return s;
}

/** Play into the ground: first tray stack on the first open cell. */
function playToLoss(state, onEach) {
  let s = state;
  while (s.status === 'playing') {
    const action = { type: 'place', tray: s.tray.findIndex(Boolean), cell: emptyCells(s)[0] };
    const next = applyAction(s, action).state;
    onEach(s, next, action);
    s = next;
  }
  return s;
}

const roundTrip = (save) => normalizeSave(JSON.parse(JSON.stringify(save)));

test('R22 a first-try win records the tries and the moves as the best', () => {
  let save = defaultSave();
  const r = beginLevel(save, levelFor);
  save = r.save;
  const end = playOut(r.state, (b, a, act) => (save = updateLevelGame(save, b, a, act)));
  assert.equal(end.status, 'won');
  assert.deepEqual(levelStat(save, 1), { best: end.moves, tries: 1, replays: 0 });
  assert.deepEqual(roundTrip(save), save);
});

test('R22 a first win on a later try records the tries but no best', () => {
  let save = defaultSave();
  save.level = 40;
  let r = beginLevel(save, levelFor);
  save = r.save;
  playToLoss(r.state, (b, a, act) => (save = updateLevelGame(save, b, a, act)));
  r = retryLevel(save, levelFor);
  save = r.save;
  r = retryLevel(save, levelFor);
  save = r.save;
  assert.equal(r.state.attempt, 2);
  // Win this third try (the bot may need help: retry until it wins).
  let end;
  for (let i = 0; i < 20; i++) {
    end = playOut(r.state, (b, a, act) => (save = updateLevelGame(save, b, a, act)));
    if (end.status === 'won') break;
    r = retryLevel(save, levelFor);
    save = r.save;
  }
  assert.equal(end.status, 'won');
  const st = levelStat(save, 40);
  assert.equal(st.tries, end.attempt + 1);
  assert.ok(st.tries >= 3);
  assert.equal(st.best, null, 'not the shared first-try deal, so no best');
  assert.equal(st.replays, 0);
  assert.equal(save.level, 41);
});

test('R23 a replay deals the first-try deal, counts each try, and never touches progress', () => {
  let save = defaultSave();
  save.level = 30;
  const lv = beginLevel(save, levelFor);
  save = lv.save;
  const firstTry = newFirstTry(20);
  const rp = beginReplay(save, 20, levelFor);
  assert.equal(rp.resumed, false);
  assert.equal(rp.state.mode, 'replay');
  assert.equal(rp.state.attempt, 0);
  assert.deepEqual(rp.state.tray, firstTry.tray, 'same deal as anyone\'s first try');
  assert.deepEqual(rp.state.board, firstTry.board);
  save = rp.save;
  assert.equal(levelStat(save, 20).replays, 1);
  // Play into the ground; the level game and current level are untouched.
  const lost = playToLoss(rp.state, (b, a, act) => (save = updateReplayGame(save, b, a, act)));
  assert.equal(lost.status, 'lost');
  assert.equal(save.level, 30);
  assert.deepEqual(save.levelGame, lv.state);
  assert.equal(save.replayGame.status, 'lost', 'a lost replay stays so undo is offered');
  assert.equal(beginReplay(save, 20, levelFor).resumed, true);
  // Try again: the same deal again, and a second replay counted.
  const again = beginReplay(save, 20, levelFor, { fresh: true });
  assert.deepEqual(again.state.tray, firstTry.tray);
  assert.equal(again.state.moves, 0);
  assert.equal(levelStat(again.save, 20).replays, 2);
  assert.deepEqual(roundTrip(again.save), again.save);
});

function newFirstTry(n) {
  return beginLevel({ ...defaultSave(), level: n }, levelFor).state;
}

test('R22 R23 winning a replay sets or improves the best; a worse win keeps it', () => {
  let save = defaultSave();
  save.level = 10;
  save.levelStats = { 5: [null, 3, 0] };
  save = normalizeSave(save);
  let rp = beginReplay(save, 5, levelFor);
  save = rp.save;
  const end = playOut(rp.state, (b, a, act) => (save = updateReplayGame(save, b, a, act)));
  assert.equal(end.status, 'won');
  assert.deepEqual(levelStat(save, 5), { best: end.moves, tries: 3, replays: 1 });
  assert.equal(save.replayGame, null);
  assert.equal(save.level, 10);
  // A pretend better score stays when a later win takes more moves.
  save.levelStats[5][0] = 2;
  rp = beginReplay(save, 5, levelFor);
  save = rp.save;
  playOut(rp.state, (b, a, act) => (save = updateReplayGame(save, b, a, act)));
  assert.equal(levelStat(save, 5).best, 2);
  assert.equal(levelStat(save, 5).replays, 2);
});

test('R23 only levels below the current level can be replayed', () => {
  const save = { ...defaultSave(), level: 5 };
  assert.equal(beginReplay(save, 5, levelFor).error, 'not-unlocked');
  assert.equal(beginReplay(save, 0, levelFor).error, 'not-unlocked');
  assert.equal(beginReplay(save, 2.5, levelFor).error, 'not-unlocked');
  assert.ok(beginReplay(save, 4, levelFor).state);
});

test('R22 R23 saves: bad scores and replay games are dropped; backups keep scores, not the replay game; start over clears them', () => {
  const raw = {
    level: 12,
    levelStats: { 3: [14, 1, 2], 4: [null, 2, 0], x: [1, 1, 1], 5: [0, 1, 1], 6: [10, -1, 0], 7: 'bad', 8: [9, 1] },
  };
  const s = normalizeSave(raw);
  assert.deepEqual(s.levelStats, { 3: [14, 1, 2], 4: [null, 2, 0] });
  // A replay game for a level not below the current level is dropped.
  const rp = beginReplay(s, 11, levelFor).save;
  assert.equal(roundTrip(rp).replayGame.levelN, 11);
  assert.equal(normalizeSave({ ...rp, level: 11 }).replayGame, null);
  // Backups keep scores but not the replay in progress.
  const restored = readBackupCode(makeBackupCode(rp)).save;
  assert.deepEqual(restored.levelStats, rp.levelStats);
  assert.equal(restored.replayGame, null);
  // Start over is a fresh play-through.
  const o = startOver(rp);
  assert.deepEqual(o.levelStats, {});
  assert.equal(o.replayGame, null);
});

test('R22 family: level scores travel in the record and come back the same', () => {
  const stats = { 1: [12, 1, 0], 2: [null, 4, 0], 30: [21, 2, 5] };
  const text = encodeLevelStats(stats);
  assert.equal(text, '1:12:1:0,2::4:0,30:21:2:5');
  assert.deepEqual(decodeLevelStats(text), stats);
  assert.deepEqual(decodeLevelStats('junk,3:x:1:0,4:5:1:0,,5:-2:1:1'), { 4: [5, 1, 0] });
  assert.deepEqual(decodeLevelStats(undefined), {});
  // A long play-through still fits the cloud limit (the lowest levels go first).
  const many = {};
  for (let n = 1; n <= 5000; n++) many[n] = [100 + (n % 50), 12, 340];
  const big = encodeLevelStats(many);
  assert.ok(big.length <= LIMITS.levels);
  assert.ok(decodeLevelStats(big)[5000], 'the newest levels are kept');

  const save = normalizeSave({ level: 31, levelStats: stats });
  const r = playerRecord(save, { name: 'Kit', backup: makeBackupCode(save), todayKey: '2026-12-16', now: '2026-12-16T10:00:00.000Z' });
  assert.equal(r.levels, text);
  assert.ok(validRecord(r));
  assert.deepEqual(fromFirestore(toFirestore(r)), r);
  // Records from version 1.2 phones have no scores and still count.
  const old = { ...r, v: 1 };
  delete old.levels;
  const doc = toFirestore(old);
  assert.equal(doc.fields.levels, undefined);
  assert.deepEqual(fromFirestore(doc), { ...old, levels: '' });
  assert.equal(validRecord({ ...r, levels: 'x'.repeat(LIMITS.levels + 1) }), false);
});

function rec(name, level, stats) {
  return { name, level, summary: '{}', backup: 'KCS1.x.y', updated: '2026-12-16T10:00:00.000Z', v: 2, levels: encodeLevelStats(stats) };
}

test('R22 family: scores on a level sort fewest moves first, and the family best is marked (ties share)', () => {
  const records = [
    rec('Kit', 40, { 7: [14, 1, 3], 8: [20, 1, 0] }),
    rec('Mom', 60, { 7: [17, 2, 0], 8: [20, 1, 1] }),
    rec('Sis', 9, { 7: [null, 5, 0], 8: [22, 3, 0] }),
    rec('Dad', 3, {}),
  ];
  const rows = levelScores(records, 7, { myId: 'mom' });
  assert.deepEqual(
    rows.map((r) => [r.name, r.best, r.tries, r.replays, r.top, r.me]),
    [
      ['Kit', 14, 1, 3, true, false],
      ['Mom', 17, 2, 0, false, true],
      ['Sis', null, 5, 0, false, false],
    ],
  );
  const tie = levelScores(records, 8, {});
  assert.deepEqual(tie.filter((r) => r.top).map((r) => r.name), ['Kit', 'Mom']);
  // Family bests: level 7 Kit, level 8 Kit and Mom share it.
  const bests = familyBests(records);
  assert.equal(bests.get('kit'), 2);
  assert.equal(bests.get('mom'), 1);
  assert.equal(bests.get('sis') || 0, 0);
  // A level only one person has a best on doesn't count.
  assert.equal(familyBests([rec('Kit', 5, { 1: [9, 1, 0] }), rec('Mom', 2, {})]).get('kit') || 0, 0);
  // The leaderboard shows each player's family bests.
  const board = leaderboard(records, { todayKey: '2026-12-16', myId: 'kit' });
  assert.deepEqual(board.map((r) => [r.name, r.bests]), [['Mom', 1], ['Kit', 2], ['Sis', 0], ['Dad', 0]]);
});
