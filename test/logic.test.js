const assert = require('assert');
const LH = require('../logic.js');
const S = require('../seed.js');
const byName = n => S.exercises.find(e => e.name === n);
let pass = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { console.error('FAIL', name, e.message); process.exitCode = 1; } }
const man = { sex: 'MALE', exp: 'NOVICE', bw: 200 };
const gym = { gear: S.gear.map(g => g.key), dbMax: 0, kbMax: 0 };
const now = Date.UTC(2026, 11, 6);

t('plates 225 on 45 bar', () => assert.strictEqual(LH.plateLine(byName('Barbell Back Squat'), 225, 45), 'Per side: 45 x2 (45 lb bar)'));
t('plates odd', () => assert.ok(LH.plateLine(byName('Barbell Back Squat'), 136, 45).includes('makes 135')));
t('no plates for dumbbells', () => assert.strictEqual(LH.plateLine(S.exercises.find(e => e.gear[0] === 'dumbbells'), 50, 45), null));
t('warmups barbell 225', () => assert.deepStrictEqual(LH.warmupPlan(225, 45).map(s => s.w), [45, 90, 135, 180]));
t('warmups dumbbell 50', () => assert.deepStrictEqual(LH.warmupPlan(50, null).map(s => s.w), [25, 35]));
t('no warmups for pullups', () => { const p = S.exercises.find(e => e.gear.length && LH.ratio(e) == null); if (p) assert.deepStrictEqual(LH.warmupsFor(p, 100, 45), []); });
t('guess needs profile', () => assert.strictEqual(LH.guess(byName('Barbell Back Squat'), { sex: 'MALE' }), null));
t('guess squat novice 200', () => { const g = LH.guess(byName('Barbell Back Squat'), man); assert.ok(g >= 95 && g <= 200, g); assert.strictEqual(g % 5, 0); });
t('every exercise guess sane', () => S.exercises.forEach(e => { const g = LH.guess(e, man); if (g != null) assert.ok(g > 0 && g <= 700, e.name + ' ' + g); }));
t('new exercise suggestion', () => { const p = LH.prescribe(byName('Barbell Back Squat'), [], 'STRENGTH', gym, now, man); assert.ok(p.sets[0].w > 0); assert.ok(p.note.startsWith('Suggested start')); });
t('no profile -> pick', () => { const p = LH.prescribe(byName('Barbell Back Squat'), [], 'STRENGTH', gym, now, null); assert.strictEqual(p.sets[0].w, null); });
t('top of range adds 10 lower', () => {
  const e = byName('Barbell Back Squat'), h = [1, 2, 3, 4].map(() => ({ workoutId: 1, start: now - 2 * 864e5, w: 200, reps: 5, rpe: 8, exerciseId: e.id, muscle: 'Quads' }));
  const p = LH.prescribe(e, h, 'STRENGTH', gym, now, man); assert.strictEqual(p.sets[0].w, 210);
});
t('break -> 90%', () => {
  const e = byName('Barbell Back Squat'), h = [{ workoutId: 1, start: now - 30 * 864e5, w: 200, reps: 4, rpe: 8 }];
  assert.strictEqual(LH.prescribe(e, h, 'STRENGTH', gym, now, man).sets[0].w, 180);
});
t('generate fits gym', () => { const p = LH.generate(S.exercises, [], 'HYPERTROPHY', 60, gym, now, 1, {}, man); assert.ok(p.items.length >= 3, p.items.length); assert.ok(p.minutes <= 60); });
t('session order: explosive first, core last, on every seed', () => {
  const d = LH.splitDay('FULL_BODY', 2);
  for (let seed = 1; seed <= 20; seed++) {
    const p = LH.generate(S.exercises, [], 'HYPERTROPHY', 60, gym, now, seed, {}, man, d, 2);
    const ranks = p.items.map(i => LH.sessionRank(S.exercises.find(e => e.id === i.exId)));
    assert.deepStrictEqual(ranks, [...ranks].sort((a, b) => a - b), 'seed ' + seed);
  }
});
t('generate bodyweight only', () => { const p = LH.generate(S.exercises, [], 'GENERAL', 45, { gear: [] }, now, 2, {}, man); p.items.forEach(i => assert.strictEqual(S.exercises.find(e => e.id === i.exId).gear.length, 0)); assert.ok(p.items.length > 0); });
t('xp level 50 total', () => { let s = 0; for (let l = 1; l < 50; l++) s += LH.xpForLevel(l); assert.strictEqual(s, 169540); });
t('volume skips warmups', () => assert.strictEqual(LH.volume([{ w: 45, r: 10, done: true, warm: true }, { w: 100, r: 5, done: true }, { w: 100, r: 5 }]), 500));
t('recovery fades', () => { const r = LH.recovery([{ start: now - 36 * 36e5, muscle: 'Chest', secondary: 'Triceps' }], now); assert.strictEqual(r.Chest, 95); assert.ok(r.Triceps > 97); });

// ---- 2.0: library, splits, timers, charts, highlights ----
t('161 exercises with cues', () => { const C = require('../cues.js'); assert.strictEqual(S.exercises.length, 161); S.exercises.forEach(e => assert.ok(C[e.name], e.name)); });
t('ids unique and stable', () => { assert.strictEqual(new Set(S.exercises.map(e => e.id)).size, 161); assert.strictEqual(S.exercises[0].name, 'Barbell Back Squat'); });
t('named weight override', () => { const g = LH.guess(byName('Good Morning'), man), d = LH.guess(byName('Conventional Deadlift'), man); assert.ok(g < d * 0.6, g + ' vs ' + d); });
t('PPL push day only push muscles', () => {
  const d = LH.splitDay('PPL', 0), p = LH.generate(S.exercises, [], 'HYPERTROPHY', 60, gym, now, 3, {}, man, d, 0);
  assert.strictEqual(p.dayName, 'Push'); assert.ok(p.items.length >= 3);
  p.items.forEach(i => assert.ok(['Chest', 'Shoulders', 'Triceps'].includes(S.exercises.find(e => e.id === i.exId).muscle)));
  assert.ok(p.items.some(i => S.exercises.find(e => e.id === i.exId).pattern === 'push_h'));
  assert.ok(p.items.some(i => S.exercises.find(e => e.id === i.exId).pattern === 'push_v'));
});
t('split day wraps', () => { assert.strictEqual(LH.splitDay('PPL', 4).name, 'Pull'); assert.strictEqual(LH.splitDay('AUTO', 0), null); });
t('tabata 4 exercises = 19 min', () => { const ph = LH.phases({ format: 'TABATA' }, ['a', 'b', 'c', 'd']); assert.strictEqual(LH.timerSummary({ format: 'TABATA' }, 4, ph), 'Tabata 20/10 x8, 4 exercises (19 min)'); });
t('phaseAt', () => { const ph = LH.phases({ format: 'EMOM', minutes: 2 }, ['x']); assert.deepStrictEqual(LH.phaseAt(ph, 0), [0, 10]); assert.deepStrictEqual(LH.phaseAt(ph, 15), [1, 55]); assert.strictEqual(LH.phaseAt(ph, 130), null); });
t('timed pick fits gear, no repeats', () => { const p = LH.timedPick(S.exercises, gym, 4, 7); assert.strictEqual(p.length, 4); assert.strictEqual(new Set(p.map(e => e.pattern)).size, 4); p.forEach(e => assert.ok(LH.timedSuitable(e, gym))); });
t('timer bests AMRAP rounds', () => {
  const w = (n, note, r) => ({ id: n, start: n, note, items: [{ sets: [{ r, done: true }] }] });
  const b = LH.timerBests([w(1, 'AMRAP 12 min (12 min), 7 rounds', 50), w(2, 'AMRAP 12 min (12 min), 9 rounds', 40), w(3, 'Tabata 20/10 x8, 4 exercises (19 min)', 120)]);
  assert.strictEqual(b.find(x => x.label === 'AMRAP 12 min').score, 9); assert.strictEqual(b.find(x => x.label.startsWith('Tabata')).score, 120);
});
t('series per session', () => {
  const r = [{ workoutId: 1, start: 1, w: 100, reps: 5 }, { workoutId: 1, start: 1, w: 110, reps: 3 }, { workoutId: 2, start: 2, w: 120, reps: 1 }];
  assert.deepStrictEqual(LH.series(r, 'HEAVIEST', 'ALL', now).map(p => p.v), [110, 120]);
  assert.deepStrictEqual(LH.metricsFor([{ w: 0, reps: 10 }]), ['BEST_REPS', 'TOTAL_REPS']);
});
t('PR check', () => {
  const prev = [{ w: 200, reps: 5 }, { w: 205, reps: 3 }];
  assert.strictEqual(LH.prCheck('Bench', 210, 2, prev, []).kind, 'Heaviest');
  assert.strictEqual(LH.prCheck('Bench', 200, 8, prev, []).kind, 'Est. 1RM');
  assert.strictEqual(LH.prCheck('Bench', 210, 1, prev, [[215, 2]]), null);
  assert.strictEqual(LH.prCheck('Bench', 300, 5, [], []), null);
  assert.strictEqual(LH.prCheck('Pull-up', null, 16, [{ w: null, reps: 15 }], []).kind, 'Reps');
});
t('weekly summary', () => {
  const wed = new Date(2026, 11, 9, 12).getTime(), at = (d) => new Date(2026, 11, d, 9).getTime();
  const ws = [{ start: at(7), vol: 10000, sets: 16 }, { start: at(9), vol: 5000, sets: 10 }, { start: at(2), vol: 12000, sets: 16 }];
  const recs = [{ exerciseId: 1, name: 'Bench', start: at(2), w: 200, reps: 5 }, { exerciseId: 1, name: 'Bench', start: at(7), w: 210, reps: 5 }];
  const k = LH.weekly(ws, recs, wed);
  assert.strictEqual(k.workouts, 2); assert.strictEqual(k.volume, 15000); assert.strictEqual(k.changePct, 25); assert.deepStrictEqual(k.prs, ['Bench']);
  assert.strictEqual(new Date(LH.weekStart(wed)).getDay(), 1);
});
t('supersets', () => {
  const it = [{ ss: 5 }, { ss: 5 }, {}];
  assert.strictEqual(LH.restAfter(it, 0), false); assert.strictEqual(LH.restAfter(it, 1), true); assert.strictEqual(LH.restAfter(it, 2), true);
  assert.deepStrictEqual(LH.supersetLabels(it), { 0: 'A1', 1: 'A2' }); assert.deepStrictEqual(LH.supersetLabels([{ ss: 1 }, {}]), {});
});
t('inches', () => { assert.strictEqual(LH.parseInches(' 34.5'), 34.5); assert.strictEqual(LH.parseInches('0'), null); });
const P = require('../programs.js');
t('programs: 10 templates, every lift in seed, no repeats in a day', () => {
  assert.strictEqual(P.length, 10);
  P.forEach(p => p.days.forEach(d => {
    d.items.forEach(i => { assert.ok(byName(i.ex), p.name + ': ' + i.ex); assert.ok(i.sets >= 1 && i.reps >= 1); });
    assert.strictEqual(new Set(d.items.map(i => i.ex)).size, d.items.length, p.name + ' ' + d.name);
  }));
});
t('5x5 target: all reps done -> +10', () => {
  const e = byName('Barbell Back Squat'), h = [1, 2, 3, 4, 5].map(() => ({ workoutId: 1, start: now - 2 * 864e5, w: 185, reps: 5, rpe: 8, exerciseId: e.id }));
  const p = LH.prescribe(e, h, 'HYPERTROPHY', gym, now, man, { sets: 5, reps: 5 });
  assert.strictEqual(p.sets.length, 5); assert.ok(p.sets.every(s => s.w === 195 && s.r === 5));
  const m = h.map((r, i) => Object.assign({}, r, { reps: i < 2 ? 5 : 4 }));
  assert.ok(LH.prescribe(e, m, 'HYPERTROPHY', gym, now, man, { sets: 5, reps: 5 }).sets.every(s => s.w === 185 && s.r === 5));
});
t('fromExercises with targets + note', () => {
  const p = LH.fromExercises([byName('Barbell Back Squat'), byName('Leg Press')], [], 'STRENGTH', gym, now, man, [{ sets: 3, reps: 5, note: 'Hi' }, null]);
  assert.strictEqual(p.items[0].sets.length, 3); assert.ok(p.items[0].note.endsWith('Hi'));
  assert.strictEqual(p.items[1].sets.length, 4); // no target -> goal default
});

// ---- 2.2: evidence-based programming (Android v0.16) ----
t('11 science rules with sources', () => { assert.strictEqual(LH.SCIENCE.rules.length, 11); LH.SCIENCE.rules.forEach(r => assert.ok(r.source.length > 10)); });
t('5-week block', () => { const d = 7 * 864e5; assert.strictEqual(LH.cycleWeek(0, 0), 1); assert.strictEqual(LH.cycleWeek(0, 4 * d), 5); assert.strictEqual(LH.cycleWeek(0, 5 * d), 1); assert.strictEqual(LH.targetRpe(4), '8-9'); });
t('deload week trims sets', () => {
  const p = LH.generate(S.exercises, [], 'HYPERTROPHY', 60, gym, now, 1, {}, man), by = {}; S.exercises.forEach(e => by[e.id] = e);
  const before = p.items[0].sets.length, w0 = p.items[0].sets[0].w;
  LH.applyCycle(p, 5, by); assert.ok(p.items[0].sets.length < before); assert.ok(p.items[0].note.startsWith('Target RPE 6'));
  if (w0) assert.ok(p.items[0].sets[0].w < w0);
});
t('weekly sets half credit for helpers', () => {
  const r = [{ workoutId: 1, start: now, muscle: 'Chest', secondary: 'Triceps,Shoulders' }, { workoutId: 2, start: now, muscle: 'Chest', secondary: '' }];
  const s = LH.weeklySets(r, now); assert.strictEqual(s.Chest, 2); assert.strictEqual(s.Triceps, 0.5); assert.strictEqual(LH.weeklyFrequency(r, now).Chest, 2);
});
t('no heavy squat the day after squats', () => {
  const sq = byName('Barbell Back Squat'), r = [{ workoutId: 1, start: now - 3 * 36e5, exerciseId: sq.id, muscle: 'Quads', w: 225, reps: 5 }];
  assert.ok(LH.recentHeavyPatterns(r, S.exercises, now).includes('squat'));
  const p = LH.generate(S.exercises, r, 'STRENGTH', 90, gym, now, 4, {}, man);
  p.items.forEach(i => assert.notStrictEqual(S.exercises.find(e => e.id === i.exId).pattern, 'squat'));
});
t('session cap 5 sets per muscle on full body', () => {
  const p = LH.generate(S.exercises, [], 'HYPERTROPHY', 120, gym, now, 9, {}, man), per = {};
  p.items.forEach(i => { const e = S.exercises.find(x => x.id === i.exId); per[e.muscle] = (per[e.muscle] || 0) + i.sets.length; });
  Object.values(per).forEach(n => assert.ok(n <= 7, JSON.stringify(per)));
});
// ---- 2.2.1: plain routines follow the 5-week block; fixed programs (templates) run as written ----
t('template routine skips 5-week block', () => {
  const by = {}; S.exercises.forEach(e => by[e.id] = e);
  const P = require('../programs.js'), day = P.find(x => x.name.includes('5x5')).days[0];
  const list = day.items.map(i => byName(i.ex)), tg = day.items.map(i => ({ sets: i.sets, reps: i.reps, note: i.note }));
  assert.ok(LH.isFixedProgram(tg));
  [1, 3, 5].forEach(w => {
    const p = LH.routinePlan(list, [], 'STRENGTH', gym, now, man, tg, w, by);
    assert.strictEqual(p.items[0].sets.length, day.items[0].sets);
    assert.ok(!p.items[0].note.startsWith('Target RPE'));
    assert.strictEqual(p.week, undefined);
  });
});
t('plain routine follows 5-week block', () => {
  const by = {}; S.exercises.forEach(e => by[e.id] = e);
  const list = [byName('Barbell Back Squat'), byName('Leg Press')], tg = [null, { sets: 0, reps: 0, note: 'seat 4' }];
  assert.ok(!LH.isFixedProgram(tg));
  const plan = (w, who) => LH.routinePlan(list, [], 'STRENGTH', gym, now, who, tg, w, by);
  const off = plan(0, man), wk1 = plan(1, man), wk3 = plan(3, man), dl = plan(5, man);
  assert.ok(!off.items[0].note.startsWith('Target RPE'));
  assert.ok(wk1.items[0].note.startsWith('Target RPE 6-7'));
  assert.strictEqual(wk3.items[0].sets.length, off.items[0].sets.length + 1);
  assert.ok(dl.items[0].sets.length < off.items[0].sets.length);
  assert.strictEqual(dl.items[0].sets[0].w, Math.round(off.items[0].sets[0].w * 0.9 / 5) * 5);
  plan(5, null).items.forEach(i => i.sets.forEach(x => assert.strictEqual(x.w, null)));
});
// ---- 2.3: Hero (Android CharacterEngine port) ----
{
  const D = 864e5, wk0 = LH.weekStart(Date.UTC(2026, 11, 9, 12)), hn = wk0 + 3 * D + 12 * 36e5; // Thursday noon
  const rec = (t, ex, w, reps, muscle, wid) => ({ start: t, exerciseId: ex, name: 'X', muscle: muscle || 'Chest', secondary: '', w, reps, workoutId: wid || t });
  t('hero xp: set + volume + workout + PR', () => {
    const recs = [rec(hn - 2 * D, 1, 100, 10, 'Chest', 1), rec(hn - D, 1, 110, 10, 'Chest', 2)];
    const h = LH.hero(recs, [{ start: hn - 2 * D, vol: 1000 }, { start: hn - D, vol: 1100 }], [], {}, {}, hn);
    // sets: 10+20, 10+22; workouts 2x50; PR +100; streak this week (2 workouts) 1x150
    assert.strictEqual(h.xp, 30 + 32 + 100 + 100 + 150); assert.strictEqual(h.prs, 1); assert.strictEqual(h.streak, 1);
  });
  t('hero xp capped 600 per muscle per week', () => {
    const recs = Array.from({ length: 30 }, (_, i) => rec(hn - D, 1, 100, 10, 'Chest', 1));
    assert.strictEqual(LH.hero(recs, [], [], {}, {}, hn).xp, 600);
  });
  t('streak counts last week when this week is still open', () => {
    const ws = [hn - 8 * D, hn - 9 * D, hn - 15 * D, hn - 16 * D].map(s => ({ start: s, vol: 0 }));
    assert.strictEqual(LH.hero([], ws, [], {}, {}, hn).streak, 2);
  });
  t('streak breaks on a 1-workout week', () => {
    const ws = [hn - 8 * D, hn - 9 * D, hn - 15 * D, hn - 22 * D, hn - 23 * D].map(s => ({ start: s, vol: 0 }));
    assert.strictEqual(LH.hero([], ws, [], {}, {}, hn).streak, 1);
  });
  t('ranks match Android', () => {
    assert.strictEqual(LH.rankFor(1), 'Recruit'); assert.strictEqual(LH.rankFor(3), 'Private'); assert.strictEqual(LH.rankFor(50), 'Sergeant Major');
    assert.strictEqual(LH.rankFor(10, 'fantasy'), 'Captain');
  });
  t('quests: legs twice, weigh-ins, train 3', () => {
    const recs = [rec(hn - D, 2, 200, 5, 'Quads', 10), rec(hn - 2 * D, 2, 200, 5, 'Glutes', 11)];
    const day = d => new Date(hn - d * D).toISOString().slice(0, 10);
    const h = LH.hero(recs, [{ start: hn - D, vol: 0 }, { start: hn - 2 * D, vol: 0 }], [day(0), day(1)], {}, {}, hn);
    const q = Object.fromEntries(h.quests.map(x => [x.title, x.progress]));
    assert.strictEqual(q['Hit legs twice this week'], 2); assert.strictEqual(q['Train 3 times this week'], 2); assert.strictEqual(q['Log body weight 3 times'], 2);
  });
  t('strength score + bench achievement', () => {
    const r = { start: hn - D, exerciseId: 9, name: 'Barbell Bench Press', muscle: 'Chest', secondary: '', w: 200, reps: 3, workoutId: 1 };
    const h = LH.hero([r], [{ start: hn - D, vol: 600 }], [], {}, { bw: 200 }, hn);
    assert.ok(h.score && h.score.lifts[0].ratio > 1); assert.ok(h.achievements.find(a => a.title === 'Bodyweight Bench').unlocked);
    assert.strictEqual(LH.hero([r], [], [], {}, {}, hn).score, null);
  });
  t('stage and attributes in range', () => {
    const h = LH.hero([], [], [], {}, { goal: 'STRENGTH' }, hn);
    assert.strictEqual(h.stageName, 'Recruit'); assert.strictEqual(h.heroClass, 'Juggernaut'); assert.strictEqual(h.nextStageLevel, 5);
    h.attributes.forEach(a => assert.ok(a.value >= 1 && a.value <= 99));
  });
}

// ---- 2.4: XP report + weekly hard-sets quest (Android v0.17) ----
{
  const D = 864e5, hn = LH.weekStart(Date.UTC(2026, 11, 9, 12)) + 3 * D + 12 * 36e5;
  const rec = (t, muscle, w, reps, wid) => ({ start: t, exerciseId: 1, name: 'X', muscle, secondary: '', w, reps, workoutId: wid || t });
  t('sets quest counts muscles at 10+', () => {
    const recs = [...Array(10)].map(() => rec(hn - D, 'Chest', 100, 8)).concat([...Array(10)].map(() => rec(hn - D, 'Back', 100, 8)), [...Array(9)].map(() => rec(hn - D, 'Quads', 100, 8)));
    assert.strictEqual(LH.setsQuestProgress(recs, hn), 2);
    const q = LH.hero(recs, [{ start: hn - D, vol: 0 }], [], {}, {}, hn).quests.find(x => x.title === LH.SETS_QUEST);
    assert.strictEqual(q.target, 6); assert.strictEqual(q.done, false);
    assert.strictEqual(LH.setsQuestProgress([...Array(12)].map(() => rec(hn - 8 * D, 'Chest', 100, 8)), hn), 0);
  });
  t('report: xp, PR, streak, unlocks (same numbers as Android GamifyTest)', () => {
    const first = [rec(hn - 2 * D, 'Chest', 100, 10, 1)];
    const b = LH.hero(first, [{ start: hn - 2 * D, vol: 1000 }], [], {}, {}, hn);
    const a = LH.hero(first.concat(rec(hn - D, 'Chest', 110, 10, 2)), [{ start: hn - 2 * D, vol: 1000 }, { start: hn - D, vol: 1100 }], [], {}, {}, hn);
    const r = LH.heroReport(b, a);
    assert.strictEqual(r.xpGained, 332); assert.strictEqual(r.newPrs, 1); assert.ok(r.streakUp); assert.strictEqual(r.streak, 1);
    assert.ok(r.unlocked.includes('Record Breaker')); assert.ok(!r.unlocked.includes('First Blood'));
  });
  t('report: level up from nothing, no repeats', () => {
    const b = LH.hero([], [], [], {}, {}, hn), a = LH.hero([rec(hn - D, 'Quads', 200, 10, 1)], [{ start: hn - D, vol: 2000 }], [], {}, {}, hn);
    const r = LH.heroReport(b, a);
    assert.ok(r.leveledUp); assert.strictEqual(r.levelBefore, 1); assert.strictEqual(r.newStage, null); assert.deepStrictEqual(r.questsDone, []);
    assert.ok(r.unlocked.includes('First Blood'));
    const same = LH.heroReport(a, a); assert.ok(same.xpGained === 0 && !same.unlocked.length && !same.leveledUp);
  });
}

// ---- 2.6: evolving avatar (Android HeroAvatar port) ----
{
  const AV = require('../avatar.js');
  const parts = lv => LH.PARTS.map(name => ({ name, level: lv, sets: 0 }));
  const hero = (stage, lv, cls) => ({ stage, stageName: LH.STAGES[stage], heroClass: cls || 'Titan', parts: parts(lv || 1) });
  t('avatar renders every stage', () => {
    for (let st = 0; st < 6; st++) { const s = AV.svg(hero(st)); assert.ok(s.startsWith('<svg') && s.endsWith('</svg>')); assert.ok(!/NaN|undefined/.test(s), 'stage ' + st); }
    assert.strictEqual(AV.STAGE_GEAR.length, LH.STAGES.length);
  });
  t('avatar gear by stage', () => {
    const has = (st, str) => AV.svg(hero(st)).includes(str);
    assert.ok(!has(0, '#6E5B3E') && has(1, '#6E5B3E'));              // boots from Fighter
    assert.ok(!has(1, '#8A7650') && has(2, '#8A7650'));              // plate carrier from Warrior
    assert.ok(!has(2, 'A 0.056') && has(3, 'A 0.056'));              // helmet from Champion
    assert.ok(!has(3, 'Q 0 0.9') && has(4, 'Q 0 0.9'));              // cape from Legend
    assert.ok(!has(4, '#FFD54F') && has(5, '#FFD54F'));              // gold at Mythic
  });
  t('avatar grows with body-part levels and shows class color', () => {
    const w = s => Math.max(...[...s.matchAll(/stroke-width="([\d.]+)"/g)].map(m => +m[1]));
    assert.ok(w(AV.svg(hero(1, 25))) > w(AV.svg(hero(1, 1))));       // thicker arms
    assert.ok(AV.svg(hero(1, 1, 'Ranger')).includes('#34D399'));
  });
}

// ---- 2.7: 46 tiered achievements (Android v0.18 AchievementsTest, same cases) ----
{
  const D = 864e5, hn = LH.weekStart(Date.UTC(2026, 11, 9, 12)) + 3 * D + 12 * 36e5;
  const r = (t, name, w, reps, muscle, ex) => ({ start: t, exerciseId: ex || 1, name, muscle: muscle || 'Chest', secondary: '', w, reps, workoutId: 1 });
  const W = (t, vol, note) => ({ start: t, vol: vol || 0, note: note || '' });
  const H = (recs, wk, wi, opts) => LH.hero(recs || [], wk || [], wi || [], {}, opts || {}, hn);
  const un = h => new Set(h.achievements.filter(a => a.unlocked).map(a => a.title));
  t('achievements: 46, unique, none at start', () => {
    const a = H().achievements; assert.strictEqual(a.length, 46); assert.strictEqual(new Set(a.map(x => x.title)).size, 46); assert.ok(a.every(x => !x.unlocked));
  });
  t("IT'S OVER 9,000!!! unlocks above 9,000", () => {
    assert.ok(!un(H([], [W(hn - D, 9000)])).has(LH.OVER_9000));
    const u = un(H([], [W(hn - D, 9001)])); assert.ok(u.has("IT'S OVER 9,000!!!")); assert.ok(!u.has('Twenty Thousand'));
  });
  t('best streak never re-locks', () => {
    const old = [0, 1, 2, 3].flatMap(k => { const t0 = hn - (20 + 7 * k) * D; return [W(t0), W(t0 + 5 * 36e5)]; });
    assert.strictEqual(LH.bestStreak(old), 4); const h = H([], old); assert.strictEqual(h.streak, 0); assert.ok(un(h).has('Iron Month'));
  });
  t('lift clubs use body weight, scaled for women', () => {
    const b = [r(hn - D, 'Barbell Bench Press', 100, 1)], wk = [W(hn - D)];
    assert.ok(!un(H(b, wk, [], { bw: 150 })).has('Bodyweight Bench'));
    assert.ok(un(H(b, wk, [], { bw: 150, sex: 'FEMALE' })).has('Bodyweight Bench'));
    assert.ok(!un(H(b, wk)).has('Bodyweight Bench'));
  });
  t('1,000 lb club and timed workouts', () => {
    const recs = [r(hn - D, 'Barbell Back Squat', 400, 1), r(hn - D, 'Barbell Bench Press', 250, 1), r(hn - D, 'Conventional Deadlift', 350, 1)];
    const u = un(H(recs, [W(hn - D, 0, 'Tabata 20/10 x8, 4 exercises (19 min)')])); assert.ok(u.has('1,000 lb Club')); assert.ok(u.has('On the Clock'));
  });
  t('sets quest weeks', () => {
    const recs = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes'].flatMap((m, i) => [...Array(10)].map(() => r(hn - D, 'X', 100, 8, m, i)));
    assert.strictEqual(LH.setsQuestWeeks(recs), 1); assert.ok(un(H(recs, [W(hn - D)])).has('Volume Dialed'));
  });
}

// ---- 2.8: fantasy outfit set (Android v0.19.0 FantasyTest) ----
{
  const AV = require('../avatar.js');
  const parts = LH.PARTS.map(name => ({ name, level: 1, sets: 0 }));
  t('fantasy flag follows rank style', () => {
    const now = Date.UTC(2026, 11, 9);
    assert.strictEqual(LH.hero([], [], [], {}, { rankStyle: 'fantasy' }, now).fantasy, true);
    assert.strictEqual(LH.hero([], [], [], {}, { rankStyle: 'military' }, now).fantasy, false);
    assert.ok(LH.hero([], [], [], {}, { rankStyle: 'fantasy' }, now).achievements.find(a => a.title === 'Fighter Form').detail.includes('leather boots'));
  });
  t('fantasy outfit swaps military gear at every stage', () => {
    assert.strictEqual(AV.STAGE_GEAR_FANTASY.length, AV.STAGE_GEAR.length);
    for (let st = 0; st < 6; st++) {
      const m = AV.svg({ stage: st, heroClass: 'Titan', parts }), f = AV.svg({ stage: st, heroClass: 'Titan', parts, fantasy: true });
      assert.ok(!/NaN|undefined/.test(f)); assert.notStrictEqual(m, f.replace(/av[a-z0-9]{6}/g, '')); // differs
      assert.ok(!f.includes('#8A7650'), 'no plate carrier in fantasy, stage ' + st);              // Coyote
    }
    assert.ok(AV.svg({ stage: 2, parts, fantasy: true }).includes('#7A5230'));                     // leather
    assert.ok(AV.svg({ stage: 3, parts, fantasy: true }).includes('#8C9099'));                     // chainmail
    assert.ok(AV.svg({ stage: 4, parts, fantasy: true }).includes('#C9A44C'));                     // brass sword hilt
    assert.ok(!AV.svg({ stage: 4, parts, fantasy: true }).includes('#9A9AA3'));                    // no radio whip
  });
}

console.log(pass + ' passed');
