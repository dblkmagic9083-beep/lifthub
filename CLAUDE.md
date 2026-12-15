# Lift Hub: web 2.11 is live

December 15, 2026. GitHub main is the source of truth. Read HANDOFF.md next.

- Website: https://dblkmagic9083-beep.github.io/lifthub/
- Settings label: Lift Hub web 2.11. Offline cache: `lifthub-2.11.2`. State key: `lifthub.v1`. Backup format 4 accepts 1-4.
- PR #16 released PR #13 (reliable saves, backup validation, safety hold) plus the Explosive Athlete template. There are 10 templates.
- Merging to main publishes the site through GitHub Pages. Get the owner's approval first.

## Rules
- Any change to a runtime file needs a new `VERSION` in `sw.js`, or installed apps keep the old files. Update the tests that assert it.
- `test/reconciliation.test.js` pins `logic.js` and `test/logic.test.js` to a commit. Re-pin when either changes, and never squash-merge that branch.
- Preserve routines, IDs, targets, history, pounds, checked-only work, excluded warm-ups and opt-in estimates.
- Never clear browser storage or reset data as a fix. No new dependencies, accounts or servers without approval.
- A safety hold is user-controlled, not medical clearance. Manual logging stays available.
- Every shared feature belongs in both apps. Keep private signing, device and health information out of this public repo.
- Do not claim physical-device results from Chromium checks. Do not rerun the historical source-generation scripts in `tools/`.
- The owner wants a handoff on GitHub at the end of every piece of workout app work.
