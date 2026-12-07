# Lift Hub web: development notes

## Status (2026-12-07)

Main baseline is web 2.2. The feat/smart-progression branch adds the first conservative progression upgrade.
This branch is not deployed or a new released version. Settings still displays baseline 2.2;
the service-worker cache has a distinct smart-progression suffix to avoid stale scripts when deployed for testing.
Before release, update the displayed version consistently.

Read SMART_PROGRESSION.md for scope, policy and limitations. The Android companion implements the same rules.
Locally verified: 19 JavaScript policy tests; 4,000 matching Kotlin/JavaScript decisions. Full real-planner tests run separately in CI.
Consult actual PR checks for pass/fail. Browser/device verification remains pending.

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
