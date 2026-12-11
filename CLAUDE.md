# Safety/reliability candidate

This branch is not a production release. Read docs/SAFETY_IMPLEMENTATION.md first.
Web candidate 2.11 / cache lifthub-2.11.0; full backup format 4.
Do not deploy or clear storage to test it. Existing histories and targets must survive.

# Lift Hub: production website released

Snapshot: December 11, 2026. GitHub main is the source of truth for the web app.
Read HANDOFF.md and docs/WEB_DEPLOYMENT_2026-12-11.json. Historical draft/conflict warnings no longer describe web PR #11.

## Verified production state
PR #11 merged at bb426ee97345417432a103d32a91102d602a5b24.
Website: https://dblkmagic9083-beep.github.io/lifthub/
Visible Settings version: Lift Hub web 2.10. Offline cache: lifthub-2.10.1.
Deployment run 48803409857 verified all 23 public runtime files against the approved source, then passed
an isolated LIVE Chromium flow for version, hybrid setup, typed activity saving and offline reopening.
Public bytes verified at 2026-12-11T14:33:26.103Z. Physical iPhone/Safari remains NOT TESTED.
No Android application changes or APK publication occurred. Its signing issue is separate.

## Release fixes and coverage
Full model/progression/Chromium suites passed in run 48802941992 at c089b3a2a6e6939850573ff43d8507840f665cc1.
The runtime and tests deployed are identical to that source. Main's newer exercise-order fix is retained.
The real service-worker upgrade test starts from the former production main on the same /lifthub/ origin.
It covers interrupted installation, in-progress lifting, checked-only completion, history/routine preservation,
unrelated-cache preservation, server failures, raw activity drafts and offline reopening at mobile viewport size.
Service worker waits naturally for old clients to close, caches one complete runtime and cleans only Lift Hub caches.
app.js returns r.update() so its existing catch handles offline/503 update checks. Do not remove this return.
No app data is cleared, and the normal storage key remains lifthub.v1.

## Features and boundaries
Typed manual activities, DEKA reference, resumable drafts/history, full backups, independent opt-in physique-first
hybrid planning, readiness/overlap guidance, equipment-aware lifting and separate periodization are now on main/live.
Existing routines and global targets stay separate. No automatic EMOM prescription, GPS/activity stopwatch,
race-specific preparation/taper, nutrition or form checker. Event date is still countdown only.
The old isolated RC1 assets were not overwritten. Do not import preview backups into production.

## Continuation
Use main for web changes; do not repeat the already completed conflict resolution or PR #11 merge.
Finish/leave a workout safely before closing all Lift Hub windows and reopening to pick up a waiting update.
Never tell the owner to clear browser storage. Android ZIP backups are not website backups.
Keep implementation, automated verification, live deployment and physical-device verification distinct.
Every new product feature belongs in both apps, even when their release dates differ. Next product work:
follow-along conditioning with equipment-aware work/rest targets, typed results and resumable timing.

## Non-negotiables
Pounds; no guessed first loads without a complete profile; checked work only; excluded warmups.
Preserve history, routine targets, explicit migrations and compatible backups. No resets/uninstalls as repairs.
No unapproved dependencies, accounts or server. Keep private records/photos/signing diagnostics out of this public repo.
Work GitHub-first and update the handoffs. Prior handoffs remain archived under docs/history.
