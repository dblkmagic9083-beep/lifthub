# Hybrid activity foundation (phase 1, not a released UI)

## Implemented
activities.js mirrors Android ActivityMetrics.kt. Actual distanceMeters, durationSeconds, repetitions,
machineCalories and loadLb remain distinct. Targets never become completed work. Finish retains only
checked segments, marks incomplete sessions honestly, and keeps per-hand versus total loads explicit.
Pace requires actual distance/time. Minutes x reported effort is a workload proxy, not injury prediction.
No activity values enter the existing lifting set records, volume, PRs, XP or hard-set calculations.

activity-storage.js adds activityLog { version: 1, sessions: [...] } through an explicit, non-mutating
state migration. Existing state/backup files get an empty activity journal. Unknown versions and invalid
result metadata are rejected. Storage failures propagate instead of being reported as successful saves.
The new helpers are not yet connected to app.js load/save/import/export. There is no new logging screen.
Old unit-in-name history remains untouched and ambiguous; no automatic reclassification is attempted.

## DEKA
Adult individual FIT reference: run/walk 500m before each zone, 20 total segments.
Zone targets: 30 reps, 500m, 20 reps, 25 reps, 500m, 100m, 25 machine calories, 20 reps, 100m, 20 reps.
Zone 4 is the sit-up throw. Zone 8 is over a 4-foot structure, not a shoulder-over substitute.
Template ID: deka-fit-adult-20261118. Source checked December 9, 2026:
https://dekafit.zendesk.com/hc/en-us/articles/360044766533-DEKA-Official-Rulebook
No inferred starting weights, equipment-load certification, official scores, youth/team/ruck variants,
or MILE/STRONG/ATLAS support. Equipment and division standards require separate implementation.
Reference results remain REFERENCE_UNVERIFIED; substitutions/scaling are MODIFIED.

## Validation and release boundaries
37 local Node tests pass: conversions, checked-only completion, no fake reps, reference ordering,
partial/modified sessions, metadata validation, backup round trips, legacy state preservation and storage failure.
CI additionally executes the existing logic and progression suites. Browser/iPhone testing is pending.
No index.html or service-worker change in this phase: nothing new is deployed to the live PWA.

Next: equivalent entry/history screens and durable drafts, integration into app backup/storage, safe
activity-aware scheduling, separate physique-first routines, explicit periodization, race preparation.
Do not claim these follow-up features are implemented. Do not merge/deploy this as a finished user feature.
