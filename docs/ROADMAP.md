# Roadmap

## Phase 1: Core game (done 2026-12-15, version 1.0.0)

- [x] Rules engine: placing, sliding (R5-R8), clearing and combos (R9), win/lose, undo, retries
- [x] 13 board shapes plus seeded "Coral Reef" boards
- [x] 500 bot-tuned levels, endless levels after that
- [x] Daily Splash, same for everyone, verified winnable, with family share text
- [x] Phone UI: drag or tap-tap, live preview, animations, sounds, color symbols
- [x] Saving, resume, backup code and restore
- [x] Offline (service worker), Home Screen icon, auto-update prompt
- [x] Tests: 83 unit tests (every rule in docs/RULES.md), 21 browser tests on iPhone-sized screens, simulator (0 stuck games)
- [x] GitHub Pages switched on; live at https://blackcrowx00.github.io/kits-color-splash/ (checked online and offline 2026-12-15)
- [ ] Play-test on both iPhones

## Play-test round 1 (version 1.1.0, 2026-12-15)

- [x] Offered stacks hold 2-3 colors (4 in 5 stacks), from level 1
- [x] Start at 5 colors, rising to 8 (average 5.8 at levels 1-50, 7.3+ after 100)
- [x] Re-tuned all 500 levels (bigger early boards, small boards on tricky levels, tuning re-checked on fresh deals)
- [x] Bigger stacks in the tray
- [x] Tests: 87 unit tests, 21 browser tests, simulator (0 stuck games)
- [ ] Play again on both iPhones: do the mixed stacks and colors feel right?

## Family and obstacles (version 1.2.0, 2026-12-15)

- [x] Frozen stacks (R20): from level 12, melted by clears next to them
- [x] Locked spaces (R21): from level 22, open at a splashed-tile count
- [x] First-time explanations, How to play entries, tap-to-explain
- [x] Start over (Settings), keeping settings, dailies and family
- [x] Family code: cloud backup and family leaderboard (Firestore, no accounts, works offline)
- [x] Re-tuned all 500 levels with obstacles
- [x] Tests: 109 unit tests, 31 browser tests, simulator (4,620 games, 0 stuck); on unseen deals levels miss their target by 0.067 on average
- [x] Firebase project set up and its Project ID in `web/cloud-config.js` (done in 1.3.1)
- [ ] Both phones join the family; play through again from Level 1

## Scores and replays (version 1.3.0, 2026-12-16)

- [x] Level scores (R22): fewest moves on the shared first-try board, tries, replays
- [x] Levels screen: every won level in groups of 50, replay any of them (R23)
- [x] Family comparison on the win screen, the replay screen and each level's details
- [x] Family bests (🏆) on the leaderboard and in Levels
- [x] Tests: 117 unit tests, 36 browser tests, simulator (0 stuck games)
- [x] Firebase set up with the 1.3 rules; Project ID in `web/cloud-config.js` (1.3.1, 2026-12-16). Checked live: the family code reads, writes and deletes; a wrong code and unknown fields are refused; the game joined, uploaded and listed the family with no errors.

## Themes (version 1.4.0, 2026-12-16)

- [x] A new world every 50 levels (R24): Tropical, Arctic, Space, Retro arcade,
  Japanese garden, Lantern festival, European old town, Wild West, City lights,
  Under the sea (451-500, Claude's pick); then they repeat.
- [x] Each world has its own background picture (drawn in code, works offline),
  board colors, status-bar color and level names; levels 1-50 keep their names.
- [x] Same tile colors in every world. Small text sits on a soft pill so it
  stays readable over the pictures (contrast checked by a test).
- [x] "Welcome to the next world" card and sound on winning a world's last level.
- [x] Levels tabs show each world's emoji; replays show their own world; the
  daily shows your current world.
- [x] Tests: 122 unit tests, 40 browser tests, simulator (4,620 games, 0 stuck)
- Open question for the family: a theme picker in Settings (play in a favorite
  world)? For now the world always follows the level.

## Color-blind mode (version 1.5.0, 2026-12-16)

- [x] Settings switch (R25): eight tile colors tuned from the Okabe-Ito palette
  so every pair stays apart with red-blind, green-blind and blue-blind vision;
  color symbols always show while it's on.
- [x] Only the look changes: same tiles, levels, scores and share squares. Saved,
  in backup codes and the family backup; Start over keeps it.
- [x] Tests: 125 unit tests, 41 browser tests, simulator (0 stuck games)

## Try again mid-level (version 1.6.0, 2026-12-16)

- [x] A Try again button in the top bar (R26), asking first, for levels,
  replays and the daily; it counts as a try exactly like a full board.
- [x] Shorter game titles so the top bar fits the smallest iPhone
  ("Level 188" with "Replay · name" underneath; "Daily #12").
- [x] Tests: 129 unit tests, 45 browser tests, simulator (0 stuck games)

## Whole-group stacking (version 1.7.0, 2026-12-18)

- [x] Play-test fix: placing a stack between two matching stacks that don't
  touch each other used to join only one of them. Now every touching stack
  with the same top color gathers onto one stack (R6, R7).
- [x] Re-tuned all 500 levels for the new sliding (0 more than 0.15 off target)
- [x] Tests: 132 unit tests, 45 browser tests, simulator (4,620 games, 0 stuck)

## Turn the board (version 1.8.0, 2026-12-18)

- [x] Play-test ask: two buttons beside the goal bar turn the board 60
  degrees left or right with a short spin, to see stacks hidden behind tall
  ones (R27). Only the view turns; taps and drags land on the cell you see.
- [x] Every board shape still fits the smallest iPhone at all six angles,
  cells at least 44px apart and never under the buttons (a test checks)
- [x] Tests: 132 unit tests, 48 browser tests, simulator (0 stuck games)

## Next: play-test feedback (do this before adding anything)

- Is the difficulty right? Levels 1-30 should feel easy; 30-100 should start to make you think.
  Adjust `LEVEL_CURVE` in `web/engine/levels.js`, then `npm run levels`.
- Is anything hard to see or tap? Colors that look alike?
- Is the slide direction ever surprising?
- Do frozen stacks and locked spaces feel fair? Too many, too few?

## Later (ask before starting)

- Hidden stacks (only the top color shows until uncovered).
- Free helpers earned by winning: a hammer (remove one stack) and a shuffle (new offers).
- Screenshots or videos of other games' levels from the family, to compare mechanics.
