'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const H = require('../hero-engine.js');
const DAY = 86400000, now = new Date(2026, 11, 9, 12).getTime();
const exercises = [
  { id: 1, name: 'Barbell Bench Press', muscle: 'Chest', secondary: 'Triceps', pattern: 'push_h' },
  { id: 2, name: 'Barbell Back Squat', muscle: 'Quads', secondary: 'Glutes', pattern: 'squat' },
  { id: 3, name: 'Burpee', muscle: 'Core', secondary: '', pattern: 'burpee' }
];
function record(options = {}) { return Object.assign({ workoutId: 1, start: now, exerciseId: 1, name: exercises[0].name,
  muscle: 'Chest', secondary: 'Triceps', w: 100, reps: 5 }, options); }
function workout(id = 1, start = now - DAY, exId = 1, sets = [{ w: 100, r: 5, done: true }]) {
  return { id, start, end: start + 3600000, items: [{ exId, sets }] };
}
function state(workouts = []) { return { settings: { goal: 'HYPERTROPHY', name: 'Lifter', lifter: { bw: 200 } }, workouts }; }
function hero(s) { return H.compute(s, exercises, now, 'military'); }
test('empty history starts at level one with no rewards', () => {
  const h = hero(state()); assert.equal(h.level, 1); assert.equal(h.rank, 'Recruit');
  assert.equal(h.heroClass, 'Titan'); assert.equal(h.xp, 0); assert.equal(h.hp, 100);
  assert.equal(h.achievements.filter(a => a.unlocked).length, 0);
});
test('matches Android level-50 threshold and boundaries', () => {
  assert.deepEqual(H.levelFrom(100), { level: 2, into: 0, need: 240 });
  assert.equal(H.levelFrom(169540).level, 50); assert.equal(H.levelFrom(169539).level, 49);
  for (let l = 1, xp = 0; l < 300; l++) {
    assert.equal(H.levelFrom(xp).level, l); assert.equal(H.levelFrom(xp).into, 0); xp += H.xpForLevel(l);
  }
});
test('malformed and negative XP cannot create an invalid character', () => {
  for (const x of [-1, NaN, Infinity, '100', null]) assert.equal(H.levelFrom(x).level, 1);
});
test('phone rank thresholds are used, including fantasy names', () => {
  assert.equal(H.rankFor(3, 'military'), 'Private'); assert.equal(H.rankFor(6, 'military'), 'Specialist');
  assert.equal(H.rankFor(50, 'military'), 'Sergeant Major'); assert.equal(H.rankFor(1, 'fantasy'), 'Squire');
});
test('all four goals select phone classes', () => {
  for (const [goal, name] of Object.entries({ STRENGTH: 'Juggernaut', HYPERTROPHY: 'Titan', GENERAL: 'Operator', CONDITIONING: 'Ranger' })) {
    const s = state(); s.settings.goal = goal; assert.equal(hero(s).heroClass, name);
  }
});
test('six evolution stages have the phone unlock levels', () => {
  assert.deepEqual(H.STAGE_LEVELS, [1, 5, 10, 20, 35, 50]); assert.equal(H.STAGES.length, 6);
  assert.equal(H.STAGE_GEAR.length, 6);
});
test('single completed 100x5 set earns 20 set XP and 50 session XP', () => {
  const h = hero(state([workout()])); assert.equal(h.xp, 70); assert.equal(h.breakdown.prs, 0);
  assert.equal(h.achievements.find(a => a.id === 'first').unlocked, true);
});
test('set XP uses floor not rounding and caps volume bonus at 40', () => {
  assert.equal(H.points([record({ w: 19, reps: 4 })], now).setXp, 11);
  assert.equal(H.points([record({ w: 500, reps: 20 })], now).setXp, 50);
});
test('600 set-XP cap applies per primary muscle and calendar week', () => {
  const rs = Array.from({ length: 100 }, () => record({ w: 500, reps: 20 }));
  assert.equal(H.points(rs, now).setXp, 600);
  rs.push(record({ exerciseId: 2, muscle: 'Quads', w: 500, reps: 20 }));
  assert.equal(H.points(rs, now).setXp, 650);
});
test('Monday boundary renews the set-XP bucket', () => {
  const monday = H.weekStart(now);
  const rs = Array.from({ length: 100 }, () => record({ start: monday - 1, w: 500, reps: 20 }));
  rs.push(record({ start: monday, workoutId: 2, w: 500, reps: 20 }));
  assert.equal(H.points(rs, now).setXp, 650);
});
test('first weight gives no PR bonus, repeated weight does not farm a PR', () => {
  const a = record({ start: now - 2 * DAY }), b = record({ workoutId: 2, start: now - DAY });
  assert.equal(H.points([a, b], now).prs, 0);
  b.w = 105; assert.equal(H.points([b, a, b], now).prs, 1);
});
test('phone scoring fixture: two workouts, one PR, one strong week = 390 XP', () => {
  const rs = [record({ start: now - 2 * DAY }), record({ workoutId: 2, start: now - DAY, w: 105 })];
  const p = H.points(rs, now); assert.equal(p.xp, 390); assert.equal(p.streak, 1); assert.equal(p.prsThisWeek, 1);
});
test('unfinished active workout never earns points', () => {
  const s = state(); s.active = workout(); assert.equal(hero(s).xp, 0);
  s.workouts = [Object.assign(workout(), { end: null })]; assert.equal(hero(s).xp, 0);
});
test('unchecked, warm-up, invalid and future sets never count', () => {
  const w = workout(1, now - DAY, 1, [
    { w: 100, r: 5, done: false }, { w: 100, r: 5, done: true, warm: true },
    { w: 100, r: 0, done: true }, { w: -50, r: 5, done: true }, { w: Infinity, r: 5, done: true }
  ]);
  assert.equal(hero(state([w, workout(2, now + DAY)])).xp, 0);
});
test('defensive filtering also protects the header XP API', () => {
  const rs = [record({ warm: true }), record({ done: false }), record({ start: now + 1 }), record({ reps: 0 })];
  assert.equal(H.points(rs, now).xp, 0);
});
test('bodyweight sets earn points without fabricated load', () => {
  const h = hero(state([workout(1, now - DAY, 3, [{ w: null, r: 15, done: true }])]));
  assert.equal(h.xp, 60); assert.equal(h.breakdown.prs, 0); assert.equal(h.parts.find(p => p.name === 'Core').sets, 1);
});
test('empty, unknown-exercise and duplicate sessions do not create rewards', () => {
  const w = workout(); const h = hero(state([w, w, workout(2, now - DAY, 999), workout(3, now - DAY, 1, [])]));
  assert.equal(h.workoutCount, 1); assert.equal(h.xp, 70);
});
test('normalization and calculation never mutate training state', () => {
  const s = state([workout()]), before = JSON.stringify(s); hero(s); assert.equal(JSON.stringify(s), before);
});
test('rest of current week remains available when counting the weekly streak', () => {
  const monday = H.weekStart(now), rs = [];
  for (let i = 1; i <= 4; i++) {
    const week = new Date(monday); week.setDate(week.getDate() - 7 * i);
    rs.push(record({ workoutId: i * 2, start: week.getTime() + DAY }));
    rs.push(record({ workoutId: i * 2 + 1, start: week.getTime() + 3 * DAY }));
  }
  assert.equal(H.points(rs, now).streak, 4);
  assert.equal(H.points(rs, now + 8 * DAY).streak, 0);
});
test('Monday calculation is local-calendar based across DST', () => {
  for (const x of [new Date(2026, 2, 8, 23), new Date(2026, 10, 1, 23)]) {
    const m = new Date(H.weekStart(x.getTime())); assert.equal(m.getDay(), 1); assert.equal(m.getHours(), 0);
  }
});
test('weekly quests count completed sessions and distinct leg workouts', () => {
  const h = hero(state([workout(1, now - 2 * DAY, 2), workout(2, now - DAY, 2), workout(3, now, 1)]));
  assert.equal(h.quests[0].done, true); assert.equal(h.quests[1].progress, 2);
});
test('old sessions do not complete current-week quests', () => {
  const h = hero(state([workout(1, now - 14 * DAY, 2)])); assert.equal(h.quests[0].progress, 0);
  assert.equal(h.quests[1].progress, 0);
});
test('body part levels follow 1 + floor(sqrt(completed sets))', () => {
  const w = workout(1, now - DAY, 2, Array.from({ length: 9 }, () => ({ w: 100, r: 5, done: true })));
  const p = hero(state([w])).parts.find(p => p.name === 'Legs'); assert.equal(p.level, 4); assert.equal(p.sets, 9);
});
test('profile body weight is not fabricated weigh-in history', () => {
  const h = hero(state()); assert.equal(h.achievements.find(a => a.id === 'weigh-in').available, false);
  assert.equal(h.quests.length, 3); assert.equal(h.attributes.find(a => a.key === 'VIT').value, 50);
});
test('recent benchmark achievements use estimated 1RM and known body weight', () => {
  const s = state([workout(1, now - DAY, 1, [{ w: 180, r: 5, done: true }])]);
  assert.equal(hero(s).achievements.find(a => a.id === 'bench').unlocked, true);
  s.settings.lifter.bw = null; assert.equal(hero(s).achievements.find(a => a.id === 'bench').unlocked, false);
});
test('deleting and restoring history deterministically restores Hero', () => {
  const s = state([workout()]), saved = JSON.stringify(s), before = hero(s);
  s.workouts = []; assert.equal(hero(s).xp, 0);
  assert.deepEqual(hero(JSON.parse(saved)), before);
});
test('attributes stay in the 1-99 game range', () => {
  const h = hero(state(Array.from({ length: 200 }, (_, i) => workout(i + 1, now - 3600000 * i, 3))));
  assert.ok(h.attributes.every(a => a.value >= 1 && a.value <= 99)); assert.ok(h.hp >= 0 && h.hp <= 100);
});
test('engine hooks only public XP display methods, not prescriptions', () => {
  const f = () => 'training', api = { prescribe: f }; H.install(api);
  assert.equal(api.prescribe, f); assert.equal(api.xpTotal([]), 0); assert.equal(api.rankFor(3), 'Private');
});
test('browser script order, Hero DOM, and offline files are wired', () => {
  const dir = path.join(__dirname, '..'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
  assert.ok(html.indexOf('logic.js') < html.indexOf('hero-engine.js'));
  assert.ok(html.indexOf('hero-engine.js') < html.indexOf('app.js'));
  assert.ok(html.indexOf('app.js') < html.indexOf('hero-ui.js'));
  for (const file of ['hero-engine.js', 'hero-ui.js', 'hero.css']) assert.ok(sw.includes("'" + file + "'"));
  assert.match(html, /id="hero-tab" data-hero="open"/); assert.match(html, /id="hero-view" hidden/);
});
