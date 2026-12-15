# Handoff: Explosive Athlete routine

December 15, 2026. **Status: released on web in 2.11 (PR #16). Android is still a draft.** The sections below are the original spec; see HANDOFF.md for current state.
Read CLAUDE.md and HANDOFF.md first; their rules still apply.

## 1. Goal
The owner wants an explosive, athletic full-body routine in the web app, in the style of functional coach Alan Hanik.

## 2. Source and limits
- Hanik's actual exercises, sets and reps are not public. His program pages show only titles and length; the workouts are in his paid app: https://my.playbookapp.io/alan-hanik
- His full-body program is listed as 3 days/week, 45-60 minutes. This spec uses that same weekly shape.
- The Dumbbell Pullover, cross-bench with hips held level, comes from a clip the owner shared.
- Every other exercise choice, set, rep and note is original to this spec. Do not label it as Hanik's program in the app.

## 3. Template to add
Append to `LH_PROGRAMS` in `programs.js`. All exercise names were checked against `seed.js`.

```json
{
 "level": "Intermediate",
 "name": "Explosive Athlete Full Body (3d)",
 "blurb": "Power first, strength second, core and carries last. Move every rep fast and stop a set when speed drops.",
 "days": [
  {
   "name": "Day 1: Lower Power",
   "items": [
    {
     "ex": "Box Jump",
     "sets": 4,
     "reps": 3,
     "note": "Low box. Full reset each rep. Step down, never jump down."
    },
    {
     "ex": "Trap Bar Deadlift",
     "sets": 5,
     "reps": 3,
     "note": "Moderate weight, fast off the floor. Rest 2-3 min."
    },
    {
     "ex": "Kettlebell Swing",
     "sets": 4,
     "reps": 10,
     "note": "Snap the hips. Stop when speed drops."
    },
    {
     "ex": "Bulgarian Split Squat",
     "sets": 3,
     "reps": 6,
     "note": "Per leg. Drive up fast, lower under control."
    },
    {
     "ex": "Sled Push (lengths)",
     "sets": 4,
     "reps": 2,
     "note": "Hard and fast. Rest 90 sec."
    },
    {
     "ex": "Pallof Press",
     "sets": 3,
     "reps": 10,
     "note": "Per side."
    }
   ]
  },
  {
   "name": "Day 2: Upper Power",
   "items": [
    {
     "ex": "Med Ball Rotational Throw",
     "sets": 4,
     "reps": 4,
     "note": "Per side. Max effort every throw."
    },
    {
     "ex": "Push Press",
     "sets": 5,
     "reps": 3,
     "note": "Dip and drive. Rest 2 min."
    },
    {
     "ex": "Pull-Up",
     "sets": 4,
     "reps": 5,
     "note": "Pull fast, lower slow."
    },
    {
     "ex": "Landmine Press",
     "sets": 3,
     "reps": 6,
     "note": "Per arm. Explosive press."
    },
    {
     "ex": "Dumbbell Pullover",
     "sets": 3,
     "reps": 10,
     "note": "Cross-bench, hips held level with the bench. Lower slow."
    },
    {
     "ex": "Farmer's Carry",
     "sets": 3,
     "reps": 40,
     "note": "Meters. Heavy."
    }
   ]
  },
  {
   "name": "Day 3: Full-Body Power",
   "items": [
    {
     "ex": "Medicine Ball Slam",
     "sets": 4,
     "reps": 5,
     "note": "Max effort every slam."
    },
    {
     "ex": "Dumbbell Snatch",
     "sets": 5,
     "reps": 3,
     "note": "Per arm. Rest 90 sec."
    },
    {
     "ex": "Hip Thrust",
     "sets": 4,
     "reps": 5,
     "note": "Fast up, 1-second squeeze, slow down."
    },
    {
     "ex": "Kettlebell Clean and Press",
     "sets": 3,
     "reps": 5,
     "note": "Per arm."
    },
    {
     "ex": "Landmine Row",
     "sets": 3,
     "reps": 8,
     "note": ""
    },
    {
     "ex": "Battle Rope Waves",
     "sets": 4,
     "reps": 20,
     "note": "All out. Rest 60-90 sec."
    },
    {
     "ex": "Dead Bug",
     "sets": 3,
     "reps": 10,
     "note": "Per side."
    }
   ]
  }
 ]
}
```

## 4. Steps
1. Settle PR #13 first (see section 5), then branch from the updated main.
2. Add the template to `programs.js`.
3. In `test/logic.test.js`, change the template count from 9 to 10, in both the test name and the assertion.
4. `test/reconciliation.test.js` pins `logic.js` and `test/logic.test.js` to a commit in `MAIN`. Commit step 3, then point `MAIN` at that commit in a second commit. Keep that commit in history: do not squash-merge.
5. Give `VERSION` in `sw.js` a new, unused value, and update every test that asserts the old one (`grep -rn "lifthub-2\." test`).
6. Run every check in HANDOFF.md section 7. Run the live-site check only after deployment.
7. Merging to main publishes the site through GitHub Pages. Get the owner's OK before merging.
8. Add the same template to Android (`Programs.kt` and `ProgramsTest` in WorkoutLog). Check the names against `Seed.kt`.

## 5. Open issue: installed apps may not see new templates
`sw.js` serves `programs.js` from a versioned cache. The Glute Focus template (PR #14, December 14) changed `programs.js`, but `sw.js` still says `lifthub-2.10.1`, last changed December 11. A device that already cached 2.10.1 has no trigger to fetch the new file, so Glute Focus can be missing there even though it is on main. This was found by reading the code, not reproduced on a device.

Draft PR #13 (`fix/reliable-saves-safety`) already moves the cache to `lifthub-2.11.1`, so releasing it should also deliver Glute Focus. It is a larger saves/backup change and needs its own review. If it will wait, ship a small cache bump on its own first.

Never tell the owner to clear browser storage to force an update.

## 6. Acceptance
- Today > My routines > Program templates shows "Explosive Athlete Full Body (3d)" with 3 days.
- "Use program" adds all 3 days with no skipped exercises.
- Existing routines and workout history are unchanged.
- An install already on the previous cache gets the template after all Lift Hub windows are closed and reopened.

## 7. Verified so far
- Exercise names exist in `seed.js`.
- On main at 811b646, the logic, progression, activities, activity-editor, hybrid and reconciliation suites passed. Reconciliation needs full git history; it fails in a shallow clone.
- Not run: Chromium suites, live site, physical phone, Android.

## 8. Prompt for the next session
> Read CLAUDE.md, HANDOFF.md and docs/HANDOFF-explosive-routine-2026-12-15.md. Check the state of PR #13, then implement the Explosive Athlete template by following section 4. Run all checks, open a PR and stop before merging.
