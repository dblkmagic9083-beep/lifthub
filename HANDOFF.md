# Lift Hub web: Hero parity branch

## Status
- Branch: feat/hero-parity, based on smart-progression commit 2bf78be8273c7415de15b48176ad9adebf7210f6.
- Stacked change: merge the smart-progression PR first, then retarget the Hero PR to main and review it.
- This branch is not deployed. Main remains web 2.2 until release preparation.
- Android already has the Hero system. This change brings its existing features to web, not a new Android release.
- Check the PR's current Actions results; do not infer a passing run from this file.

## Added
- Hero tab with an original SVG avatar and six gear stages at levels 1, 5, 10, 20, 35 and 50.
- Phone-style XP, levels, military/fantasy ranks, goal-based class, game attributes, recovery estimate, body-part levels.
- Weekly workout / leg-workout / PR quests, achievement collection, earned-vs-locked gear previews.
- Workout-finish XP / level / gear / achievement feedback. No sound, no extra rewards for opening the app.
- Header uses the same Hero XP/rank rules. Existing web XP/ranks are recalculated, not migrated as stored balances.

## Data boundaries
- hero-engine.js is pure calculation; hero-ui.js reads lifthub.v1 and never writes it.
- The existing logger, history, routine editor, progression module, and backup code are unchanged.
- Only finished saved workouts with valid completed working sets count. Exclude warm-ups, unchecked/invalid sets, active workouts, future sessions, and duplicated workout IDs.
- Only new storage item: lifthub.hero.rankStyle, a cosmetic preference outside existing workout backups.
- No account, network service, extra runtime library, DB change, or clear-storage step.

## Honest parity limits
- Phone formulas: 10 + floor(min(40, volume/50)) set XP, max 600 per primary muscle per local Monday-based week; +50 per eligible session; +100 for a new best weight after the first record; +150 per current strong-week streak.
- Streak bonus recalculates and can decrease when a streak ends, as on Android. PR/session bonuses are separate from the set-XP cap.
- Quests do not add XP; streak/strength achievements reflect current qualifying history, not permanent persisted unlocks.
- Web has profile body weight, not a dated weigh-in log. Do not fabricate weigh-in achievements or quests. Vitality has the recovery component only; the missing weigh-in achievement is visibly unavailable.
- Game recovery/attributes are not medical measurements. Quests do not change training prescriptions.

## Tests
- node test/logic.test.js
- node test/progression.test.js
- TZ=America/New_York node test/hero.test.js
- TZ=UTC node test/hero.test.js
- node test/hero-browser.test.js (Chrome + Python; no npm install)
- Browser harness is localhost-only and restores its test origin's previous storage.
- Local Hero rules/wiring: 29 tests passed in each timezone. Local UI-shell checks passed at 320/390/430/900px; full actual-app browser verification is a separate Actions check.
- Physical iPhone/Safari and S25 tests are not claimed.

## Release gate
Keep draft until checks pass and changes are reviewed. Prepare release version/cache together before deploying main. Do not overwrite or bypass the pending smart-progression work.
