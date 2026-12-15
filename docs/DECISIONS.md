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
was tuned by a bot playing its first 40 attempts, so its difficulty is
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
