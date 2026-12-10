# Lift Hub: reconciliation checkpoint

Read HANDOFF.md and docs/WEB_RECONCILIATION.md before continuing.
Branch: feat/hybrid-activity-foundation. PR #11 stays draft; no production merge or deployment is authorized by this maintenance step.

## December 10, 2026 change
Reviewed main 0c22e99b3c5df114218d69ffe9103df1945bd556 is included as a merge parent.
Preserve its exercise-order fix and regression test exactly. The conflicting app version keeps the feature's 2.10 label, not main's 2.9.
Offline cache is bumped to lifthub-2.10.1. All hybrid/activity runtime files remain cached.
No workout/routine migration policy or training prescription changed in this reconciliation.
The existing Android implementation/signing blocker is separate; no Android files are changed here.

## Checks
CI now runs existing suites plus test/reconciliation.test.js and test/legacy-upgrade-browser.cjs.
The new synthetic populated-state fixture covers saved lifting, unfinished sets, fixed routines, settings,
legacy/new backup import and export, warmup exclusion, corrupt-state protection and offline reload.
Read actual completed CI outcomes before claiming these checks passed. No physical Safari/iPhone tests were performed.
This is a candidate-state migration test, not a claim of testing every live service-worker update path.

## Boundary
No new release, preview overwrite, main merge, or GitHub Pages deployment in this step.
Previously published web-v2.10.0-rc.1 remains the older isolated desktop preview.
Candidate feature scope and limitations are retained in docs/history/CLAUDE-phase3.md and the archived prior handoff.
No automatic conditioning prescription, stopwatch/GPS, event-specific blocks/taper, nutrition or form checker was added.

## Rules
Every new product feature in both apps. Pounds, checked work only, exclude warmups, no invented starting loads.
Preserve existing history/routine targets, explicit migrations and backward-compatible imports.
Never clear storage or uninstall to fix an update. No new application dependencies, accounts or server.
Keep personal records, photos, keys and private Android diagnostics out of this public repository.
GitHub-first development; physical device checks are separate pending work, not a reason to block code/tests.
Update the handoff after reading the new CI outcome. Historical handoffs are preserved under docs/history/.
