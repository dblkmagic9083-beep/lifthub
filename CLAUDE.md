# Lift Hub web development notes

Read HANDOFF.md and AUDIT_REPAIRS.md first. GitHub is the source of truth.

## Status (2026-12-08)
Current owner priority: web-only stabilization. Main is web 2.8 at the start of this work. PR #10 on fix/audit-integrity-2026-12-07 holds the repair candidate, targeting 2.8.1-rc1. Do not call it deployed until merged and GitHub Pages succeeds. Current verification must be tied to the resulting application commit; older green runs do not cover pending patch scripts.
Android is paused for this milestone. Its signing and emulator issues are not web release dependencies. Long-term companion feature parity remains a goal.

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
The normal test workflow must stay read-only. The temporary repair-completion workflow may only commit verified changes to its explicitly named repair branch, never main or another repository.

## Rules
Weights in lb. No first-weight guessing without a complete profile. Completed working sets only for progression and rewards; warm-ups do not count. Preserve routine targets, history and existing backup compatibility. Never clear browser storage to fix an update. Bump the cache for shipped script changes. Fixed programs explicitly override automatic set limits. Game scores are not health measurements; the 10% increase ceiling is a software policy, not a medical guarantee.
Keep HANDOFF.md and this status current. Do not add dependencies or unrelated features during stabilization. Readiness, plateau detection, adaptive deloads and exact equipment inventory are not implemented by these repairs.
