# Website main reconciliation and verification

Date: December 10, 2026.

## Inputs and merge decisions
Feature parent: 5ba3224f71d10ead5700a1938bb10d153f293469.
Main parent: 0c22e99b3c5df114218d69ffe9103df1945bd556.
Main's only changed paths since the common base were app.js, logic.js, sw.js and test/logic.test.js.
The app.js change was the visible version from 2.8 to 2.9; retain feature 2.10 and its integration.
The sw.js change was the cache version; retain all feature cache files and advance to lifthub-2.10.1.
The logic.js/test/logic.test.js changes are the exercise-order fix and its test; preserve main's exact blobs.
The merge has both parents and does not replace main with an older branch.

## Added coverage
Ten Node checks verify ancestry, main's exact fix, legacy nonempty state preservation, old/new full backup formats,
additive writes, storage/quota failures, stale-tab rejection, incompatible backup identity rejection and cache completeness.
A new Chromium flow uses only synthetic fixtures: migrate saved workouts/routines/settings and an unfinished workout,
save only checked sets, exclude warmup volume, export a full backup, refuse unsupported imports, restore old/new backups,
reopen offline with new activity/hybrid modules, and protect corrupt storage rather than resetting it.
The existing activity and hybrid browser suites remain unchanged and run alongside this flow.

## Execution boundary
This commit adds the tests; their remote outcome is pending until the corresponding GitHub Actions run completes.
The new scripts passed local JavaScript syntax checks. The container cannot clone the repository over the network,
so full project tests are executed in GitHub Actions, not represented as local passes.
Physical iPhone/Safari testing, a full live service-worker upgrade scenario, and production deployment remain unverified.
No release, RC1 replacement, Android change or main-branch deployment is included.
