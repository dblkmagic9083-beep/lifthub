# Lift Hub: reviewed safety candidate

December 14, 2026. Read HANDOFF.md and docs/REVIEW_FIX_20261214.txt.
Branch fix/reliable-saves-safety / draft PR #13. NOT deployed.
Reviewed main 811b646a9f89c08ad6fa63c930077b20580f6b87 is reconciled into this branch; keep its nine program templates and exercise-order fixes.
Runtime/test source 4dc32b4331aa95cc14edb97aed962aa06293dda9 passed run 49378304149:
138 model checks + 66 legacy checks + 32 progression checks and six Chromium suites.
Documentation/CI cleanup does not change that tested source. Physical iPhone/Safari is still unverified.

This review repairs independent retry retention, atomic routine edits/discards, identity-bound retries and held-manual set copying/warm-up behavior. The previous safety/backups pass remains intact.
State key lifthub.v1; backup format 4 accepts 1-4; candidate UI 2.11; cache lifthub-2.11.1.
No production deployment, Android update, personal records, storage reset or new dependency was involved.
Normal CI tests committed source with contents:read. Do not rerun historical code-generation scripts.

Preserve routines, IDs, targets/history, pounds, checked-only work, excluded warm-ups and optional estimates.
A safety hold is a user-controlled safeguard, not medical clearance; factual manual logging remains available.
Old timer units/analytics and the retained Glute template's carry note remain a known issue, not completed typed-activity integration. See HANDOFF for the other deferred audit items.
Every shared behavior belongs in both apps. Keep private signing/device information out of this public repo.
Do not merge/publish without release approval or claim device tests from Chromium checks. Never clear storage to force an update.
