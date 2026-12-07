# Lift Hub web contributor notes
Read HANDOFF.md before changing this branch. GitHub is the source of truth.

## Status
feat/hero-parity adds the Android-style Hero experience on top of the pending smart-progression branch. Not released or device-tested. See the Hero PR and GitHub Actions for current verification.

## Rules
- Features should match Android companion WorkoutLog where the platform supports them.
- Weights in lb; no first-weight guesses without a complete lifter profile.
- Completed working sets only for XP, PRs and progression. Warm-ups and active sessions do not count.
- No destructive storage fixes. Preserve routines, history, backups and current workouts.
- No third-party runtime library or network service added by Hero.
- Hero must not prescribe training, add workouts, or award points for merely clicking.
- Recovery and attribute numbers are game estimates, not health measurements.
- main is the live GitHub Pages branch. This feature branch is not live.

## Files
- logic.js: original pure training logic. progression.js adapts public planner methods.
- app.js: existing logger/UI/storage owner. Hero does not replace its in-memory state.
- hero-engine.js: pure RPG calculation and public XP/rank display hooks; before app.js.
- hero-ui.js: separate read-only Hero screen; after app.js. Cosmetic theme has its own storage key.
- hero.css: scoped styling; no remote art or fonts.
- index.html / sw.js: script order, navigation and offline cache.
- test/hero.test.js: deterministic rules and wiring; run in America/New_York and UTC.
- test/hero-browser.test.js + hero-browser.html: real app navigation, finish, restore, escaped text and narrow layout.

Keep verification exact: unit test, browser test and real-device test are different. Keep this Status and HANDOFF.md current when releasing.
