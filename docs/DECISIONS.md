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

## 2026-12-15: Version 1.2.0: frozen stacks and locked spaces

The family asked for the obstacles they know from other games in the genre.

- **Frozen stacks (R20):** a stack under 1-3 layers of ice can't slide, be
  stacked on or clear. Each clear in a cell next to it melts one layer. Ice
  goes only on stacks with 3+ neighbors, never next to other ice, so a frozen
  stack can always be melted. First seen at level 12 (always), then on about
  40% of normal levels. The curve rises to 4 frozen stacks (level 120) and 3
  layers of ice (level 80); the tuner may move a level one step either way.
- **Locked spaces (R21):** an empty cell with a padlock opens once the level's
  splashed-tile count reaches its number. Locks open before the win and lose
  checks, so a move that opens a lock never loses. First seen at level 22
  (always), then on about 35% of normal levels; up to 3 by level 100. Lock
  numbers are fixed shares of the goal (40%; 30/60%; 25/50/75%).
- Tutorials have no obstacles. Each obstacle is explained the first time it
  appears, then stays under How to play. Tapping one explains it again.
- The tuner can soften or add to a level's obstacles (one fewer or more frozen
  stack, ice layer or lock), but a level that has them keeps at least one. It
  now tries tweaks from its 3 closest settings each round, up to 4 rounds:
  following only the single closest got stuck when one step overshot (one
  color fewer jumped a level from too hard to too easy).
- Earlier levels changed too (the family is starting over), so "Start over"
  in Settings goes back to Level 1 and keeps settings, dailies and family.

## 2026-12-15: Family code instead of Apple or Google sign-in

The family wants a leaderboard and automatic backup. Apple or Google sign-in
would need a paid Apple developer account (Sign in with Apple on the web), an
auth service, login screens and an online check at start. Instead each phone
types a display name and a shared family code.

- Storage: Google Firebase Firestore (free Spark plan), called with plain
  `fetch` on its REST API. No SDK and no new dependency.
- One record per player at `families/{code}/players/{name-id}`: name, level, a
  small summary (levels won, tiles, best combo, streak, last 7 dailies) and a
  backup code of the save. Size limits are checked in the rules and in
  `web/engine/family.js`.
- Access: the Firestore rules allow only the family code's path. The code acts
  as a shared password; the project ID and API key are public by design. The
  real code is never committed (the repo's rules use `FAMILY_CODE`).
- Offline first: the game never waits for the network. A change made offline
  is marked and sent when the phone is back online or the game reopens.
- Joining with a name that already has a record offers that record's level
  back (new phone) or keeps the phone's level (overwrites the family copy).
- This is the one exception to "no outside URLs": `web/js/cloud.js` may name
  the Firestore API once. A test checks no other file has any URL. With no
  project ID in `web/cloud-config.js`, nothing is ever requested.
- Setup steps: `docs/FAMILY-SETUP.md`.

## 2026-12-16: Version 1.3.0: level scores and replays

The family wants to compare how they did on each level (fewer moves is
better), to replay finished levels, and to see who struggled.

- **Scores compare the same board.** Every player's first try of a level is
  the same deal (R13), so a level's **best** is the fewest moves in a win on
  that first-try deal. A first win on a later try records its **tries** but no
  best until a replay is won. **Replays** always deal the first-try board, so
  anyone can chase a family member's score on the identical board.
- **Struggling shows:** tries to the first win and the number of replays are
  shown next to every score (the family asked for this on purpose).
- **Family best:** fewest moves on a level, ties shared; it only counts on
  levels where at least two people have a best, so being furthest ahead
  doesn't win trophies by default. The leaderboard shows each player's count.
- Replays never change the current level or the level game in progress; the
  replay in progress is kept separately and is not in backup codes. Scores are
  in backup codes, and Start over clears them (a fresh play-through).
- Scores travel in a new optional `levels` field of the family record
  (compact text, at most 20,000 characters; the lowest levels are dropped first
  past that, about 1,500 levels). It's optional in the Firestore rules so
  version 1.2 phones keep syncing.
- Levels from before 1.3 show as won with no score; replaying sets one.

## 2026-12-16: Version 1.4.0: a new world every 50 levels

The family asked for the look to change every 50 levels (space, retro,
arctic, Chinese, Japanese, European, western, city scapes); the 10th world was
left to Claude, who picked Under the sea (it echoes the tropical start and
looks unlike the other nine).

- **Tile colors never change.** Players learn the colors, and color symbols
  depend on them; only the background, the empty board spaces, the tray strip
  and the level names change.
- **All art is drawn in code** (SVG shapes in `web/js/themes.js`), so it works
  offline, copies nothing, and adds no image files. The Japanese and Chinese
  worlds use landscapes and festival details (cherry blossoms, a bridge, Mount
  Fuji-style peak, lanterns, a pagoda), not people or caricatures.
- **The world follows the level shown:** home and the daily use your current
  level; a replay uses its own level, so replaying level 20 is back on the
  island. After level 500 the worlds repeat.
- **Names:** each world has its own words and board names. Tropical keeps the
  original lists, so levels 1-50 keep their names; only the `name` field of
  levels 51-500 changed in `web/data/levels.js` (boards and deals are the same).
- **Readability:** the small stats and goal text sit on a soft pill (dark under
  light text, light under dark text); a test checks 4.5:1 contrast on every
  background color stop, and the level title outline against the title color.
- `color-mix()` isn't used because iOS 15 Safari lacks it; the title outline's
  translucent color is computed in JavaScript.
- No theme picker yet; asked the family whether they want one.

## 2026-12-16: Version 1.5.0: color-blind mode

The family asked for a color-blind mode in Settings.

- **Measured, not guessed.** Each palette is checked with the Machado et al.
  (2009) simulation of red-blind (protanopia), green-blind (deuteranopia) and
  blue-blind (tritanopia) vision, using the CIELAB distance between the two
  closest colors. With the usual colors, red and green are only about 6 apart
  for green-blind vision (nearly the same color). The color-blind set keeps
  every pair at least 23 apart for all three, and for normal vision.
- **How the set was picked:** started from the Okabe-Ito palette, designed
  for color blindness, with its black swapped for an indigo (black tiles
  looked like holes). Then each color was nudged to push the closest pairs
  apart while staying near its starting color, bright (CIELAB chroma 35 or
  more) and not too dark. Each color keeps its hue family (red stays
  red-orange, blue stays blue and so on), so the share squares still roughly
  match.
- **Symbols always on in the mode:** shape is the surest cue. The closest
  pairs are still near the 23 limit: for green-blind vision lemon/amber,
  deep blue/indigo and vermilion/amber; for red-blind vision vermilion/jade
  and sky/rose. They differ mostly in lightness, so the symbols do the rest. The symbols switch shows on and can't be turned off while the mode
  is on; turning the mode off goes back to the player's own symbols choice.
- **Only the look changes:** same tile ids, so levels, the daily, scores and
  the family comparison are unaffected, and shared results use the usual
  emoji squares. One switch for all types, rather than a menu per type: the
  one set works for all three, and it's simpler for the family.
- The title logo keeps the usual colors (it's decoration, not play).

## 2026-12-16: Version 1.6.0: Try again mid-level

Asked by the family: the only way to start over a level that was clearly lost
was to fill the whole board.

- A **Try again** button (circle arrow) sits next to Undo in the top bar, in
  levels, replays and the daily. It asks first ("Keep playing" cancels), since
  a mis-tap would throw away the game.
- **It counts as a try, exactly like a full board** (R26). Otherwise giving up
  just before losing would hide how many tries a level took, and the family
  asked for struggles to show (R22). A level deals its next attempt; a replay
  and the daily deal the same board again (their boards never change).
- Giving up the daily records no result, so the shared result is always from
  a finished try.
- It's off while tiles are moving and once a game has ended (the end-of-game
  cards already offer Try again).
- The top bar now has three buttons, so titles got shorter to fit the
  smallest iPhone on one line: "Level 188" with "Replay · name" underneath,
  and "Daily #12". A test checks the longest cases.
- Bookkeeping lives in one pure function, `tryAgain` in
  `web/engine/progress.js`, also used by the lose card.

## 2026-12-18: Version 1.7.0: the whole touching group gathers

Asked by the owner after play-testing: placing a blue stack between two blue
stacks joined only one of them, when all three should stack together.

- **Why it happened:** sliding only looked at the placed stack's own
  neighbors and moved its tiles to one of them. The other blue stack didn't
  touch that one, so it was left out.
- **The new rule (R6, R7):** every stack in the touching group with the same
  top color (connected through each other, not only next to the placed
  stack) sends its top band to one destination. The destination is picked
  the same way as before (all one color, then most on top, then the placed
  stack); the last tie-break is now the closest stack going clockwise from
  the right, spreading out from the placed stack.
- The R6 clockwise tie-break test changed to match: the two side stacks now
  both end up on the right-hand one instead of one being left behind.
- All 500 levels were re-tuned (`npm run levels`); level seeds and `Rng` are
  unchanged, so the boards and deals are the same, only the sliding differs.

## 2026-12-18: Version 1.8.0: turning the board

Asked by the owner: the board should turn so you can look at it from
different angles (tall stacks hide the ones behind them).

- **Two buttons, 60 degrees a tap.** A hex board looks the same after a
  60-degree turn, so every resting angle stays neat; a short spin (about a
  third of a second) shows the turn. Buttons rather than a twist gesture,
  because dragging on the board already places stacks.
- **Beside the goal bar,** not on the board: in the board's corners they
  covered cells on some shapes at some angles. Beside the goal bar they take
  no room from the board, so every shape keeps its size.
- **The board refits at each angle,** so it fills the space it has; every
  shape was checked on the smallest iPhone at all six angles (44px apart or
  more).
- **Only the view turns.** The game, saves and scores are untouched, and the
  rules' "clockwise from the right" still means the board as dealt. The
  angle isn't saved: it stays for the next game and resets when the app
  restarts.
- New icon (a hex with a turning arrow under it) so it doesn't look like the
  Try again arrow.
