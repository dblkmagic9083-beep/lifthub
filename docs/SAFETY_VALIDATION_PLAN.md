# Safety candidate acceptance criteria

This branch addresses the first three safety-audit priorities. It is not a production deployment or a medical certification.

## Required before source approval
- Failed workout and timer saves retain input, do not issue a success message, and can be retried without duplicate history.
- Invalid nested backups are refused before stored records are replaced. Valid legacy histories, routine targets and unfinished work survive.
- Pain reports produce a latched cross-mode hold. A normal readiness report or a date change cannot clear it; explicit review is required. Manual recording remains possible.
- Unreported new effort remains null. Starting-load estimates require opt-in and are labeled as estimates. Historical ratings and old records are not reinterpreted.
- Existing model, progression, activity, hybrid, migration and worker-update browser checks all pass on the exact generated source.

## Test maintenance notes
Earlier unit tests used abbreviated objects that were not actual app backup records. Those fixtures now use valid legacy shapes while retaining their preservation assertions.
The hybrid browser flow now explicitly checks that Normal does not clear a hold, then uses the actual review control. Import-rejection feedback is checked in the new persistent alert, not only transient toasts.
Run 48825484650 passed all 135 model tests, 66 existing logic checks and 32 progression checks, but Chromium failed to start within its harness timeout. This is a failed overall run, not a browser pass. A fresh run is required.

Physical S25/iPhone tests, production deployment, Android signing compatibility, per-movement restriction handling, old-timer measurement redesign and the broader interface polish remain separate. Never clear storage, uninstall, or use private owner records to make a test pass.
