// Play lots of games and check every rule invariant after every move.
//   npm run simulate              (default: every level, 3000 random games, 1000 with extra obstacles, 60 dailies)
//   npm run simulate -- 2000      (random games per batch)
// Prints any failing level/seed and exits with code 1 if anything broke.

import { LEVELS } from '../web/data/levels.js';
import { levelFor } from '../web/engine/catalog.js';
import { dailyLevel, DAILY_EPOCH } from '../web/engine/daily.js';
import { nextDay } from '../web/engine/calendar.js';
import { newGame, applyAction, checkInvariants, emptyCells } from '../web/engine/engine.js';
import { chooseMove } from '../web/engine/bot.js';
import { Rng } from '../web/engine/rng.js';

const randomGames = Number(process.argv[2]) || 3000;
const failures = [];
let moves = 0;
let games = 0;
let stuck = 0;
const t0 = Date.now();

function check(s, where) {
  const problems = checkInvariants(s);
  if (problems.length) throw new Error(`${where}: ${problems.join('; ')}`);
  if (s.status === 'playing') {
    const anyMove = s.tray.some(Boolean) && emptyCells(s).length > 0;
    if (!anyMove) {
      stuck++;
      throw new Error(`${where}: stuck (playing but no move possible)`);
    }
  }
}

function play(level, attempt, picker, label) {
  let s = newGame(level, { attempt, mode: level.daily ? 'daily' : 'level' });
  check(s, `${label} start`);
  let guard = 0;
  while (s.status === 'playing' && guard++ < 2000) {
    const m = picker(s);
    const r = applyAction(s, { type: 'place', ...m });
    if (r.error) throw new Error(`${label}: engine refused a legal-looking move ${JSON.stringify(m)}: ${r.error}`);
    s = r.state;
    moves++;
    check(s, `${label} move ${s.moves}`);
    if (picker.rng && s.undoLeft > 0 && picker.rng.chance(4)) {
      const u = applyAction(s, { type: 'undo' });
      if (u.state) {
        s = u.state;
        check(s, `${label} after undo`);
      }
    }
  }
  if (s.status === 'playing') throw new Error(`${label}: game never ended`);
  games++;
  return s;
}

function randomPicker(seed) {
  const rng = new Rng(seed);
  const f = (s) => {
    const slots = s.tray.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
    return { tray: rng.pick(slots), cell: rng.pick(emptyCells(s)) };
  };
  f.rng = rng;
  return f;
}

function run(label, fn) {
  try {
    fn();
  } catch (e) {
    failures.push(`${label}: ${e.message}`);
  }
}

// 1. The bot plays attempt 7 (never used for tuning) of every tuned level.
for (const l of LEVELS) run(`level ${l.n} bot`, () => play(l, 7, chooseMove, `level ${l.n}`));
// 2. Random players (with random undos) on random levels, tuned and endless.
const pick = new Rng(2026);
for (let i = 0; i < randomGames; i++) {
  const n = 1 + pick.int(900);
  run(`level ${n} random #${i}`, () => play(levelFor(n), pick.int(50), randomPicker(1000 + i), `level ${n} random #${i}`));
}
// 3. Stress test: extra frozen stacks (R20) and locked spaces (R21) on real
// levels, with random players and the bot.
const obs = new Rng(77);
for (let i = 0; i < Math.ceil(randomGames / 3); i++) {
  const n = 1 + obs.int(600);
  const base = levelFor(n);
  const lvl = {
    ...base,
    frozen: obs.int(6),
    iceMax: 1 + obs.int(3),
    locks: Array.from({ length: obs.int(4) }, () => 5 + obs.int(Math.max(5, base.goal))),
  };
  const picker = i % 4 === 0 ? chooseMove : randomPicker(5000 + i);
  run(`obstacles level ${n} #${i}`, () => play(lvl, obs.int(50), picker, `obstacles level ${n} #${i}`));
}
// 4. Sixty days of dailies with the bot and a random player.
let key = DAILY_EPOCH;
for (let d = 0; d < 60; d++) {
  const lvl = dailyLevel(key);
  run(`daily ${key} bot`, () => {
    const end = play(lvl, 0, chooseMove, `daily ${key}`);
    if (end.status !== 'won') throw new Error('bot could not win the daily');
  });
  run(`daily ${key} random`, () => play(lvl, 0, randomPicker(d), `daily ${key} random`));
  key = nextDay(key);
}

const secs = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`Simulated ${games} games, ${moves} moves in ${secs}s.`);
console.log(`Stuck games: ${stuck}`);
if (failures.length) {
  console.log(`FAILURES (${failures.length}):`);
  for (const f of failures.slice(0, 50)) console.log(`  ${f}`);
  process.exit(1);
}
console.log('No rule broken, no stuck games.');
