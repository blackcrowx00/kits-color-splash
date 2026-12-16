# Kit's Color Splash 🌴🌺

A free, ad-free, offline color-stacking puzzle for the family. Drag stacks of
hexagon tiles onto the board; matching colors slide together; 10 of one color
on top splash away. 500 tuned levels (then endless), a Daily Splash to share in
the family chat, a new world every 50 levels (island, Arctic, space, retro
arcade and more), frozen stacks and locked spaces, replays of won levels with move scores, an optional family
leaderboard with cloud backup ([docs/FAMILY-SETUP.md](docs/FAMILY-SETUP.md)), three undos per
try, a color-blind mode, and no timers, ads, purchases, lives or tracking.

**Play:** https://blackcrowx00.github.io/kits-color-splash/ (after GitHub Pages
is switched on, see below). Phone setup steps: [docs/PHONE-SETUP.md](docs/PHONE-SETUP.md).

## For developers

```
npm ci              # dev tools only (Playwright); the game itself has no dependencies
npm start           # http://localhost:8080 (and your Wi-Fi address for a phone)
npm test            # 117 unit tests: rules, levels, daily, saving, family, project checks
npm run test:e2e    # 36 browser tests on iPhone-sized screens (Chromium)
npm run simulate    # thousands of games, every invariant checked, 0 stuck games
npm run levels      # re-tune levels 1-500 into web/data/levels.js (about 15 min)
npm run icons       # re-render the PNG icons from web/icons/icon.svg
```

- `web/` is the whole game, served as-is (no build step).
- `web/engine/` is the pure rules engine. The same files run in Node tests and on the phone.
- Rules: [docs/RULES.md](docs/RULES.md). Decisions: [docs/DECISIONS.md](docs/DECISIONS.md). Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md).

## Releasing a new version

1. Bump the version in `package.json`, `web/version.js` and `web/sw.js` (a test checks they match).
2. If you add a file under `web/`, add it to `FILES` in `web/sw.js` (a test checks this too).
3. Run `npm test`, `npm run test:e2e` and `npm run simulate`, then push to `main`. GitHub Actions runs the
   tests and publishes `web/` to GitHub Pages. Phones pick up the update the next time the game is opened online.

## Switching on GitHub Pages (one time)

1. On GitHub, open the repository → **Settings** → **Pages**.
2. Under **Build and deployment** → **Source**, choose **GitHub Actions**.
3. Pages on a private repository needs a paid GitHub plan. On a free plan, make the repository public
   (**Settings** → **General** → **Danger Zone** → **Change visibility**). It holds only game code.
4. Open **Actions** and re-run the latest **Test and publish** run (or push any commit).
