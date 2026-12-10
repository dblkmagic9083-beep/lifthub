# Lift Hub: verified website reconciliation

Read HANDOFF.md and docs/WEB_RECONCILIATION.md before continuing.
Branch feat/hybrid-activity-foundation. PR #11 remains draft/unmerged; GitHub now reports it mergeable.
No main deployment or preview replacement was performed. Current work is website maintenance, not an Android release.

## December 10, 2026 result
Commit 881eb66bbd73939f009fd5d31086d1cf2e84369d integrates reviewed main 0c22e99b3c5df114218d69ffe9103df1945bd556.
Main's exercise-order logic and regression test are retained byte-for-byte. Candidate visible label stays 2.10;
offline cache is lifthub-2.10.1 and includes every hybrid/activity runtime file.
No workout/routine migration policy or training prescription changed in the reconciliation.
GitHub Actions run 48633661797 succeeded, including model/progression suites and all three Chromium flows.
The subsequent result-recording change is documentation only. Read newer CI outcomes before claiming later code passed.

## Added coverage
Ten reconciliation checks plus test/legacy-upgrade-browser.cjs exercise synthetic populated legacy state,
saved history, unfinished lifting, fixed routines/settings, checked-only save, warmup exclusion,
old/new backup controls, incompatible backup rejection, offline modules and corrupt-state protection.
The browser runner reuses activity-browser.cjs through exact checked anchors; review it if that harness changes.
This is candidate-state migration testing, not physical Safari/iPhone or every live service-worker update path.

## Scope / boundary
Previously published web-v2.10.0-rc.1 remains the older isolated desktop preview.
Candidate scope and limitations remain in docs/history/CLAUDE-phase3.md and the archived prior handoff.
No automatic conditioning prescription, stopwatch/GPS, event blocks/taper, nutrition or form checker added.
Android signing remains separate. No Android files, app install, personal data or signing material changed.
Production merge/deployment still requires release approval; physical iPhone/Safari checks remain pending.

## Rules
Every new product feature in both apps. Pounds, checked work only, exclude warmups, no invented starting loads.
Preserve history/routine targets, explicit migrations and backward-compatible imports.
Never clear storage or uninstall to fix an update. No new application dependencies, accounts or server.
Keep personal records/photos/keys and private Android diagnostics out of this public repository.
Work GitHub-first; device checks are separate pending work. Maintain handoffs and distinguish tests from deployment.
