# Lift Hub continuation handoff

Snapshot: December 10, 2026. Read this on feat/hybrid-activity-foundation, not only main.

## Current maintenance task
The owner asked to resolve the website conflict and test the combined version independently of Android signing.
This change integrates reviewed main 0c22e99b3c5df114218d69ffe9103df1945bd556 into the feature branch.
PR #11 remains draft. Main is not updated by this merge; the merge direction is main INTO the feature branch.
Refresh refs and the actual PR status before further work.

## What is preserved
- Main's exercise-order fix in logic.js and regression in test/logic.test.js are retained byte-for-byte.
- Feature app.js stays intact, including opt-in hybrid, activity logging, writer protection, backups and existing routines.
- Conflicting visible versions resolve to candidate 2.10 rather than main 2.9; offline cache is now lifthub-2.10.1.
- Typed activity/draft/hybrid modules remain in index.html and the offline cache.
- No user's workout data or private device/signing information was used in the tests.

## Verification
See docs/WEB_RECONCILIATION.md. The new merge must pass its own CI; old green runs do not validate this source.
Commands (Node 22, Chromium, full Git history):

```sh
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js test/reconciliation.test.js
node test/logic.test.js
node test/progression.test.js
node test/activity-browser.cjs
node test/hybrid-browser.cjs
node test/legacy-upgrade-browser.cjs
```

The new tests preserve a populated synthetic legacy state, resume unfinished lifting, save checked sets only,
exclude warmup volume, restore both backup versions through Settings, reject a future backup, reopen offline,
and refuse to reset corrupt storage. They do not establish physical Safari/iPhone or all live PWA update behavior.
At the time this commit is authored, remote execution of the reconciled tests is pending. Read the actual CI result.
No main deployment or published preview update is part of these checks.

## Feature scope
Phases 1-3: typed activity records, manual activity/DEKA/ruck logging, persistent drafts/history, full backups,
separate opt-in physique-first hybrid planner, date-expiring readiness, overlap rules and independent periodization.
Fixed old routines, global goal/split and checked lifting history are not replaced by hybrid mode.
Normal state key remains lifthub.v1; backup format is 3, accepting versions 1-3.
Event date remains countdown only. No new EMOM prescriptions, stopwatch/GPS, race blocks/taper or nutrition system.
Old global recovery/timer analytics remain unchanged. Hybrid rules are product heuristics, not medical measurements.
Companion Android is implemented on its own branch, with a separate unresolved signing/release task.

## Release boundaries and next actions
1. Verify completed checks for the exact reconciled source; correct any failures without weakening data-preservation assertions.
2. Keep PR #11 draft until review/release approval. The current instruction covers conflict resolution/testing, not stable deployment.
3. Physical iPhone/Safari checks remain pending. Do not confuse desktop Chromium with device tests.
4. The existing isolated preview web-v2.10.0-rc.1 is unchanged and predates this reconciliation. Do not overwrite it.
5. Next product work remains follow-along conditioning and resumable session timing in both apps.

## Non-negotiables
Pounds; checked results only; exclude warmups; never guess first weights from an incomplete profile.
Preserve targets/history, explicit migrations and backup compatibility. No uninstall/storage clear/destructive repair.
No new dependencies/accounts/server without approval. Work GitHub-first while the owner is at work.
No private Android diagnostics, keys, personal training records or photos in this public repository.

## Prior detail
Previous complete handoff preserved verbatim: docs/history/HANDOFF-before-web-reconciliation-2026-12-10.md.
Previous CLAUDE preserved verbatim: docs/history/CLAUDE-before-web-reconciliation-2026-12-10.md.
Phase-3 architecture: docs/history/CLAUDE-phase3.md. Preview boundary: WEB_TEST_RELEASE.md.
