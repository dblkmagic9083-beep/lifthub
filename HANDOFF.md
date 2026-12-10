# Lift Hub continuation handoff

Snapshot: December 10, 2026. Read on feat/hybrid-activity-foundation, not only main.

## Current status
The owner asked to resolve the website conflict and test the combined version independently of Android signing.
DONE: reviewed main 0c22e99b3c5df114218d69ffe9103df1945bd556 was merged INTO the feature branch in commit
881eb66bbd73939f009fd5d31086d1cf2e84369d. GitHub PR #11 now reports mergeable=true, draft=true, merged=false.
Main/Pages were not deployed by this work. Refresh refs and PR status before any next action.

## Verified result
GitHub Actions run https://github.com/dblkmagic9083-beep/lifthub/actions/runs/48633661797 completed successfully.
All syntax, activity/editor/hybrid/reconciliation, existing lifting/progression and all three Chromium suites passed.
See docs/WEB_RECONCILIATION.md for exact tested commit, merge choices, evidence and limits.
The result-recording commit changes documentation only, not tested source.

## What is preserved
- Main's exercise-order fix in logic.js and test/logic.test.js are byte-identical to reviewed main.
- Feature app.js remains intact, including opt-in hybrid, activity logging, writer protection, backups and routines.
- Candidate visible version remains 2.10 instead of main 2.9; offline cache advances to lifthub-2.10.1.
- Typed activity/draft/hybrid modules remain loaded and cached. Production storage key is still lifthub.v1.
- No personal workout data or private device/signing information was used in tests.

## Test commands
Node 22, Chromium and full Git history are required; no new packages.

```sh
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js test/reconciliation.test.js
node test/logic.test.js
node test/progression.test.js
node test/activity-browser.cjs
node test/hybrid-browser.cjs
node test/legacy-upgrade-browser.cjs
```

New synthetic legacy tests preserve populated records/fixed routines/settings and unfinished lifting,
resume and save only checked sets, exclude warmup volume, exercise old/new backup controls,
reject future backup versions, reopen offline, and refuse to reset corrupt storage.
They do not establish physical Safari/iPhone or every live PWA update path. Existing browser suites remain unchanged.
A later code change requires new validation. Do not reuse this pass to justify untested changes.

## Feature scope
Phases 1-3: typed activities, manual activity/DEKA/ruck logger, persistent drafts/history, full backups,
separate opt-in physique-first hybrid planner, date-expiring readiness, overlap rules and independent periodization.
Existing routines, global goal/split and lifting history are not replaced by hybrid mode.
Full backup format 3 accepts versions 1-3. Event date is still countdown only.
No new EMOM prescriptions, stopwatch/GPS, race blocks/taper or nutrition system was added.
Old global recovery/timer analytics remain unchanged. Hybrid rules are product heuristics, not medical measurements.
Companion Android is implemented on its own branch and has a separate unresolved signing/release task.

## Next actions / release boundary
1. Review the recorded passing reconciliation and current PR status. Keep PR #11 draft until release approval.
2. Complete physical iPhone/Safari testing when available; desktop Chromium does not establish device behavior.
3. No main deployment or new preview was requested by this maintenance step. Do not silently merge/publish.
4. Published isolated web-v2.10.0-rc.1 remains unchanged and predates reconciliation; never overwrite its assets.
5. Next product work remains follow-along conditioning and resumable timing in both apps.

## Non-negotiables
Pounds, checked work only, excluded warmups, no guessed first weights from incomplete profiles.
Preserve targets/history, explicit migrations and backup imports. No uninstall/storage clear/destructive repair.
No new dependencies/accounts/server without approval. Work GitHub-first while the owner is at work.
No private Android diagnostics, keys, personal records or photos in this public repository.

Prior full handoff: docs/history/HANDOFF-before-web-reconciliation-2026-12-10.md.
Prior CLAUDE: docs/history/CLAUDE-before-web-reconciliation-2026-12-10.md.
Architecture: docs/history/CLAUDE-phase3.md. Preview boundary: WEB_TEST_RELEASE.md.
