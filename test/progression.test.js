'use strict';
const assert = require('node:assert/strict');
const smart = require('../progression.js');
let passed = 0;
function test(name, run) { run(); passed++; console.log('PASS ' + name); }
function request(overrides) {
  return Object.assign({ weight: 100, reps: 10, min: 6, max: 10, fixed: false,
    completed: 4, expected: 4, lower: false, compound: true, gear: ['barbell'], cap: null }, overrides);
}
function check(input, weight, reps) {
  const out = smart.decide(request(input));
  assert.equal(out.weight, weight); assert.equal(out.reps, reps); assert.ok(out.note.length > 0);
}
test('upper barbell uses a five pound step', () => check({}, 105, 6));
test('lower barbell compound can use ten pounds', () => check({ weight: 200, lower: true }, 210, 6));
test('lower dumbbell lift does not inherit ten pound jumps', () => check({ weight: 50, lower: true, gear: ['dumbbells'] }, 55, 6));
test('lower kettlebell lift uses handheld default', () => check({ weight: 50, lower: true, gear: ['kettlebells'] }, 55, 6));
test('lower barbell falls back to five below ten percent', () => check({ weight: 60, lower: true }, 65, 6));
test('10 to 15 pounds is blocked and a rep is added', () => check({ weight: 10, reps: 15, min: 10, max: 15, gear: ['dumbbells'] }, 10, 16));
test('rep bridge is bounded at two extra reps', () => check({ weight: 10, reps: 17, min: 10, max: 15 }, 10, 17));
test('fixed five reps never become six', () => check({ weight: 10, reps: 5, min: 5, max: 5, fixed: true, completed: 5, expected: 5 }, 10, 5));
test('fixed target progresses normally when eligible', () => check({ weight: 185, reps: 5, min: 5, max: 5, fixed: true, completed: 5, expected: 5, lower: true }, 195, 5));
test('partial baseline does not earn a weight increase', () => check({ completed: 1 }, 100, 10));
test('cap does not fabricate an intermediate weight', () => check({ weight: 40, cap: 42 }, 40, 11));
test('at equipment maximum adds a bounded rep', () => check({ weight: 50, cap: 50 }, 50, 11));
test('lower equipment cap is respected', () => check({ weight: 50, cap: 30 }, 30, 6));
test('smaller default step fits equipment cap', () => check({ weight: 100, lower: true, cap: 105 }, 105, 6));
test('isolation lifts do not inherit lower compound jumps', () => check({ weight: 100, lower: true, compound: false }, 105, 6));
test('exact ten percent increase is allowed', () => check({ weight: 50 }, 55, 6));
test('a jump over ten percent is blocked', () => check({ weight: 49 }, 49, 11));
test('handheld gear takes precedence over barbell tag', () => check({ weight: 100, lower: true, gear: ['dumbbells', 'barbell'] }, 105, 6));
test('invalid numeric input is rejected', () => {
  [0, -5, NaN, Infinity].forEach(weight => assert.throws(() => smart.decide(request({ weight }))));
  assert.throws(() => smart.decide(request({ cap: 0 })));
  assert.throws(() => smart.decide(request({ completed: -1 })));
  assert.throws(() => smart.decide(request({ min: 12, max: 10 })));
});

if (!process.argv.includes('--pure')) {
  const original = require('../logic.js');
  const api = smart.enhance(original);
  const DAY = 86400000, now = 1800000000000;
  const e = { id: 1, name: 'Test lift', muscle: 'Quads', secondary: '', gear: ['dumbbells'],
    compound: true, lower: true, pattern: 'lunge', styles: 'PB', excluded: false, favorite: false };
  const a = { gear: ['dumbbells', 'barbell'], dbMax: 100, kbMax: 70 };
  const session = (weight, reps, count = 4, days = 2, rpe = 8) => Array.from({ length: count }, (_, i) => ({
    workoutId: days, start: now - days * DAY, exerciseId: 1, muscle: 'Quads', secondary: '',
    w: weight, reps, rpe, setNumber: i + 1
  }));
  test('prescribe integration uses handheld progression', () => {
    const p = api.prescribe(e, session(50, 10), 'HYPERTROPHY', a, now);
    assert.equal(p.sets.length, 4); assert.equal(p.sets[0].w, 55); assert.equal(p.sets[0].r, 6);
  });
  test('direct planned entry point is adapted', () => {
    assert.equal(api.planned(e, session(50, 10), 'HYPERTROPHY', a, now).sets[0].w, 55);
  });
  test('fixed routines preserve targets, note and input history', () => {
    const records = session(10, 5, 5), before = JSON.stringify(records);
    const p = api.fromExercises([e], records, 'HYPERTROPHY', a, now, null, [{ sets: 5, reps: 5, note: 'Keep this note' }]);
    assert.equal(p.items[0].sets.length, 5);
    assert.ok(p.items[0].sets.every(s => s.w === 10 && s.r === 5));
    assert.ok(p.items[0].note.endsWith('Keep this note'));
    assert.equal(JSON.stringify(records), before);
  });
  test('generated plans also receive new progression', () => {
    const p = api.generate([e], session(50, 10, 4, 4), 'HYPERTROPHY', 60, a, now, 123);
    assert.equal(p.items.length, 1); assert.equal(p.items[0].sets[0].w, 55);
  });
  test('partial logged baseline cannot trigger an increase', () => {
    assert.equal(api.prescribe(e, session(50, 10, 1), 'HYPERTROPHY', a, now).sets[0].w, 50);
  });
  test('no profile and no history still means no invented start weight', () => {
    assert.equal(api.prescribe(e, [], 'HYPERTROPHY', a, now, null).sets[0].w, null);
  });
  test('return from break keeps existing reduction', () => {
    assert.equal(api.prescribe(e, session(100, 10, 4, 21), 'HYPERTROPHY', a, now).sets[0].w, 90);
  });
  test('hard effort does not earn a weight increase', () => {
    assert.equal(api.prescribe(e, session(50, 10, 4, 2, 9.5), 'HYPERTROPHY', a, now).sets[0].w, 50);
  });
  test('two missed sessions preserve the existing reduction', () => {
    const records = session(50, 4, 4, 4).concat(session(50, 4, 4, 2));
    assert.equal(api.prescribe(e, records, 'HYPERTROPHY', a, now).sets[0].w, 45);
  });
  test('easy mid-range session uses guarded progression', () => {
    const p = api.prescribe(e, session(10, 8, 4, 2, 6.5), 'HYPERTROPHY', a, now);
    assert.equal(p.sets[0].w, 10); assert.equal(p.sets[0].r, 9);
  });
  test('deload-aware reference behavior is preserved', () => {
    const records = session(50, 10, 4, 4).concat(session(40, 6, 2, 2));
    assert.equal(api.prescribe(e, records, 'HYPERTROPHY', a, now).sets[0].w, 55);
  });
  test('adapter can be loaded twice without double increments', () => {
    assert.equal(smart.enhance(api), api);
    assert.equal(api.prescribe(e, session(50, 10), 'HYPERTROPHY', a, now).sets[0].w, 55);
  });
  test('browser script attaches to LH before app.js', () => {
    const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
    const context = vm.createContext({console});
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../logic.js'), 'utf8'), context);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../progression.js'), 'utf8'), context);
    assert.equal(context.LH.smartProgressionVersion, 1);
    assert.equal(context.LH.prescribe(e, session(50, 10), 'HYPERTROPHY', a, now).sets[0].w, 55);
    const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
    assert.ok(html.indexOf('src="logic.js"') < html.indexOf('src="progression.js"'));
    assert.ok(html.indexOf('src="progression.js"') < html.indexOf('src="app.js"'));
    assert.ok(fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8').includes("'progression.js'"));
  });
}
console.log(passed + ' progression tests passed' + (process.argv.includes('--pure') ? ' (pure policy only)' : ' (policy + real planning API)'));
