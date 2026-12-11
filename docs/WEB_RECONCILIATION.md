# Website reconciliation: verified results

Date: December 10, 2026.

## Status
The website merge conflict is resolved. GitHub reported PR #11 mergeable=true, draft=true and merged=false after recomputation.
Main was merged INTO feat/hybrid-activity-foundation. Main/Pages were not updated by this work.
Tested reconciliation commit: 881eb66bbd73939f009fd5d31086d1cf2e84369d.
Successful GitHub Actions run: https://github.com/dblkmagic9083-beep/lifthub/actions/runs/48633661797
Job 149464041180 completed successfully December 10, 2026 at 19:55:00 UTC.
This subsequent result-recording change edits documentation only.

## Inputs and merge decisions
Feature parent: 5ba3224f71d10ead5700a1938bb10d153f293469.
Main parent: 0c22e99b3c5df114218d69ffe9103df1945bd556.
Main's only changed paths since the common base were app.js, logic.js, sw.js and test/logic.test.js.
The app.js change was visible version 2.8 to 2.9; retained feature 2.10 and all its integration code.
The sw.js change was cache version; retained the complete feature file list and advanced to lifthub-2.10.1.
The logic.js/test/logic.test.js changes are the exercise-order fix and its test; retained main's exact blobs.
The merge has both parents. Main is an ancestor, not overwritten by an older branch.

## Checks actually passed on the reconciled source
- JavaScript syntax checks for runtime modules and new tests.
- Existing activity/editor/hybrid model, draft and persistence tests, plus ten new reconciliation checks.
- Existing lifting logic (including main's exercise-order regression) and progression suites.
- Existing Chromium activity and hybrid browser flows, unchanged.
- New populated legacy-state Chromium migration flow.

The new browser flow verified populated saved workouts/routines/settings and unfinished lifting survive migration,
resumed lifting saves only checked sets and excludes warmup volume, future-version imports leave records untouched,
old/new backups restore through Settings, offline reload retains history and loads hybrid/activity modules,
and corrupt stored data shows protection rather than silently resetting. It completed without uncaught JavaScript errors.
The existing suites also cover activity draft reload, partial saves, quota failure/retry, second-tab protection,
hybrid readiness, and a logged ruck changing the next recommendation.

Workflow logs are retained in Actions artifact web-reconciliation-checks-48633661797; summaries are also emitted as check notices.
All fixtures are synthetic, not the owner's records. Tests ran in GitHub Actions; only script syntax was checked locally.

## Remaining boundary
No release, RC1 replacement, Android change or main-branch deployment is included.
Physical iPhone/Safari checks and a complete live service-worker upgrade scenario remain unverified.
The published isolated RC1 preview predates this merge. Do not overwrite its assets.
A green automated run is not evidence of testing the owner's phone or actual personal browser storage.
