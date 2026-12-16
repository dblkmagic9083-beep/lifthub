# Training Programs navigation candidate

Renames Today entry, adds four program cards with descriptions, example weekly layouts, active indicator and explicit configuration before saving. Syntax checked only; full browser regression pending. No deployment. Android parity remains pending.

# Additional unified tracks candidate

Base production commit 0ea556ef94378d2be44b22e22aafc7c081ff7770 passed safety, upgrade and Pages deployment. New Strength & Conditioning and Lift / Run modes reuse hybrid policy and lifting templates. Conditioning instructions link to activity logger; no automated intervals or individualized running targets yet. Syntax and layout smoke checks only; full CI pending. Android parity pending. Do not deploy without approval and passing checks.

# December 16 release checkpoint

Diagnostic run for 073b553: 13 of 14 independent suites passed; legacy offline test opened obsolete cache. Updated assertion to current cache without removing preservation checks. Rerun required. Owner approved unified engine with multiple tracks; design spec in docs/UNIFIED-ATHLETE-ENGINE.md. No deployment claim until checks and Pages succeed. Android remains in scope.

# Release verification follow-up

Three CI suites failed on ad55681. Found stale hardcoded cache assertions in reconciliation and worker-upgrade tests; updated to candidate cache and added athlete layout regression. Job logs unavailable through connector; other failures may remain. No deployment until current checks pass.

# Complete Athlete candidate

First web implementation: opt-in fixed weekday layout, three lifting templates, conditioning logger links. Syntax and layout smoke check passed; full regression and cache assertions pending. Friday accelerations manual; DEKA/OCR station timers and IBEX not implemented. Android companion pending. No release.

# Pending web repair and hybrid expansion (2026-12-16)

Working branch: fix/web-search-backup-hybrid-next. Base: 277efc9c53fb4f4792feae67fe7ceb84e4f94edd. Not tested or deployed. Owner reports exercise search and Save Data broken. Search CSS explicitly displayed hidden buttons; candidate fixes visibility and expands matching. Backup share rejection was swallowed; candidate adds feedback and download fallback. Exact reported save control and physical Safari behavior still need reproduction. Run existing full suite, update cache assertions, add search and rejected-share browser regressions before release. Do not merge without owner approval.

Next: extend existing typed activity/hybrid engine, not duplicate it. Follow-along conditioning with work/rest, typed time/distance/load/reps, station transitions, pause/resume, equipment substitutions, event benchmarks. DEKA STRONG-inspired no-run ten-station mode; verify official rules before claiming exact match. IBEX event identity/format needs owner confirmation. Hybrid week balances strength, explosive work, aerobic base, intervals and recovery. Preserve safety hold and backups; Android parity deferred. No live personal data in tests.

# Lift Hub handoff: web 2.11 released

December 15, 2026. The owner approved this release.

## 1. Released
- PR #16, merge 4196fe013995b7a2cbeff95a072d16832b100325. It includes all of PR #13.
- Reliable saves: failed saves keep the entry and offer a retry. Backups are checked before they replace anything.
- Safety hold: "Report pain" pauses recommendations and timed starts until the owner clears it.
- Explosive Athlete Full Body (3d) template. Source and limits: docs/HANDOFF-explosive-routine-2026-12-15.md (its spec is now implemented on web).
- New cache version, so installed apps can fetch Glute Focus and Explosive Athlete.

**Behavior change:** profile-based starting weights are now OFF by default. Turn them on in Settings > Safety / estimates > "Enable optional estimates".

## 2. Verified
- 138 model/validation tests, 66 logic checks, 32 progression checks and 7 Chromium flows passed, including old-to-new upgrade, offline reopen and preserved history.
- New `test/programs-browser.cjs` adds the Explosive template through the UI, checks all 3 routines exactly, loads a plan and confirms existing records survive.
- GitHub checks on the merge commit passed: https://github.com/dblkmagic9083-beep/lifthub/actions/runs/49606008456
- The public site was read after the merge: `sw.js` reports `lifthub-2.11.2` and `programs.js` contains the Explosive template.

Not verified: the live-site Chromium flow (the session's network blocked it) and any physical phone.

## 3. Owner steps
1. Finish or save any open workout.
2. Close every Lift Hub tab and window, then reopen. A second close and reopen may be needed.
3. Settings should show "Lift Hub web 2.11".
4. Today > My routines > Program templates > Explosive Athlete Full Body (3d) > Use program.

Never clear browser storage to force the update.

## 4. Android: not released
- WorkoutLog draft PR #13 has Glute Focus and Explosive Athlete. Its unit tests and build pass.
- Do not merge it yet. Every push to Android main publishes an APK, and the v0.21 candidate work recorded that the signing secret does not match the published v0.19.0 APK. A mismatched APK will not install over the owner's app.
- Next: compare the certificate of the app installed on the phone with the published APK and the signing secret, then fix the secret. Never uninstall or clear data. Details are in the private WorkoutLog repository.
- The Android save/safety companion is draft PR #12 and targets the hybrid candidate branch, not main.

## 5. Next work
- Resolve Android signing, then release the Android changes together.
- Run `node test/live-site-browser.cjs` from a machine that can reach the site.
- Follow-along conditioning with work/rest targets and typed results.
- Known limits: old timer results use lifting-set storage, and carry distances in Glute Focus and Explosive Athlete are stored as reps with a "Meters" note.

## 6. Checks
Node 22, Chromium and full git history (the reconciliation test fails in a shallow clone):

```sh
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js test/reconciliation.test.js test/safety.test.js
for t in logic.test.js progression.test.js activity-browser.cjs hybrid-browser.cjs legacy-upgrade-browser.cjs service-worker-upgrade-browser.cjs safety-browser.cjs review-regression-browser.cjs programs-browser.cjs; do node test/$t || break; done
```

Earlier handoffs are in docs/history/.
