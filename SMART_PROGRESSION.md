# Smart progression: first implementation

## Scope

This is the first progression upgrade, not the entire premium-feature roadmap.
It changes suggestions for the next session after the existing engine determines that a weight increase was earned.
It does not prescribe a first weight or change logging, stored history, backup data or database schema.

## Rules

- Default handheld increment: 5 lb in the exercise's existing logged-weight convention. Lower-body dumbbell/kettlebell exercises no longer inherit a 10 lb step.
- Lower-body compound lifts using barbell, trap bar, Smith or leg press: try 10 lb, then 5 lb. Other lifts use 5 lb.
- No automatic increase greater than 10% of the logged working weight. This is a conservative software policy, not an evidence-established injury threshold.
- Do not exceed the existing equipment maximum or invent a smaller intermediate load just because that maximum lies between default steps.
- If the next step is blocked, an automatic rep-range exercise can add one rep, up to two above the original upper target, with a ceiling of 30 unless the original target itself was already higher.
- A fixed-rep routine never gets this extension. For a fixed 5x5 at 10 lb, it stays five reps and explains that a smaller available step or exercise review is needed.
- Once the bounded rep bridge is exhausted, hold and explain. Completing extra reps does NOT silently override the load-increase ceiling.
- Before increasing load, require at least the current baseline number of logged working sets at the reference weight. This does not reconstruct the previous full prescription or determine why a set is absent.
- Existing high-effort eligibility, missed-rep reductions, long-break handling, initial suggestions, cycle behavior and deload-reference behavior remain in place.

## Important limits

These are DEFAULT increments. The app still lacks a user-entered inventory of actual dumbbell, kettlebell, cable and machine weights.
It does not know that a particular gym has 12.5 lb dumbbells or 8 kg kettlebell steps. Confirm available loads manually.
Per-exercise increments and inventory-aware rounding, including warm-ups and deloads, require a subsequent feature with settings and backup tests.
No readiness, plateau, pain-assessment or adaptive-deload feature is claimed here.

## Implementation

Android: pure LoadProgression.kt, called by TrainingEngine.prescribe for earned increases.
Web: progression.js explicitly adapts LH.prescribe, LH.planned, LH.generate and LH.fromExercises.
It loads after logic.js and before app.js; it is also included in the service-worker cache.
The adapter deliberately leaves selection and storage unchanged. Its planner-entry-point integration tests must continue to run.

## Verification

- 19 standalone JavaScript policy tests passed locally.
- Kotlin policy compiled locally; 4,000 generated cases matched JavaScript for weight and reps and satisfied policy invariants.
- New repository tests: Kotlin policy tests, Kotlin planner integration tests, JavaScript policy and real-planner integration tests, plus a browser-global/script-order check.
- One legacy Android promotion test fixture now logs all four baseline sets rather than one. Expected promoted load is unchanged.
- Full app/build and real browser/device checks are not implied by standalone policy testing. See CI/PR checks for actual run results.

## Release and later phone checks

This feature branch is not a release. Before release, bump release versions and verify both platforms' CI.
Verify a light isolation exercise does not jump 10 -> 15 lb, a lower-body dumbbell lift at 50 lb suggests 55 rather than 60,
a fixed 5x5 keeps five reps, equipment caps hold, and old routines/history/backups are unchanged.
Only use the existing signing key for an Android in-place update.
