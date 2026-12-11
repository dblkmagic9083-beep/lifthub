# Safety/reliability candidate (not deployed)

Implements the first three audit priorities, not the later conditioning/UI redesign.
- Failed legacy saves stop success messages and retain entries; finish/timer writes use a candidate copy, with a persistent retry/recovery panel.
- Full backups validate nested lifting records, routines, numeric values and settings before persistence. Full format 4 accepts 1-4; versioned safety preferences are explicit. Old records are not reinterpreted.
- Pain check-ins latch a shared hold. Normal check-ins, midnight, changing modes or restoring an older backup do not silently clear it. Explicit review clears the hold. Manual records and existing workout saves remain available; this is not medical clearance.
- Unreported new effort remains null. Starting-load estimates require opt-in. The old recovery display is labeled an estimate; unknown input is not measured recovery.
- No new dependencies, personal records, accounts, server, Android signing changes, or destructive migration.

Verification: see the actual branch workflow result and test logs. Physical phones, release publication and deployment are not established by code generation.
Deferred: per-movement restrictions, old timer measurement redesign, activity-purpose/intensity classification, curated demonstrations, new race blocks and full UI redesign. Legacy guessed RPE values are not silently rewritten. Timer recovery exports preserve raw input but are not an automatic timer restore facility.
