# Lift Hub web: development notes

## Status (2026-12-07)

Main: **web 2.8** (Settings shows "Lift Hub web 2.8", service-worker cache `lifthub-2.8.0`).
- 2.2.1: plain routines follow the 5-week block; fixed programs (templates) run as written.
- 2.3: Hero tab (port of Android CharacterEngine: XP with PR/workout/streak bonuses, weekly streak, quests, achievements,
  attributes, body parts, Military/Fantasy ranks, body weight log). 2.4: XP report sheet after saving a workout, weekly
  "6 muscles to 10+ hard sets" quest (matches Android v0.17.0).
- 2.5: smart progression (`progression.js`, see SMART_PROGRESSION.md); Android companion is in WorkoutLog v0.17.0.
- 2.6: evolving hero avatar (`avatar.js`, SVG port of Android `HeroAvatar` in HeroScreen.kt): 6 stages of gear, body grows per body-part level, shirt = class color. Shown on the Hero card, in the header, and in the XP report on a new stage.
- 2.7: 46 tiered achievements (`achievementsFor` in logic.js), same list and rules as Android v0.18.0; "IT'S OVER 9,000!!!" unlocks above 9,000 lb in one workout. Hero card shows unlocked + next 6, "Show all".
- 2.8: fantasy outfit set when rank names = Fantasy (`hero.fantasy`; avatar.js: linen tunic, leather + coif, chainmail + steel helm, cape + sword, gold), same as Android v0.19.0. App reloads once when a new service worker takes over, so updates show without a second refresh.
The main project handoff is HANDOFF.md in the WorkoutLog repo. New features go to Android first, then here.
Browser/device verification on an iPhone is still pending.

## Structure

Plain HTML/JavaScript with local browser storage and a service worker. No new packages, services or accounts.
index.html loads logic.js, then progression.js, then app.js. progression.js explicitly adapts all public planner entry points.
Keep the corresponding Android policy and the web policy in agreement.

## Commands

- node test/logic.test.js
- node test/progression.test.js
- node --check progression.js

The --pure flag on progression.test.js runs policy tests only; it is not a substitute for the full command.

## Rules

Weights in pounds. No first-weight guessing without a lifter profile. Only checked working sets count; warm-ups stay excluded.
Preserve stored history, routine targets and backup compatibility. Never clear browser storage to fix an update.
Bump service-worker cache when changing shipped scripts and include every new runtime file.
Default 5/10 lb steps are not a verified gym inventory. The 10% automatic-increase cap is a software policy, not a medical guarantee.
User-configurable inventory/steps, readiness, plateaus and adaptive deloads are not implemented by this change.

## Audit repair candidate
See AUDIT_REPAIRS.md and the fix/audit-integrity-2026-12-07 PR for current test results. Not deployed until merged.
