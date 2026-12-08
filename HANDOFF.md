# Lift Hub web handoff

Updated: 2026-12-08. Read this file and CLAUDE.md before continuing from any computer or AI session.

## Current phase
Web-only stabilization has reached release-candidate review. Owner requested focusing on the web app on December 8, 2026. Android work is paused for this milestone; Android signing/emulator problems do not block web verification. Long-term feature parity remains a roadmap goal.

## Source of truth
- Repository: dblkmagic9083-beep/lifthub.
- Last confirmed main/live baseline: web 2.8, 2c797a4c1b9eb09dd0e485170f7acbdfd905e33c. Recheck the remote before making current deployment claims.
- Repair branch: fix/audit-integrity-2026-12-07, PR #10. Latest inspection: open, draft, unmerged. Do not merge the older standalone Hero branch over the newer main implementation.
- Candidate: 2.8.1-rc1. Verified application checkpoint: 03c3175a711544263465f6dba4f4925c3725bd78. A candidate label is not a deployed release or a device-test claim.
- Use the remote branch and commit, not an old PC folder or remembered chat answer. Do not infer passing current code from an older report.

## GitHub-first workflow (owner decision, 2026-12-08)
All development updates and handoffs must be committed and pushed to GitHub so the project can continue from another computer or connected AI session.

1. At session start, read HANDOFF.md and CLAUDE.md from the current remote branch; inspect the active PR and latest commit before editing. Fetch or pull local clones without overwriting uncommitted work.
2. Before calling a development task handed off, push the actual source changes, relevant tests, and documentation to the named working branch. Scripts that have not been applied are pending work, not completed app changes. Incomplete work belongs on a clearly labeled draft branch/PR, never silently on main.
3. Keep HANDOFF.md current with phase, live versus candidate versions, branch/PR, tested application commit, verification evidence, unresolved issues, important decisions, and the next concrete action. Keep CLAUDE.md current with durable project rules, architecture, setup, and test commands. Record change summaries and review evidence in the PR or repository documentation.
4. In the session's final status, identify the repository, branch/PR and pushed commit. State separately what was changed, what was tested, and what is deployed. If a push fails or access is unavailable, explicitly say the work is NOT synced; do not claim it is saved to GitHub.
5. Chat transcripts and unsaved local edits do not automatically reach GitHub. Summarize relevant decisions and unresolved questions in the committed handoff; do not rely on one chat's memory or one PC. Record reproducible setup requirements without committing machine-specific paths or secrets.
6. Pushing a feature branch is not permission to merge or deploy. Keep release gates intact. Before another session continues, confirm that it has access to this repository and is using the correct branch.
7. This is a public source repository. Never commit passwords, tokens, signing keys, real workout/health records, body photos, personal backup files, or unsanitized private logs. Use synthetic fixtures in tests. Source-code continuity and private workout-data backup are different things: browser data is not synced between devices by GitHub. Keep user-selected workout backups in private storage outside the repository.

## Completed repair scope
The verified application checkpoint includes profile-edit preservation of selected routines and targets, fixed bodyweight rep targets, timer-state persistence without unconditional page-render writes, and award/storage-failure recovery checks. Existing repairs cover strict backup validation, safe routine names, guarded routine progression, final volume/time limits, persistent awards and interval-workout recovery. See AUDIT_REPAIRS.md for scope details.

## Verification checkpoint
GitHub Actions run 48078123333 successfully verified application source 03c3175a711544263465f6dba4f4925c3725bd78 on December 8, 2026. Evidence: PR #10 comment 7519601627.
- Existing logic and progression suites: passed.
- Training/data behavior audit: 17 cases passed in each of UTC and America/New_York.
- Additional integrity tests: 15 cases passed in each of those timezones.
- Actual-browser flows: 21 cases passed.
- Runtime JavaScript syntax: passed.
Physical iPhone/Safari installation, offline/update behavior and owner-data restore were not verified by these checks. Documentation-only commits after this checkpoint do not imply a new test run.

Run `node test/run-web-checks.js` from the repository root. Node 22, Python 3, and Chrome/Chromium are needed; no runtime dependencies are added. Missing evidence or browser availability is a failure, not a skipped success. Reports are written to `.web-checks/`.

The temporary completion workflow applies pending scripts to an exact starting commit, checks all tests, and commits only passing changes to the repair branch. A concurrent branch change stops the push. The regular Web checks workflow is read-only. Neither workflow deploys or changes Android.

## Next actions and release gates
1. Review PR #10 at its current head against the verified application checkpoint. Any additional application changes need fresh checks.
2. Prepare final web version/cache and merge deliberately after review; main deploys to GitHub Pages. Confirm deployment success before calling the update live.
3. Separately check real iPhone/Safari installation, offline use, update-with-active-session behavior and backup restore with disposable data.
4. Commit the release status and remaining issues back into HANDOFF.md and CLAUDE.md so the next session starts from the correct state.

## Non-negotiable
No uninstall/clear-storage fix. Never use the owner's real data in tests. Backups/history/routines take priority over new features. Existing valid version-1 backups remain supported. Only completed working sets qualify for progression and rewards; warm-ups do not count. No guessed first weights without a complete lifter profile. Keep local-only data and no required accounts/services.

## Deferred
Readiness, plateau detection, adaptive deloads, equipment-specific inventory and OCR event planning are not part of this repair milestone.
