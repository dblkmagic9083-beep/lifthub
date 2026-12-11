# Verified safety/reliability candidate

Date: December 11, 2026.
Application/test commit: de18e9249bb74b302eb44854abbf8be86b69ced3.
Run: https://github.com/dblkmagic9083-beep/lifthub/actions/runs/48826657583.
Result: generation, syntax, 138 Node model/validation tests, 66 existing logic checks, 32 progression checks, five Chromium suites, and commit of tested source all succeeded. Evidence is retained in docs/SAFETY_LAST_RUN.txt and Actions artifacts.

## Tests reflect changed behavior, not weakened protection
Earlier activity-editor and hybrid tests used abbreviated sentinel records with missing required identifiers. They now use real legacy-format fixtures while retaining preservation assertions. The hybrid flow now verifies Normal does not clear PAIN, then explicitly clears the hold. Restore rejection is checked in the persistent alert rather than only a disappearing toast. No preservation assertion or zero-browser-exception check was removed.

The run before the successful retry had a Chromium-startup timeout. It was not counted as a browser pass. The successful final run covers all required browser flows on actual app controls and synthetic records.

## Limits
No production deployment, owner-data migration, physical Safari/iPhone check, medical validation, Android signing validation, or new APK publication. The old timer still has its historical measurement-format limitations; only its failed-save behavior changed here. Raw recovery exports retain unsaved timer/routine inputs but are not normal importable backups or an implemented timer-resume feature.

The shared pain hold pauses new recommendations across modes; manual logging remains possible. It is not an exercise-specific rehabilitation engine. Profile estimates require opt-in, but their underlying ratios have not been clinically validated by this work. The global recovery formula remains a labeled heuristic, not a measurement.

Post-verification cleanup switches CI to read-only tests of committed source and updates handoffs. It does not change the tested runtime files.
