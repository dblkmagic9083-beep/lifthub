# Audit repairs (candidate; not deployed)

Application baseline: web 2.8, commit 2c797a4c1b9eb09dd0e485170f7acbdfd905e33c.

- Strict versioned backup validation before writes; a local pre-restore safety copy; rollback on commit/render errors.
- Saved routines use the same guarded progression as generated workouts.
- Targets survive plan swaps; cycle changes are applied once; fixed routines remain explicit overrides.
- Final auto plans enforce projected weekly/session fractional set credit and recalculate duration after cycle changes. Time budgets trim work, not the displayed estimate.
- Save-as-new and rename collisions choose a unique name. Only explicit template resets replace named routines.
- Completed working sets are required for session rewards; old warm-up-only history is not rewarded.
- Qualifying-week XP is banked; the current streak remains separate. Award titles are persisted in earnedAchievements and included in backups.
- Timer setup, clock, pause state, round counts and results survive reload. Updates never force reload during a timer or routine edit.

No runtime dependency or storage wipe. Existing valid version-1 backups normalize optional older fields. Physical iPhone/Safari verification remains separate.
