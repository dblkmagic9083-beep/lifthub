# Lift Hub: safety and reliability candidate

Snapshot: December 11, 2026. Read HANDOFF.md and docs/SAFETY_VERIFICATION.md.
Branch fix/reliable-saves-safety, draft PR #13. This is NOT deployed. Production main remains the previously released web 2.10.
Companion Android work is WorkoutLog PR #12 against its unreleased hybrid branch. Keep private diagnostics out of this public repository.

## Implemented here
- Strict pre-write validation of nested lifting records, settings, routines and references in full backups.
- Checked-only workout/timer saves use candidate state. Failed writes keep entries/results, show persistent retry/recovery, and do not announce success.
- Import failures distinguish refusal before replacement from screen errors after a successful restore.
- Versioned safety preferences: a pain report latches a shared hold across generated, saved-program, hybrid and timed starts. Explicit review clears it; a normal check-in, midnight or an older backup cannot silently dismiss it.
- Manual recording and completion of already performed work remain possible. New manual entries during a hold do not prefill a load/repetition prescription.
- New unrated effort stays null. Profile-based load estimates default off and require opt-in. Historical ratings are not rewritten.
- Lifting-fatigue display is labeled as a heuristic with missing inputs, not measured recovery.

## Data and version boundaries
Normal storage key lifthub.v1 is unchanged. settings.safety is version 1. Full backup 4 accepts 1-4.
The installed production 2.10 app cannot import these new format-4 backups; do not relabel files to force it.
Visible candidate: Lift Hub web 2.11 candidate. Cache: lifthub-2.11.0, not published.
Existing routines, history, global programming and core progression logic remain unchanged.

## Verification and workflow
Source de18e9249bb74b302eb44854abbf8be86b69ced3 passed run 48826657583:
138 model/validation tests, 66 legacy logic checks, 32 progression checks and five Chromium flows.
See docs/SAFETY_LAST_RUN.txt and docs/SAFETY_VERIFICATION.md. Tests use synthetic records.
Normal safety CI now tests committed source with contents:read; it does not generate code, push commits, merge or deploy.
One-shot tools/*safety* patch scripts are historical implementation aids. Do NOT rerun them against current source.
Physical phone testing, release promotion and deployment remain separate, not implied by browser/emulator results.

## Deferred
Per-movement restrictions, automatic safe exercise substitutes, program-specific volume targets,
old-timer measurement redesign, calibrated activity-purpose workload, curated demos, full UI redesign,
follow-along EMOM prescriptions, resumable timing, GPS and race-specific blocks/taper.
The shared hold is a product safeguard, not diagnosis, rehabilitation or medical clearance.

## Preserve
Every new product feature belongs in both apps. Pounds; checked-only work; excluded warm-ups; no invented initial loads.
Explicit migrations, valid old-backup imports and existing targets/history. No storage clearing or uninstall as a fix.
No unapproved dependencies, accounts or server. Work GitHub-first; update the handoffs and report tested vs live accurately.
