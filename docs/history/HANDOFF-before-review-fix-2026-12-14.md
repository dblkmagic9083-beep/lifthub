# Lift Hub safety/reliability handoff

Snapshot: December 11, 2026. Read on fix/reliable-saves-safety, draft PR #13. GitHub is source of truth.

## Current status
The first safety/reliability implementation pass is complete and tested on an isolated branch. It is not merged or deployed.
Production main at the review baseline is 079b1f992c324ee7e8df6ab288c947b02ffd0c9a (web 2.10). Do not repeat old claims that hybrid remains unmerged; PR #11 was already released. This PR is the later safety work.

Verified application/test source: de18e9249bb74b302eb44854abbf8be86b69ced3.
Verification run: https://github.com/dblkmagic9083-beep/lifthub/actions/runs/48826657583.
Subsequent handoff/CI cleanup changes documentation and workflow only, not runtime source.

## What changed
1. Workbook-style nested backup validation was added for actual workout/item/set/routine/settings structures, IDs, references, dates, finite values and flags. Invalid incoming data is refused before persistent replacement. Valid legacy records and unknown extension metadata are preserved.
2. Workout finish and timer save operate on candidate copies; they only clear inputs and show success after persistence. Failed legacy writes stop success paths, show persistent retry and allow raw recovery export. A rendering failure after import reports that restoration succeeded, rather than claiming nothing changed.
3. A versioned shared safety hold applies across generated plans, saved-program prescriptions, hybrid starts and timed starts. Pain reports latch it. Normal readiness, midnight, disabling hybrid and old-backup restore cannot silently clear it. Explicit review is required. Manual logs and saving completed work remain possible.
4. Unreported new effort stays unknown. Starting-load estimates are optional and default off. Recovery numbers are labeled as lifting-fatigue heuristics, with unknown input called out. Historical effort values cannot reliably be distinguished from old defaults and are not rewritten.

## Versions and compatibility
Candidate UI label: Lift Hub web 2.11 candidate. Offline cache: lifthub-2.11.0.
State key: lifthub.v1. New optional settings.safety: {version:1,hold:boolean,estimates:boolean}.
Full backup format 4 accepts 1-4 and preserves an existing hold during an older backup restore. Old production format-3 clients refuse new format-4 backups. Preview and raw-recovery identities remain distinct from normal importable backups.
No database reset, browser-storage clear, accounts/server, dependency addition or personal-data upload.

## Actual verification
138 model/validation tests + 66 legacy logic checks + 32 progression checks = 236 automated checks, all passed.
Five Chromium flows passed: activity logging, hybrid behavior, populated legacy migration/restore, actual service-worker upgrade, and new safety/failure/retry behavior.
New browser checks inject failed writes, retry without duplicating history, verify unknown effort, enforce shared hold across reload and modes, retain manual-only entry, and distinguish a post-restore rendering failure from a rejected restore.
All data is synthetic. This is not physical iPhone/Safari or the owner's actual browser profile. See docs/SAFETY_VERIFICATION.md for test-maintenance details and exact scope.

## Companion Android
WorkoutLog PR #12 implements the corresponding safeguards on the existing unreleased hybrid branch. Its compile/emulator evidence and signing status belong in the private Android repository. No Android APK is released by web work. Android and web records do not automatically sync.

## Next release steps
Review PR #13, confirm website backup and physical browser behavior, and explicitly promote the tested web candidate. Do not clear storage or restore a backup merely to activate an update. A production label/cache change is a runtime change and requires validation. Do not overwrite the old RC1 preview.
Android promotion still requires resolving its existing signing/upgrade constraints separately. The user's home-PC availability must not block suitable GitHub coding/testing.

## Remaining product work
Per-movement restrictions and movement-specific alternatives; program-specific volume guidance; corrected old-timer measurement types; activity-purpose/intensity classification; curated demos; simplified Today flow; automatic follow-along conditioning, resumable timing and race blocks/taper. These are not secretly finished by a shared hold or a logger.

## Reproduce
Node 22, Chromium and full Git history, no new npm packages:

```sh
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js test/reconciliation.test.js test/safety.test.js
node test/logic.test.js
node test/progression.test.js
node test/activity-browser.cjs
node test/hybrid-browser.cjs
node test/legacy-upgrade-browser.cjs
node test/service-worker-upgrade-browser.cjs
node test/safety-browser.cjs
```

CI now validates these committed files without generating application code or pushing bot edits. Historical one-shot patch scripts should not be run against current code. Preserve weights in pounds, checked-only results, warm-up exclusion, old routine targets and history. Every shared feature belongs in both apps.
