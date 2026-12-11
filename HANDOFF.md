# Safety/reliability candidate

This branch is not a production release. Read docs/SAFETY_IMPLEMENTATION.md first.
Web candidate 2.11 / cache lifthub-2.11.0; full backup format 4.
Do not deploy or clear storage to test it. Existing histories and targets must survive.

# Lift Hub website release handoff

Snapshot: December 11, 2026. Read this and CLAUDE.md on main. Older instructions to use only the hybrid feature branch are superseded for the website.

## 1. Current state
The owner approved proceeding with the website independently of Android signing. Web PR #11 is MERGED and the production site was verified LIVE.

- Site: https://dblkmagic9083-beep.github.io/lifthub/
- Visible version: Lift Hub web 2.10; service-worker cache: lifthub-2.10.1.
- Approved source: 161450482a6c2370c499afd68236ef771a9a2b1f.
- Merge: bb426ee97345417432a103d32a91102d602a5b24.
- Fully tested application source: c089b3a2a6e6939850573ff43d8507840f665cc1.
- Upgrade checks: https://github.com/dblkmagic9083-beep/lifthub/actions/runs/48802941992 (success).
- Deployment/live checks: https://github.com/dblkmagic9083-beep/lifthub/actions/runs/48803409857 (success).
- Full public-file hashes and report: https://github.com/dblkmagic9083-beep/lifthub/pull/11#issuecomment-7623758055.
- Physical iPhone/Safari: NOT TESTED. Mobile-size Chromium is not a physical iPhone.

The post-release handoff/CI cleanup changes no runtime files. The old RC1 isolated preview remains unchanged and predates the final release.

## 2. What is live
Typed run/walk, ruck, row, ski, carry, sled, air-bike, hang and repetition-station records. Meters/yards/miles, seconds, repetitions, machine calories and pounds are separate. Only checked segments save; partial results stay partial. Raw drafts, activity history and full backups are connected to the UI.

DEKA FIT remains an adult reference template with twenty ordered segments and blank actuals/loads, not official judging or automatic division-load certification.

Today -> Hybrid physique planner is separate and opt-in: 3-6 weekdays, 30-90 minutes, independent FIVE_WEEK/STEADY periodization, EASY/RUCK/EMOM preference and optional event countdown. Actual recorded work and date-expiring readiness can reduce sets or replace conflicting work. Original baseline set targets still control load progression; reduced sessions do not earn artificial increases. Existing routines/global programming and lifting records are preserved.

Normal web state key: lifthub.v1. Full backup format 3 accepts formats 1-3. Preview backup identity remains separate and is refused by production. Android app data and website history do not automatically sync.

## 3. Release defects fixed
The former worker immediately activated and deleted all other caches on the origin. The release worker waits for old clients to close, precaches a complete runtime, serves its own coherent cached runtime, and deletes only versioned Lift Hub caches. It does not clear user storage.

A deliberately injected HTTP 503 exposed an actual unhandled r.update() promise. app.js now returns it into the existing catch. The strict zero-page-exception assertion remains; failures were not filtered away.

The cache name was already reserved by the unreleased candidate; this is its first production publication. Any later runtime change must use a new cache version and update relevant tests.

## 4. Verification actually performed
Model/activity/editor/hybrid/reconciliation, legacy lifting and progression suites passed, along with four Chromium suites. Synthetic populated history, saved routine targets, unfinished lifting, checked-only saves, excluded warmup volume, old/new backup restore, unsupported/corrupt-data protection, storage failure/retry, writer locking and offline behavior are covered.

The new service-worker suite boots the actual former production code at the same /lifthub/ origin, interrupts installation, verifies old work remains usable, completes the update, preserves unrelated caches, then reopens a raw activity draft under server errors and offline. A 390x844 Chromium viewport and screenshots are recorded; this is not physical Safari validation.

After merge, the existing Pages branch build was explicitly requested. All 23 public runtime files matched the approved source by SHA-256 at 2026-12-11T14:33:26.103Z. The actual public URL then passed a fresh isolated browser flow: Settings version, hybrid setup, 500-meter row logging distinct from lifting reps and offline reopen. No owner records or private backup were used.

## 5. Owner steps
Finish or save existing work, close all Lift Hub tabs/installed windows and reopen the same site/profile. Verify Settings shows web 2.10, then use Today -> Hybrid physique planner or Activities / DEKA / Ruck. Never clear storage to force an update. Keep website exports private; the completed Android ZIP backup is not a website backup. Do not restore a backup simply to activate the new interface.

## 6. Next development
Follow-along conditioning in both apps: equipment-aware EMOM movements, explicit work/rest targets, typed results and resumable session/segment timing. Then race-specific preparation and tapering. These are not included in this release. No automatic ruck-load progression, GPS, nutrition system, certified scoring or form checker was added. Existing global recovery and legacy timer analytics remain unchanged.

Android's implementation/release state is maintained in the private WorkoutLog repository. Its signing and physical upgrade checks are separate. No Android application, key, install or history was modified by this website release.

## 7. Reproduce automated checks
Node 22, Chromium and full Git history; no new npm packages:

```sh
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js test/reconciliation.test.js
node test/logic.test.js
node test/progression.test.js
node test/activity-browser.cjs
node test/hybrid-browser.cjs
node test/legacy-upgrade-browser.cjs
node test/service-worker-upgrade-browser.cjs
# Uses the real deployed URL in a disposable profile with synthetic data only:
node test/live-site-browser.cjs
```

Keep pounds, checked-only work, excluded warmups, explicit migrations, backward-compatible imports and existing routine targets. No destructive resets, new accounts/server or unapproved dependencies. Every new product feature goes into both apps. GitHub-first work does not require the owner's home PC.

Prior root handoffs are archived in docs/history/CLAUDE-before-web-release-2026-12-11.md and docs/history/HANDOFF-before-web-release-2026-12-11.md. Architecture details remain in docs/history/CLAUDE-phase3.md.
