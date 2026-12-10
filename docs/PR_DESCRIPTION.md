## Scope: phases 1-3 plus an isolated test preview
This supersedes the original phase-1 description. **Still draft/unmerged. Main and public Pages are unchanged.**

- Typed activity measurements, checked-only completion, manual activity UI, DEKA reference, durable drafts/history and versioned backups.
- Separate opt-in physique-first hybrid planner with day/time setup, readiness, equipment filtering, independent periodization and activity-overlap adjustments.
- Existing lifting routines, global goal/split settings and lifting analytics are preserved.
- Matching Android implementation: dblkmagic9083-beep/WorkoutLog PR #9.

## Verification
98 activity/editor/hybrid Node tests, 65 existing logic checks, 32 progression checks and actual Chromium activity/hybrid browser flows passed for the integrated implementation.
The preview workflow reruns these and then tests the exact single-file distributable through the browser flows with file:// loading, a separate storage key, preview-only backups and no service-worker registration.

## Test release
`web-v2.10.0-rc.1` contains a standalone desktop-browser HTML preview, optional ZIP, and checksum/provenance files. It does not deploy or replace GitHub Pages. See WEB_TEST_RELEASE.md.
Physical iPhone/Safari and installed-PWA checks are still pending. Do not infer them from Chromium checks.

## Remaining
Automatic conditioning prescription, stopwatch/GPS, race-specific blocks/taper, nutrition, certified DEKA judging and form checking are not implemented. Event date is countdown only. Legacy timed-workout analytics/global recovery display are unchanged.
Merge/deployment requires separate release approval after reviewing test results. No storage clearing or uninstall as a fix.
