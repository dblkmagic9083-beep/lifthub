# Lift Hub review and repair handoff

Snapshot: December 14, 2026. Read this and CLAUDE.md on fix/reliable-saves-safety (draft PR #13).
GitHub is source of truth. This candidate is NOT merged or deployed.

## Current source and reconciliation
Reviewed main 811b646a9f89c08ad6fa63c930077b20580f6b87 was merged INTO the safety branch. The Glute Focus Full Body (3d) template, nine-template tests, exercise-order fix and routine-save failure protections were retained. Main was not rewritten. PR #13 reported mergeable after reconciliation; refresh refs before further changes.
Tested runtime/test commit: 4dc32b4331aa95cc14edb97aed962aa06293dda9.
Verified run: https://github.com/dblkmagic9083-beep/lifthub/actions/runs/49378304149.
Readable results: docs/REVIEW_FIX_20261214.txt. Earlier safety evidence remains in docs/SAFETY_VERIFICATION.md and docs/SAFETY_LAST_RUN.txt.
The following documentation/CI cleanup changes no application/test source. One-time repair workflow/script were removed. Normal CI is read-only and tests committed code.

## Repairs in this review
- Independent failed-save operations: a successful settings or other state write cannot dismiss an unsaved timer/routine/finish result and its retry. Recovery export remains separate from normal backup import.
- Routine edits commit a candidate copy. Storage failures leave both persisted and in-memory routine lists unchanged and keep the editor open. Retry reads the current draft; existing routine IDs/targets are retained on edits. A changed editor is not overwritten by a stale retry.
- Workout discard is transactional at snapshot level. A failed write retains the active session. Finish/discard retries are bound to the original workout identity, and timer retries are bound to the original timer object.
- An active safety hold suppresses warm-up/load-fill suggestions and prevents previous-set or next-set automatic load/repetition copying. Manual factual entry and saving already-performed work remain available. Existing lifter estimate hold gating is retained, not re-created.
- The prior pass's strict nested backup validation, honest post-restore feedback, persistent pain hold, optional starting estimates and unknown effort behavior remain.

## Verification observed
138 model/validation tests, 66 legacy logic checks and 32 progression checks passed (236 checks).
Six Chromium flows passed: activities, hybrid, populated legacy upgrade/backup, actual service-worker upgrade, safety failure/retry, and new review regressions.
New regressions cover unrelated successful writes after timer failure, exact-one retry saves/reload, routine rollback/latest draft/targets, discard rollback, and held manual entry with estimates enabled.
Tests use synthetic records. They do not establish physical iPhone/Safari behavior, the owner's browser profile, or medical safety certification.

## Data boundaries
Visible label: Lift Hub web 2.11 candidate. Cache: lifthub-2.11.1, not published.
Normal state key remains lifthub.v1. Full backup format 4 accepts 1-4; no schema reset or personal-data access.
An older format-3 production client cannot import format-4 backups. Never relabel files or clear browser storage.
Preserve pounds, checked-only work, excluded warm-ups and existing routines/history. No new dependencies, accounts or server.
Android and web histories do not automatically sync. Keep private device/signing information out of this public repository.

## Limits and next work
This review is not completion of every audit item. Old timer results still use lifting-set storage; distance/calories must use the typed activity logger. Legacy name-based units, including the carry note in the retained Glute template, have not been silently converted.
Per-movement restrictions, medically safe substitutions, calibrated activity-purpose workload, program-specific volume, curated demos, UI simplification, durable follow-along timers, race blocks/taper and full Glute template parity remain separate work.
Before release: review the reconciled PR, review version identity, run physical browser acceptance when available, and obtain production approval. Do not restore a backup merely to activate a new interface. No deployment occurred during this review.

## Companion
Android PR #12 carries corresponding retry/manual-hold repairs on its unreleased candidate branch. Consult its private HANDOFF for actual current test and signing status; do not infer an APK release from web checks.
Every shared product behavior must remain consistent across both apps, even when release dates differ.

## Checks
Node 22, Chromium and full git history, no new npm packages:
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js test/reconciliation.test.js test/safety.test.js
node test/logic.test.js
node test/progression.test.js
node test/activity-browser.cjs
node test/hybrid-browser.cjs
node test/legacy-upgrade-browser.cjs
node test/service-worker-upgrade-browser.cjs
node test/safety-browser.cjs
node test/review-regression-browser.cjs

Previous root handoffs are archived under docs/history/*before-review-fix-2026-12-14.md. Historical source-generation scripts are not normal build commands.
