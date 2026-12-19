# Kit's Color Splash: Rules

Every rule has an ID. Each ID must appear in the name of at least one test
(`tests/unit/rules-coverage.test.js` checks this). Numbers in `code` are
settings in `web/engine/rules.js` or `web/engine/levels.js`, not hard-coded.

## The board and the tray

- **R1 Board and tray.** A level has a board of hexagon cells (its shape) and a
  tray of `traySize` (3) offered stacks. A stack is a pile of colored tiles.
- **R2 Placing.** On your turn you drag (or tap, then tap) one tray stack onto
  an empty cell. You can't place on a cell that already has a stack, and you
  can't move a stack once it's on the board.
- **R3 Refill.** The tray refills with `traySize` new stacks only after all of
  the current ones are placed.
- **R4 Offered stacks.** Each offered stack has between `minH` and `maxH` tiles
  in 1 to `maxSeg` color bands. Only `soloPct` (20) percent of offered stacks
  are a single color; the rest have 2 or more bands. Two bands next to each
  other in a stack are never the same color. Only the level's `colors` colors
  appear. Every level has at least `minColors` (5) colors and allows at least
  `minBands` (2) bands.

## Sliding and clearing

- **R5 Matching tops slide.** After you place a stack, if a neighboring stack
  has the same top color, the top tiles of that color slide together onto one
  stack.
- **R6 Which way tiles slide.** Among the stack that just changed and every
  stack touching it with the same top color (R7), tiles slide onto:
  1. a stack that is **all one color**; if there's more than one, or none,
  2. the stack with the **most tiles of that color on top**; if that's a tie,
  3. the stack that just changed (the one you placed, during your move);
  4. if still tied, the closest one, going clockwise from the right (first
     its own neighbors, then theirs).
- **R7 Gathering.** Matching stacks that touch gather together, even through
  each other: if you place a blue stack between two blue stacks that don't
  touch each other, all three gather onto one stack. Every stack in the
  touching group sends its top band to the destination at once.
- **R8 Chain reactions.** Whenever a stack's top color changes (it gave tiles
  away, received them, or cleared), it checks its neighbors again. Sliding
  keeps going until no two neighboring stacks share a top color.
- **R9 Clearing and combos.** When sliding stops, every stack with
  `clearThreshold` (10) or more tiles of one color on top clears that band.
  Those tiles count toward the goal. If clearing uncovers new top colors,
  sliding and clearing run again; each extra round is a combo.

## Winning and losing

- **R10 Win.** You win as soon as the tiles cleared reach the level's goal.
  This is checked after each move, before the lose check.
- **R11 Lose.** If the board has no empty cell after a move (and the goal isn't
  reached), the level is lost.
- **R12 Undo.** You get `undoPerAttempt` (3) undos per attempt. Undo puts the
  board, the tray, the score, and the upcoming stacks back exactly (undo can't
  be used to re-roll the tray). Undo also works right after losing, but not
  after winning.
- **R13 Retry.** Every retry of a level deals a new run of stacks. Starting
  stacks (R15) are the same every attempt.

## Level design

- **R26 Try again mid-game.** During a level, replay or daily, the Try again
  button in the top bar gives up the game in progress and starts the next
  try, after asking first. It counts as a try, exactly like a full board: a
  level deals its next attempt (R13), a replay deals the first-try board again
  and counts another replay (R23), and the daily deals its same board again
  and counts another try (R17). The given-up game isn't kept and doesn't
  change the daily's shared result.
- **R14 Helpful offers.** With chance `helpPct` (percent), a new stack's top
  color is one that is already showing on top of a board stack.
- **R15 Starting stacks.** Some levels start with `startStacks` stacks on the
  board. No starting stack matches a neighbor's top color or is ready to clear.
- **R16 Tuned levels.** Levels 1-500 are tuned so the built-in bot wins about
  the level's target share of attempts (tutorials: every attempt; normal
  levels: easing from 95% down to 65% by level 150; every 10th level from 20 is
  "tricky" (45%) and every 10th + 5 from 15 is "breezy" (92%)). Tricky levels
  from level 20 are played on small boards. Boards smaller than `goalFullBoard`
  (25) cells ask for proportionally fewer tiles. After level 500, levels keep
  coming forever using tuned settings with new seeds.

## Obstacles

- **R20 Frozen stacks.** Some levels start with stacks under ice (1 to
  `iceMax` layers). A frozen stack doesn't slide: it never gives or takes tiles,
  and you can't place on it. Each time a stack right next to it clears, one
  layer of ice melts. When the last layer melts, it's a normal stack again and
  slides at once if a neighbor's top matches. Frozen stacks sit on cells with at
  least 3 neighbors and never touch each other.
- **R21 Locked spaces.** Some levels have empty spaces with a number. You can't
  place on a locked space until the tiles you've cleared in that level reach its
  number; then it opens. Spaces open right after the move's clears, before the
  win and lose checks. A locked space doesn't count as free room: if every open
  space is full, the level is lost even if locked spaces remain.

## Scores and replays

- **R22 Level scores.** When you win a level the game keeps, for that level:
  the **tries** it took the first time; your **best**, the fewest moves in a
  win on the level's first-try deal (every player's first try of a level is
  the same deal, R13, so these compare fairly); and how many times you've
  **replayed** it. A first win on a later try has a try count but no best
  until you win a replay. Fewer moves is better. In the family, the fewest
  moves on a level is the **family best** (ties share it); a family best only
  counts when at least two family members have a best on that level.
- **R23 Replays.** Any level below your current level can be replayed from
  the Levels list. A replay always deals the level's first-try deal, and
  trying a replay again deals it again. Each replay try counts as a replay.
  Replays never change your current level or the level game you have in
  progress. Undo works as usual (R12).

## Themes

- **R24 Themes.** Every 50 levels the game moves to a new world with its own
  background picture, board colors and level names: Tropical (1–50), Arctic,
  Space, Retro arcade, Japanese garden, Lantern festival, European old town,
  Wild West, City lights and Under the sea (451–500). After level 500 the ten
  worlds repeat in the same order. The theme follows your current level on the
  home screen and in the daily; a replay shows its own level's world. Tile
  colors (and color symbols) never change between worlds. Winning the last
  level of a world shows a "welcome to the next world" card.

## Accessibility

- **R25 Color-blind mode.** A Settings switch (off by default) swaps the eight
  tile colors for a set picked to stay different with red-blind, green-blind
  and blue-blind color vision (based on the Okabe–Ito palette), and always
  shows the color symbols while it's on. Only how tiles look changes: the
  colors are the same tiles underneath, so levels, the daily, scores and the
  shared result squares are the same for everyone. The setting is saved, and
  it's kept in backup codes and the family backup.

## Turning the board

- **R27 Turning the board.** Two buttons, either side of the goal bar, turn
  the board 60 degrees left or right (a short spin), so you can see stacks
  hidden behind tall ones from another side. Only the view turns: the game,
  its moves and its score don't change, and "clockwise from the right" (R6)
  still means the board's own right, as it was dealt. The board stays turned
  for the next game until you turn it back or close the app.

## Daily Splash

- **R17 Daily puzzle.** There's one puzzle per calendar day, the same for
  everyone. Each retry of the daily replays the same deal. The bot must be able
  to win it. Difficulty follows the weekday (mellow Monday, spicy Sunday).
- **R18 Sharing.** After a daily, the Share button makes a short text with the
  daily number and date, the result (moves if won, tiles if not), which try it
  was, the best combo (if 2 or more), and colored squares for the first stacks
  cleared. On iPhone it opens the share sheet (Messages); otherwise it copies
  the text.

## Progress

- **R19 Progress and backup.** Winning a level unlocks the next one. Progress,
  stats, settings, daily results, and a game in progress are saved on the
  phone. A backup code (copy and paste) restores progress on another phone or
  after a reinstall. A damaged code is rejected and changes nothing.

## Open items

- Target win rates are measured with the bot, not people. Adjust after
  play-testing (see `LEVEL_CURVE` in `web/engine/levels.js`).
