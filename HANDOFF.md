# Lift Hub web handoff

## Current phase
Web-only stabilization and release-candidate verification. Owner requested focusing on the web app on December 8, 2026. Android work is paused for this milestone; Android signing/emulator problems do not block web verification. Long-term feature parity remains a roadmap goal.

## Source of truth
- Repository: dblkmagic9083-beep/lifthub.
- Main/live baseline: web 2.8, 2c797a4c1b9eb09dd0e485170f7acbdfd905e33c at the start of this task.
- Repair branch: fix/audit-integrity-2026-12-07, PR #10. Do not merge the older standalone Hero branch over the newer main implementation.
- Target candidate: 2.8.1-rc1. A candidate label is not a release or a device-test claim.
- Do not infer a passing current revision from older check reports.

## Immediate scope
Complete already-written follow-ups: preserve selected routine targets when editing the profile, retain fixed bodyweight reps, save timer state without unnecessary page-render writes, and test award persistence/storage-failure recovery. Existing repairs cover strict backups, safe routine names, guarded routine progression, final volume/time limits, persistent awards and interval-workout recovery.

## Verification
Run `node test/run-web-checks.js` from the repository root. Node 22, Python 3, and Chrome/Chromium are needed; no runtime dependencies are added.
The command runs existing logic/progression suites, audit/integrity tests in UTC and America/New_York, JavaScript syntax checks, and at least 21 isolated real-browser flow checks. Missing evidence or browser availability is a failure, not a skipped success. Reports are written to `.web-checks/`.

The completion workflow applies the previously pending scripts to the exact starting commit, checks all tests, and commits only passing changes to the repair branch. A concurrent branch change stops the push. The regular Web checks workflow is read-only. Neither workflow deploys or changes Android.

## Release gates
1. Verify the exact candidate code, not a patch script waiting to run.
2. Review the current PR and passing evidence.
3. Prepare final web version/cache and merge deliberately; main deploys to GitHub Pages.
4. Separately check real iPhone/Safari installation, offline use, update-with-active-session behavior and backup restore with disposable data.

## Non-negotiable
No uninstall/clear-storage fix. Never use the owner's real data in tests. Backups/history/routines take priority over new features. Existing valid version-1 backups remain supported. Store only completed working sets for rewards. No guessed first weights without a lifter profile. Keep local-only data and no required accounts/services.

## Deferred
Readiness, plateau detection, adaptive deloads, equipment-specific inventory and OCR event planning are not part of this repair milestone.
