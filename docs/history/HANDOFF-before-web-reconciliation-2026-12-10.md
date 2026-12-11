# Lift Hub: continuation handoff

Snapshot: December 10, 2026. Read this file and `CLAUDE.md` on `feat/hybrid-activity-foundation`, not just main. This is a documentation-only update: no merge, deployment, new feature, or fresh test execution.

## 1. Current state

Repository: `dblkmagic9083-beep/lifthub` (public). Companion: `dblkmagic9083-beep/WorkoutLog` (private), Android package `com.personal.workoutlog`. Every new feature must be implemented in both apps.

| Item | Snapshot |
| --- | --- |
| Feature branch | `feat/hybrid-activity-foundation` |
| Feature head before this handoff commit | `550105ba95f4c937f7e679e44ae24dc0d272c9d1` |
| Main head read for this handoff | `0c22e99b3c5df114218d69ffe9103df1945bd556` |
| PR | [#11](https://github.com/dblkmagic9083-beep/lifthub/pull/11), open, draft, unmerged |
| Merge status at this check | `mergeable: false`; reconcile conflicts before merge |
| Integrated candidate | Web 2.10, cache `lifthub-2.10.0` |
| Test release | [web-v2.10.0-rc.1](https://github.com/dblkmagic9083-beep/lifthub/releases/tag/web-v2.10.0-rc.1), published isolated preview |
| Production deployment | Hybrid is not merged. Current hosted Pages response was not inspected for this handoff. |

### Correction to old status summaries

Main has advanced independently since the hybrid branch was created. Compared with earlier base `2c797a4c1b9eb09dd0e485170f7acbdfd905e33c`, the latest main changes `app.js`, `logic.js`, `sw.js`, and `test/logic.test.js`. Do not repeat the blanket claim that main/public production has not changed. Preserve the newer exercise-order work while resolving the feature branch's conflicts; do not reset main or discard those fixes.

Android also has independent main changes and an unresolved release-signing issue. Its candidate has not been published by the recorded release attempts. Detailed signing/device diagnostics belong in the private Android repository's `HANDOFF.md`, not this public project. A matching feature implementation does not mean a compatible Android update is available.

## 2. Product direction and non-negotiables

Physique-first hybrid programming adds strength/muscle training, endurance, rucking, conditioning, and OCR/DEKA practice without rewriting existing routines, goals, split counters, or history.

Keep pounds, checked-only results, excluded warm-ups, separate measurement types, explicit migrations, and backward-compatible backup imports. Never invent starting loads from an incomplete lifter profile. Never clear browser storage/uninstall as an update fix. No unapproved application dependencies, accounts, or server.

GitHub is source of truth. Work GitHub-first; physical device tests remain separate pending work and must not block suitable automated development. Maintain equivalent features in both apps and update both handoffs. Keep secrets, personal records, photos, and private diagnostics out of this public repository.

## 3. Implemented on the feature branch

### Activities

Manual logging for run/walk, ruck, row, ski, carry, sled, air-bike calories, hangs, and rep-based stations. Actual distance, seconds, repetitions, machine calories, and pounds are distinct; distance input supports meters/yards/miles. Carry load basis is explicit. Equipment/terrain/modification notes persist.

DEKA FIT reference starts 20 ordered segments with targets separate from blank actuals and loads. It is reference practice, not official judging, certified equipment/load validation, or an official score. Only checked segments save; unfinished sessions remain partial.

Raw drafts survive reload, including incomplete numeric text. Storage failures keep edits available for retry. A single-writer browser lock prevents same-origin tabs from independently overwriting state. Unsupported or malformed data is not silently reset. Full backups include results, unfinished drafts, and hybrid settings. Old ambiguous unit-in-name records are not reinterpreted.

### Hybrid physique planner

Today -> Hybrid physique planner is separate and opt-in. Setup supports 3-6 weekdays, 30-90 minutes, independent FIVE_WEEK/STEADY periodization, EASY/RUCK/EMOM preference, and optional event countdown.

Three/four selected days use two full-body anchors; five/six use upper/lower anchors. Equipment/time omissions are visible. Recent logged work and daily readiness can reduce sets or replace overlapping hard work with easy work. Load progression uses the original baseline set count before trimming, so reduced work does not earn an artificial increase. Rucks replace conditioning every other week; missed sessions are not stacked. Work already logged today prevents automatic second-session prescription.

Readiness expires by local date. Overlap rules are conservative product heuristics, not measured recovery or medical predictions. The old global recovery display and legacy timer analytics are unchanged. Estimates include warm-up, set, rest, and transition allowances, not measured duration. Web explains deterministic recommendations; it does not add an AI service.

## 4. Preview available now

The prerelease contains `LiftHub-v2.10.0-rc.1-preview.html`, an optional ZIP, source/checksum manifest, and SHA-256 sums. The HTML is a standalone desktop Chrome/Edge preview, not a hosted iPhone PWA installation. See `WEB_TEST_RELEASE.md`.

The actual candidate UI is bundled into a wrapper using `lifthub.preview.v2_10_rc1` storage/lock identifiers, preview-only backup identity `lifthub-web-preview`, no service-worker registration, and a TEST PREVIEW banner. It must not overwrite `lifthub.v1`, replace the normal PWA, or export backups that the normal app accepts. Never change backup IDs to force import.

Use sample entries. Browser storage is not a substitute for backups, and preview results are not authoritative training history. Do not overwrite the already distributed RC1 assets; any updated preview needs a new candidate identity and fresh distributable tests.

## 5. Architecture and persistence

| Files | Role |
| --- | --- |
| `activities.js`, `activity-storage.js` | Typed activity policy, result migration/codec |
| `activity-editor.js`, `activity-session.js` | Raw drafts, full-state persistence/backup, writer lock |
| `activity-ui.js` | Manual editor/history and storage-error recovery |
| `hybrid.js`, `hybrid-templates.js`, `hybrid-training.js` | Versioned profile, calendar/readiness/overlap policy, gear-aware templates, progression adapter |
| `hybrid-ui.js`, `app.js` | Setup, previews/reasons, exclusive durable starts, UI integration |
| `index.html`, `sw.js` | Runtime loading and offline cache |
| `.github/workflows/test-preview.yml` | Isolated preview packaging, browser verification, prerelease publication |

Normal state stays under `lifthub.v1`. `settings.hybridProfile` is versioned separately. Candidate full backup version is 3 and accepts versions 1-3. Invalid/future profile data must fail before persistent replacement. Every runtime module must be included in the page and offline cache. Bump appropriate visible/cache versions when shipped runtime scripts change.

## 6. Recorded validation

Previously passed for the integrated candidate: 98 activity/editor/hybrid Node tests, 65 legacy logic checks, 32 progression checks, and Chromium activity/hybrid browser flows. Tests cover raw-draft reload, checked-only partial saves, quota failure/retry, backup restore, second-tab protection, offline reload, readiness, exclusive starts, unchanged global programs, and a logged ruck changing subsequent hybrid lifting guidance.

The exact standalone preview was tested through file:// loading, preview-only backups, production-key isolation, and activity/hybrid browser flows before publication. Successful workflow: [48570847570](https://github.com/dblkmagic9083-beep/lifthub/actions/runs/48570847570), source `550105ba95f4c937f7e679e44ae24dc0d272c9d1`.

These are prior results, not new checks executed by this handoff. Physical iPhone/Safari and installed-PWA behavior remain pending. Changes after resolving main conflicts require fresh tests; earlier green checks do not establish the reconciled build.

```sh
# Node 22; Chromium is needed for the two browser scripts. No new npm packages.
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js
node test/logic.test.js
node test/progression.test.js
node test/activity-browser.cjs
node test/hybrid-browser.cjs
```

## 7. Next work

1. Fetch current refs and inspect PR #11. Reconcile main and preserve newer exercise-order changes; resolve conflicts in UI/logic/cache/test files without dropping hybrid features or storage safeguards.
2. Rerun model/progression/browser checks and verify migrations, full backups, cache completeness, offline behavior, and production/preview isolation on the exact reconciled source.
3. Complete physical iPhone/Safari checks when available. No stable merge/deployment without separate approval. Coordinate Android release readiness in the private repository; no signing workaround here.
4. Next product development: actual follow-along conditioning in both apps, with equipment-aware EMOM movements, work/rest targets, typed results, and resumable session/segment timing. Then event-specific preparation and tapering.

Not implemented: automatic conditioning prescription, automatic ruck-load progression, activity stopwatch/GPS, event-specific blocks/taper, nutrition system, certified DEKA judging, form checker, or legacy-unit review. Event date is countdown only. Generated hybrid templates are not editable saved My routines; existing routines remain editable.

## 8. Where the conversation stopped

The owner requested a GitHub handoff. No device test or backup completion was newly confirmed. Do not treat a brief acknowledgment as proof of successful install, restore, backup, or authorization to reset data. Continue using actual evidence rather than assuming those steps happened.

Prior CLAUDE preserved verbatim at `docs/history/CLAUDE-before-2026-12-10-5a805af2.md`. Full phase-3 architecture remains at `docs/history/CLAUDE-phase3.md`; earlier history is retained. Read this handoff first when older status notes conflict.

## New-session prompt

Read HANDOFF.md and CLAUDE.md on feat/hybrid-activity-foundation in lifthub and WorkoutLog. Verify current refs/PRs. Preserve newer main changes, existing routines, and data. Web PR #11 reports a merge conflict; the isolated RC1 preview is published, but hybrid is not deployed. Android release signing remains unresolved; keep its private diagnostics private. Continue the next actions, mirror every new feature, and do not reset storage or claim unperformed device tests.
