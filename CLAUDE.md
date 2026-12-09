# Lift Hub web: development notes

## Status
Live main remains web 2.8. Original handoff is retained verbatim in docs/history/CLAUDE-web2.8.md.
Branch feat/hybrid-activity-foundation adds phase-1 modules and tests only, not a released UI.
Android companion: dblkmagic9083-beep/WorkoutLog, same feature branch. See HYBRID_ACTIVITY.md.

## Added
- activities.js: typed distance/time/repetitions/machine-calorie/load records, checked-only completion,
  partial sessions, meters/yards/miles conversion, pace, optional minutes x effort workload proxy.
- DEKA FIT adult workload reference, rules revision 20261118: 10 runs + 10 zones, no inferred loads.
  References remain UNVERIFIED, never official scores. Substitutions/scaling are marked MODIFIED.
- activity-storage.js: explicit versioned state migration, backup validation and append/save helpers.
  Leaves lifting records, routine targets, existing unit-in-name history and current settings alone.
- 37 Node tests passed locally. CI also runs existing logic/progression suites; inspect actual CI results.

## Not live / remaining
The modules are deliberately NOT loaded by index.html or cached by sw.js yet. No app.js wiring, new entry
screen, draft persistence, activity-aware coach/recovery, hybrid scheduler, physique template, race taper,
periodization selector, or historical-unit review UI exists in this phase.
Wire both app UIs and imports/exports before release. Handle storage errors and multi-tab stale writes.
Bump displayed web version and service-worker cache, include every new runtime file, then test offline/reload.
Physical iPhone verification remains pending. Do not claim that a green Node run tests Safari.

## Rules
Weights in pounds. Never invent first loads without a complete lifter profile. Checked work only;
warm-ups excluded. Preserve history, fixed routine targets and old-backup compatibility.
Never clear browser storage to fix an update. No new accounts, packages, services or libraries.
Every feature goes to both apps. GitHub is the source of truth; no home-PC work required during work hours.

## Checks
node --test test/activities.test.js
node test/logic.test.js
node test/progression.test.js
node --check activities.js
node --check activity-storage.js
