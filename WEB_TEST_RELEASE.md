# Lift Hub 2.10 RC1: isolated test preview

This is a standalone test copy, not an update to the installed PWA. Main and public GitHub Pages remain unchanged.

## Open it
Download LiftHub-v2.10.0-rc.1-preview.html and open that file in a desktop Chrome or Edge browser.
The ZIP contains the same HTML plus these instructions and a source/checksum manifest. No server or installation is needed for the standalone desktop preview.
A TEST PREVIEW banner must be visible. Start with sample entries, not your only copy of important data.

## Data isolation
The preview uses its own localStorage key and writer lock. It does not register a service worker, replace the live PWA or upload training records.
Preview backup files use a different application ID so the regular app refuses them. Do not manually change that ID to force an import.
Keep using the existing app for real training history until the update is approved. Browser storage can be cleared by browser/private-mode policies; this preview is not a substitute for backups.

## Test these flows
- Today -> Hybrid physique planner: choose days, minutes and readiness; review the separate plan and explanations.
- Today -> Activities / DEKA / Ruck: enter a draft, close and reopen the same HTML file, and confirm it resumes.
- Check only completed segments, save a partial activity and verify that distance is not counted as lifting reps.
- Start a DEKA reference session and verify that all actual results and loads begin blank.
- Export a preview backup, change sample data, and restore that preview backup. Use sample data only.

## Boundaries
This tests the actual candidate's activity/hybrid UI in an isolated wrapper. Desktop Chromium file loading, drafts, partial saves, storage failure/retry, backup restore, second-tab protection, offline reload and hybrid flows run before publication.
It is not a hosted iPhone PWA and does not establish Safari installation behavior, background timing or physical-phone compatibility. Those checks remain pending.
Automatic conditioning prescriptions, stopwatch/GPS and event-specific tapering are not included. The event date is only a countdown.

Do not uninstall the live app or clear its browser storage to try this preview.
