# Lift Hub (web)

iPhone/any-phone version of the Lift Hub Android app. Plain HTML/JS, no build step, no server, no accounts.
Data stays in the browser (localStorage). Back up from Settings.

- `logic.js`: training logic ported from the Android app (same plans, progression, suggested weights, plates, warm-ups).
- `seed.js`: the built-in exercises and gear list.
- `programs.js`: 8 program templates, generated from the Android app's `domain/Programs.kt` (keep in step).
  Today > My routines > Program templates; routines are editable (swap, sets x reps, save as new).
- `app.js`: screens. `sw.js`: offline cache (bump VERSION on every change).
- Tests: `node test/logic.test.js`

Install on iPhone: open the site in Safari, Share, Add to Home Screen.
Not included vs Android: AI coach, Health sync, photos, rest alert with the screen off.
