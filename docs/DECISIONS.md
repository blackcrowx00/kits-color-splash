# Decisions

Newest last. Each entry: date, decision, reason.

## 2026-12-15: An original game in the "hex sort" genre, not a copy of Color Slide

Kit's Color Splash uses the genre's mechanics (stacks of hex tiles, matching
tops slide together, 10 of a color clears), but its name, art, levels, shapes
and rules details are our own. The name differs from the App Store game
("Color Slide – Hexa Puzzle") on purpose. Free, no ads, no purchases, no
tracking, no accounts.

## 2026-12-15: An offline web app on GitHub Pages instead of an App Store app

An App Store app needs a Mac, Xcode, and a paid Apple developer account. A web
app added to the Home Screen opens full screen, works offline (service worker),
keeps its own storage (not cleared after 7 days the way Safari website storage
can be), and updates itself. Hosting is free on GitHub Pages.

## 2026-12-15: Plain JavaScript, no build step, no runtime dependencies

Same approach as Koch-Catan: ES modules in `web/`, served as-is. The rules
engine (`web/engine/`) is pure (no DOM, timers, randomness or dates), so the
same code runs in Node tests and on the phone. Playwright is a dev-only
dependency for browser tests and icon rendering.

## 2026-12-15: A fixed, explainable slide direction (rule R6)

Player reviews of games in this genre complain most about tiles sliding
"the wrong way" for no visible reason. Ours always follows R6 (all-one-color
stack first, then most on top, then the stack you placed, then clockwise), and
the drag preview shows the result before you let go.

## 2026-12-15: Honest, seeded deals; difficulty tuned with a bot

There's no hidden "rigging" of the tray. Stacks come from a seeded random
generator; a level's `helpPct` only ever makes offers more useful (an offered
stack's top may match a color already on the board). Each of the 500 levels
was tuned by a bot playing its first 40 attempts (160, plus a re-check on 160
fresh deals, from version 1.1.0), so its difficulty is
measured, not guessed (`npm run levels`). Holdout attempts (1000+) check that
the tuning holds for attempts it never saw.

## 2026-12-15: Endless levels and dailies borrow tuned boards

Levels after 500 reuse a tuned level's board and settings (same kind: normal,
tricky, breezy) with their own name and their own deals (`dealSalt`). This keeps
their difficulty at the tuned value; a first version that used new seeds let
start-stack layouts swing a "tricky" level from 45% to 87% bot win rate.

## 2026-12-15: Three undos per try, also after losing

Reviews of games in this genre complain about having to watch an ad to undo a
misplaced stack. Undo restores the deal exactly, so it can't be used to
re-roll the tray.

## 2026-12-15: Daily Splash is the same for everyone and verified winnable

One puzzle per local calendar date, easier early in the week. The bot must
win it (up to 30 seeds are tried, then the first winnable one is used). Every
retry replays the same deal, so family results are comparable. Sharing uses the
iPhone share sheet (Messages) and falls back to copying the text.

## 2026-12-15: Backup codes instead of accounts

Reviews of games in this genre describe losing thousands of levels of progress
after a reinstall. A copy-and-paste backup code (with a checksum) restores
progress, stats, settings and daily results without any server or account.

## 2026-12-15: Play-test round 1 (version 1.1.0): mixed stacks, 5+ colors

Family feedback after the first play: offered stacks should hold several
colors, not one, and the game should start with 5-6 colors and add more as
levels go up (like other games in the genre).

- Offered stacks: `soloPct` 20, so 4 in 5 stacks hold 2 or more colors, from
  level 1. Old saved games keep the 1.0 stack rule (no `soloPct` in their state).
- Colors: 5 from level 1, 6 from 15, 7 from 45, 8 from 100. The tuner may never
  go below `minColors` (5) colors or `minBands` (2) bands. Average tuned colors:
  5.8 (levels 1-50), 6.8 (51-100), 7.3-7.4 after that.
- Bigger boards early: 5 mixed colors on 19-cell boards was too tight.
- Tutorials (levels 1-3) have fixed settings (Coconut board, stacks up to 5,
  60% helpful offers) because the bot won 6,000 of 6,000 tutorial games there.
  The tuner checks them on 1,000 deals with a 1.5x goal margin; a test checks
  300 more deals.
- With mixed stacks, taller stacks are easier (they clear sooner), so the
  tuner's height step now points that way. The tuner no longer swaps a level's
  board; boards smaller than 25 cells ask for proportionally fewer tiles
  instead. This spreads the 14 boards across levels (before, two boards took
  over 200 levels). Tricky levels from 20 use the small boards. Twin Islands
  was redrawn from 15 to 22 cells, because 15 cells can't hold 5 mixed colors.
- Tuning uses 160 deals per level, then re-checks its 4 best settings on 160
  fresh deals, because picking the closest of many settings favored lucky
  ones. Measured on 40 deals the tuner never saw (every 5th level): average
  miss 0.067 against 0.078 for version 1.0, and 2 levels off by more than 0.25
  against 6 before. The holdout test now uses 120 deals (40 deals swing about
  +-0.08 on luck alone) and also requires an average miss under 0.10.
- The tray draws stacks about 20% bigger so the lower colors show.

Changing the curve changes every level and daily from this version on. A
level or daily already in progress keeps its own deal.
