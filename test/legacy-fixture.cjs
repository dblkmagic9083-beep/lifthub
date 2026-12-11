'use strict';
// Synthetic records only. No user history, measurements or photos belong in tests.
module.exports = function legacyFixture(exercises) {
  const lift = exercises.find(e => e.name === 'Barbell Bench Press');
  if (!lift) throw new Error('Expected exercise missing from seed');
  const start = Date.UTC(2026, 10, 1, 12);
  return {
    v: 1,
    settings: { name: 'Upgrade fixture', goal: 'STRENGTH', minutes: 65,
      gear: ['barbell', 'rack', 'flat_bench', 'dumbbells', 'pullup_bar'], dbMax: 55, kbMax: 0,
      bar: 45, autoDeload: false, cycleStart: start,
      lifter: { sex: null, exp: null, heightIn: null, bw: null },
      split: 'FULL_BODY', splitDay: 2, rankStyle: 'fantasy' },
    workouts: [{ id: 1001, start, end: start + 1800000, note: 'Saved before upgrade',
      items: [{ exId: lift.id, rest: 180, note: 'Keep setup', sets: [
        { w: 45, r: 10, rpe: null, done: true, warm: true },
        { w: 115, r: 5, rpe: 8, done: true }
      ] }] }],
    active: { id: 1002, start: start + 86400000, note: 'Unfinished before upgrade',
      items: [{ exId: lift.id, rest: 180, note: 'Do not lose these sets', sets: [
        { w: 45, r: 10, rpe: null, done: true, warm: true },
        { w: 120, r: 5, rpe: 8, done: true },
        { w: 120, r: 4, rpe: null, done: false }
      ] }] },
    plan: null, restEnd: 0, swapOuts: { [lift.id]: 2 }, lastBackup: start,
    notes: { [lift.id]: 'Seat 4' }, locks: { 'Fixture locked day': [lift.id] },
    measures: [{ day: '2026-11-01', kind: 'Waist', v: 34 }],
    routines: [{ id: 2001, name: 'Existing fixed 5x5', items: [{ exId: lift.id, sets: 5, reps: 5, note: 'Keep fixed targets' }] }],
    weighIns: [{ day: '2026-11-01', lb: 180 }],
    customMetadata: { sentinel: 'preserve-unrecognized-fields' }
  };
};
