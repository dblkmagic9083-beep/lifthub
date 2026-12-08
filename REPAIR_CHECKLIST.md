# Audit repair review checklist

Companion change: WorkoutLog PR #8. This branch is not deployed; main is unchanged.

## Implemented

- Strict app/format/state validation before restore writes, with a durable pre-restore browser copy and rollback on storage/render failure.
- Saved routines use guarded load progression. Plan swaps retain targets and apply cycle changes once.
- Final automatic plans enforce projected weekly and session set credit, including helper muscles, and recalculate duration. Fixed programs explicitly override automatic volume limits.
- New routine names cannot silently replace existing routines; explicit template reset is separate.
- No session XP or workout rewards for warm-up-only sessions.
- Qualifying-week XP remains earned when the current streak ends. Earned achievement titles are stored with the user state and included in backups.
- Timed workout setup, start, pause, rounds and results persist across reload; active timers/routine edits block forced update reloads.

## Evidence

At source 6391acbe5b1a6dda200d702938e965f38e5ae07b: original regression suites, all 17 behavior audit checks, all 17 real-browser audit flows, and 14 added integrity tests passed. Exact results are in PR #10 comments.

Later follow-up checks add fixed-bodyweight targets, profile-edit target preservation, paused-round reloads, permanent-badge backup/reload, and storage-failure rollback. Only claim these additional checks passed when the current repair workflow report confirms it.

## Release gate

Review all current checks before merging. Update cache/version together. No data clearing or uninstalling. Physical iPhone/Safari verification is separate from Chrome automation. Readiness, plateaus, custom equipment increments and health-device integrations are outside this bug-fix scope.
