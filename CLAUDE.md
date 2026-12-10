# Lift Hub handoff: isolated test preview

## Source / release boundary
GitHub main is source of truth. Branch feat/hybrid-activity-foundation, draft PR #11.
Main/public Pages remain 2.8; integrated candidate is 2.10. Companion Android PR #9 is v0.21.0.
Complete phase-3 architecture and constraints are retained verbatim in docs/history/CLAUDE-phase3.md.
Earlier handoffs remain in docs/history. Read those before changing planner, logging or persistence behavior.

## Test-release preparation (December 10, 2026)
Owner approved release preparation, not main merge/deployment.
Workflow .github/workflows/test-preview.yml packages an isolated standalone desktop-browser HTML file,
ZIP, source/checksum manifest and instructions. It is triggered only by [test-release] in a feature-branch
push message or workflow_dispatch on that branch. It publishes web-v2.10.0-rc.1 as prerelease, NOT latest.
Check the actual workflow and release assets before claiming the preview exists.

The build script only writes dist/. Production app.js/index.html/sw.js and other runtime files are unchanged.
Inline wrapper transformations: lifthub.preview.v2_10_rc1 storage/lock, lifthub-web-preview backup application ID,
no manifest/service-worker registration, all runtime JS/CSS/icons embedded, persistent TEST PREVIEW banner.
The preview does not touch lifthub.v1 or replace the public PWA. Its exports must not restore into the live app.
This is a desktop file preview, not a hosted iPhone installation. Real Safari/iPhone testing remains pending.

## Verification
Production regression tests run unchanged first: activity/editor/hybrid models, logic/progression and both Chromium flows.
The build generates copies of the browser harnesses directed at the actual standalone file:// distributable.
These test draft reload, checked-only saves, quota failure/retry, preview backup restore, one-writer protection,
offline reload, hybrid settings/start/readiness/ruck adjustment, unchanged production-key sentinel and preview backup ID.
No passing claim without observing the corresponding completed workflow. No new npm/application dependencies.

## Remaining
All prior phase-3 limits remain: no automatic conditioning prescription, stopwatch/GPS, event-specific taper,
nutrition, certified DEKA judging or form checker. Event date is countdown only. Legacy timed analytics remain.
Next product work after test-release validation: actual follow-along conditioning sessions in both apps.

## Preserve
Every feature in both apps. Pounds; checked work only; excluded warm-ups; no invented starting weights.
Explicit migrations and backup compatibility; keep existing routines/history/global programming unchanged.
No clear-storage/uninstall/destructive fixes; no accounts/server or unapproved dependencies.
GitHub-first while owner is at work. Device tests are separate pending work, not a block on suitable code tests.
Update this handoff and push changes. Main merge and public deployment require separate approval.
