# Lift Hub web: development notes

## Current branch (2026-12-09)
Branch feat/hybrid-activity-foundation, draft PR #11. Main still web 2.8 until merged.
Candidate web 2.9 (cache lifthub-2.9.0) now wires the manual Activities screen into Today.
The old handoff is retained verbatim in docs/history/CLAUDE-web2.8.md.
Companion Android WorkoutLog PR #9. All new features must be implemented in both apps.

## Implemented
- Manual run/walk, ruck, row, ski, carry, sled, air-bike calories, hang and rep-station logging.
- Adult DEKA FIT 20-segment reference workload; actuals stay blank, no guessed weights or official score.
- Separate distance, seconds, repetitions, machine calories and pounds; carry load basis explicit.
- Raw drafts autosave and resume after reload, including incomplete numeric text; only checked work finishes.
- Review/confirm partial completion, details/history, equipment/terrain/modification notes and pace display.
- Full Settings backup version 2 includes activity results and raw draft; imports version 1 or 2.
- No silent reset on corrupt/future data; storage failures are visible, pending edits retained for retry/recovery export.
- Exclusive Web Lock for one writer per origin. A second tab/window is blocked; unsupported browsers fail safely.
- Every new runtime module is included in index.html and the offline cache.
- Existing lifting history, routine targets, progression, XP and hard-set calculations remain separate.

## Structure
Existing UI/storage closure: app.js; lifthub.v1 remains the one storage key.
activities.js = typed result policy; activity-storage.js = result migration/codec.
activity-editor.js = versioned raw form policy; activity-session.js = full-state persistence/backup/writer lock.
activity-ui.js = manual editor/history, storage-failure recovery; no accounts or server.
Old unit-in-name exercise history is not reinterpreted or auto-converted.

## Verification
Run node --test test/activities.test.js test/activity-editor.test.js
Run node test/logic.test.js && node test/progression.test.js
Run node test/activity-browser.cjs (Node 22 and Chromium, no npm dependencies).
Browser script exercises real controls, reload, storage failure/retry, full backup restore, second-tab blocking and offline reload.
Inspect current CI results before claiming those checks pass. Device Safari/iPhone testing is still pending.

## Not implemented
No coordinated hybrid scheduler, physique-first program, explicit periodization selector, race taper,
activity-aware muscle recovery/coach, GPS or automatic activity timing. These logs do not yet change training plans.
DEKA modifications are text notes; no certified movement judging or load standards enforcement.

## Preserve
Pounds, checked-only saved work, excluded warm-ups, explicit migrations, backup compatibility, existing targets.
Never clear localStorage as a repair. Never invent starting weights. No new packages without owner approval.
GitHub-first work while owner is at work. No phone test requirement to block suitable automated development.
Bump displayed version/cache when shipped scripts change. Do not call the branch live before merge/deployment.
