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

## Next: play-test feedback (do this before adding anything)

- Is the difficulty right? Levels 1-30 should feel easy; 30-100 should start to make you think.
  Adjust `LEVEL_CURVE` in `web/engine/levels.js`, then `npm run levels`.
- Is anything hard to see or tap? Colors that look alike?
- Is the slide direction ever surprising?

## Later (ask before starting)

- Family leaderboard: who's on the highest level, and daily results side by side.
  Needs a small shared store (no accounts); design to be decided.
- New board mechanics for variety (locked cells, frozen stacks), each with rules and tests first.
- Level select / replay old levels.
