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
t('generate bodyweight only', () => { const p = LH.generate(S.exercises, [], 'GENERAL', 45, { gear: [] }, now, 2, {}, man); p.items.forEach(i => assert.strictEqual(S.exercises.find(e => e.id === i.exId).gear.length, 0)); assert.ok(p.items.length > 0); });
t('xp level 50 total', () => { let s = 0; for (let l = 1; l < 50; l++) s += LH.xpForLevel(l); assert.strictEqual(s, 169540); });
t('volume skips warmups', () => assert.strictEqual(LH.volume([{ w: 45, r: 10, done: true, warm: true }, { w: 100, r: 5, done: true }, { w: 100, r: 5 }]), 500));
t('recovery fades', () => { const r = LH.recovery([{ start: now - 36 * 36e5, muscle: 'Chest', secondary: 'Triceps' }], now); assert.strictEqual(r.Chest, 95); assert.ok(r.Triceps > 97); });
console.log(pass + ' passed');
