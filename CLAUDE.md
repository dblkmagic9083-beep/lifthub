# Lift Hub web development notes

Read HANDOFF.md and AUDIT_REPAIRS.md first. GitHub is the source of truth.

## Status (2026-12-08)
Current owner priority: web-only stabilization and release-candidate review. Last confirmed main/live baseline is web 2.8. PR #10 on fix/audit-integrity-2026-12-07 holds 2.8.1-rc1, not merged or deployed at the latest inspection. Application checkpoint 03c3175a711544263465f6dba4f4925c3725bd78 passed the complete web gate in Actions run 48078123333: existing regressions, 17 audit and 15 integrity cases in each of two timezones, 21 browser cases, and syntax checks. Pending repair follow-ups were applied into that actual application commit. See HANDOFF.md for evidence and next actions; recheck the remote before making current claims.
Android is paused for this milestone. Its signing and emulator issues are not web release dependencies. Long-term companion feature parity remains a goal. Physical iPhone/Safari verification is still separate.

## GitHub-first continuity
Owner requires all development updates and handoffs to be pushed to GitHub, not left only on a PC or in a chat. Follow the session-start and session-close workflow in HANDOFF.md.
- Start from the current remote branch and read both handoff files. Never overwrite another session's changes or uncommitted local work.
- Commit and push actual code, relevant tests, and updated documentation to the working branch. Label incomplete work as draft. Unapplied patch scripts are not completed features.
- HANDOFF.md holds current phase, decisions, branch/PR, live versus candidate state, exact test evidence, blockers and next actions. This file holds durable rules, architecture and setup/test commands.
- Report the pushed commit and distinguish tested, merged and deployed. If pushing fails or access is unavailable, state that the work is not synced. Chat conversations are not automatically uploaded.
- Public source repository: no credentials, signing keys, real workout/health data, photos, personal backups or unsanitized private logs. User workout backups stay in private storage outside GitHub. GitHub does not synchronize browser workout data between devices.

## Built features
161 exercises and form guidance; eight editable program templates; generated plans and routines; smart progression; five-week blocks with fixed-program overrides; weekly muscle-set accounting; history, charts, body-weight and measurement logs; supersets and timers; Hero XP/ranks, six military/fantasy avatar stages, 46 achievements and workout reports.

## Structure
Plain HTML/JavaScript, localStorage, service worker. No new runtime packages, services or accounts.
- logic.js: training and Hero calculations.
- progression.js: guarded load-increase adapter.
- integrity.js: backup validation and final-plan/target policies. Load after progression.js and before app.js.
- app.js: UI, logger, storage, routine editing, rewards and timer state.
- avatar.js: military/fantasy SVG character.
- index.html and sw.js: runtime wiring and offline cache.

## Checks
`node test/run-web-checks.js` runs the complete web gate with Node 22, Python 3 and Chrome/Chromium. It includes syntax, existing regressions, audit/integrity tests in two timezones and actual-browser flows. No browser or no evidence means verification did not pass. Physical Safari/iPhone checks remain separate.
The normal test workflow must stay read-only. The temporary repair-completion workflow may only commit verified changes to its explicitly named repair branch, never main or another repository. Documentation-only commits do not imply that tests were rerun. Do not call a candidate deployed until it is merged and GitHub Pages succeeds.

## Rules
Weights in lb. No first-weight guessing without a complete profile. Completed working sets only for progression and rewards; warm-ups do not count. Preserve routine targets, history and existing backup compatibility. Never clear browser storage to fix an update. Bump the cache for shipped script changes. Fixed programs explicitly override automatic set limits. Game scores are not health measurements; the 10% increase ceiling is a software policy, not a medical guarantee.
Keep HANDOFF.md and this status current. Do not add dependencies or unrelated features during stabilization. Readiness, plateau detection, adaptive deloads and exact equipment inventory are not implemented by these repairs.
