# Hybrid activities: phases 1 and 2

The typed foundation is now connected to manual logging screens, raw persistent drafts, history and full backups.
Today -> Activities / DEKA / Ruck. If unfinished, the same button says Resume activity.
Start a single activity or DEKA; enter actual measurements, check finished segments, review and save.
Custom sessions can add segments. DEKA reference order is fixed. Unchecked entries are not completed work.

Weights are pounds; distance input can be meters/yards/miles and is stored as meters. Time input is seconds.
Elapsed session time is optional and includes rest; no automatic timer or GPS is implied.
Carry load can be per-hand or total. Row/ski pace uses seconds per 500m; running/rucking pace uses seconds per mile.
Classification is TRAINING, REFERENCE_UNVERIFIED or MODIFIED, never an official race result.
The adult DEKA reference remains the phase-1 November 18, 2026 workload. Check current event/division standards.

Draft schema version 1 stores raw text independently of validated results. Full web backups version 2 include
both raw draft and result history; prior version 1 backups remain accepted. Unsupported/corrupt versions stop
before storage is overwritten. A quota failure leaves edits in memory with an explicit warning, retry button,
and a full recovery export. Web Locks prevent concurrent same-origin writers; stale external writes are rejected.
The physical iPhone Safari/offline and Android upgrade checks remain pending until actually performed.

No changes to existing program prescriptions, lifting hard-set counts, XP, strength records or progression.
Activity workload is not yet consumed by the coach or recovery estimator. New physique routines, coordinated
scheduling, race blocks, explicit periodization and legacy-unit cleanup are later work, not hidden behind this UI.

CI includes the old lifting suites, 37 activity-model tests, editor/storage tests and a Chromium end-to-end script.
Read the latest CI results rather than assuming compilation or test code means executed verification.
Both repositories remain draft PRs until release review. No production data is accessed by these tests.
