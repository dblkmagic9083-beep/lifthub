# Lift Hub web handoff

## Source of truth / release boundary
GitHub main is the source of truth. Branch feat/hybrid-activity-foundation, draft PR #11.
Candidate web 2.10, cache lifthub-2.10.0. Main/Pages remain 2.8 until merge/deployment.
Companion Android WorkoutLog PR #9, candidate v0.21.0. All features go into both apps.
Prior handoffs are preserved in docs/history/CLAUDE-web2.8.md and CLAUDE-phase2.md.

## Implemented through phase 3
Manual typed activities, DEKA 20-segment workload reference, checked-only results, persistent raw drafts,
history, full backups, visible storage-failure recovery, exclusive single-writer browser lock and offline cache.
Today -> Hybrid physique planner is now a separate opt-in route. It never edits existing routine targets,
global goal, split/day counter, or the global training block. It uses actual logs without inventing completed work.

Setup: 3-6 weekdays, 30-90 minutes, FIVE_WEEK/STEADY, EASY/RUCK/EMOM, optional event countdown.
3-4 days use two full-body anchors; 5-6 use four upper/lower anchors. Conflict handling can replace hard sessions
with easy work. Rucks replace conditioning every other week, never add another session. No starting loads guessed.
Daily check-in is UNKNOWN/NORMAL/LOW/PAIN and expires by local date. Future sessions are previews.
Recent overlapping demanding work can replace today's session or trim sets/suppress load increases.
Any actual work today prevents automatic second-session prescription; missed sessions are never stacked.
Rules are conservative product heuristics, not measured recovery percentages or injury predictions.

hybrid.js = versioned settings validation, calendar/layout, activity/lifting workload facts and recommendations.
hybrid-templates.js = stable gear-filtered lifting choices; hybrid-training.js uses existing progression with
original baseline set counts BEFORE trimming. Reduced sessions cannot earn a load increase for doing fewer sets.
hybrid-ui.js = setup/check-in/week/reasons/start controls; app.js wires exclusive durable starts into existing logger.
Warm-up/rest/transition time allowances are explicit. Missing gear/time-budget omissions are visible.

Settings hybridProfile version 1 is optional in lifthub.v1. Full backup version 3 accepts versions 1-3.
Malformed/future hybrid settings fail before persistent replacement; no silent defaults/data reset.
Runtime modules are included in index and service-worker cache. No npm/application dependency added.

## Verification
node --test test/activities.test.js test/activity-editor.test.js test/hybrid.test.js
node test/logic.test.js && node test/progression.test.js
node test/activity-browser.cjs && node test/hybrid-browser.cjs
Integration run passed 98 activity/editor/hybrid Node tests, 65 legacy logic checks, 32 progression checks,
and actual Chromium flows: draft reload/partial save, quota failure/retry, full backup/restore, second-tab lock,
offline activity and hybrid reload, readiness changes, exclusive hybrid start, unchanged existing programs,
and a real logged ruck changing the next day's lower-body prescription. No uncaught browser errors in those flows.
Read current CI results before claiming a later commit passed. Physical Safari/iPhone verification remains pending.

## Limitations
No race-specific blocks/taper, GPS, automatic activity stopwatch, automatic EMOM exercise/load prescription,
calorie/nutrition prescription, certified DEKA judging, diagnostic recovery model or legacy-unit review UI.
Event date is countdown only. Ruck/EMOM days use guidance and existing manual activity entry.
The old global recovery percentage and legacy timed-workout analytics are unchanged.
Generated hybrid templates are separate, not editable saved My routines. Existing routines stay editable.
Android has the on-device coach integration; web has explainable deterministic policy, not a new AI service.

## Preserve
Pounds; checked work only; exclude warm-ups; never invent first weights; preserve targets, history and backups.
No storage clearing/uninstall/destructive migration as a fix. No server/accounts. Ask before new dependencies.
GitHub-first while owner is at work. Do not block code/automated tests on local USB/device access.
Update handoff and versions/cache when shipped scripts change. Do not describe a draft branch as live.
