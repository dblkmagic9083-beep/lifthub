// Conservative progression shared with Android LoadProgression.kt.
// Default steps are assumptions, not a verified equipment inventory. The 10% ceiling is an app policy.
(function (root) {
  'use strict';
  var EPS = 0.000001, DAY = 86400000;
  function finitePositive(n) { return typeof n === 'number' && isFinite(n) && n > 0; }
  function decide(q) {
    if (!finitePositive(q.weight) || !Number.isInteger(q.min) || !Number.isInteger(q.max) || q.min < 1 || q.max < q.min ||
        !Number.isInteger(q.reps) || q.reps < 0 || !Number.isInteger(q.completed) || q.completed < 0 ||
        !Number.isInteger(q.expected) || q.expected < 1 || (q.cap != null && !finitePositive(q.cap))) {
      throw new Error('Invalid load progression input');
    }
    var ceiling = q.fixed ? q.max : Math.max(q.max, Math.min(30, q.max + 2));
    var holdReps = q.fixed ? q.min : Math.max(q.min, Math.min(ceiling, q.reps));
    function result(w, r, note) { return { weight: w, reps: r, note: note }; }
    function hold(note) { return result(q.weight, holdReps, note); }
    if (q.cap != null && q.cap < q.weight - EPS) {
      return result(q.cap, q.min, 'Equipment limit: use your ' + q.cap + ' lb maximum; rebuild reps before increasing.');
    }
    if (q.completed < q.expected) {
      return hold('Only ' + q.completed + ' of ' + q.expected + ' baseline working sets were logged at this weight. Repeat before adding load.');
    }
    var gear = q.gear || [];
    var handheld = gear.indexOf('dumbbells') >= 0 || gear.indexOf('kettlebells') >= 0;
    var largeStep = !handheld && q.lower && q.compound && gear.some(function (g) {
      return ['barbell', 'trap_bar', 'smith', 'leg_press'].indexOf(g) >= 0;
    });
    var steps = largeStep ? [10, 5] : [5];
    var step = steps.find(function (delta) {
      return delta / q.weight <= 0.10 + EPS && (q.cap == null || q.weight + delta <= q.cap + EPS);
    });
    if (step != null) {
      return result(q.weight + step, q.min,
        'Progression: +' + step + ' lb using a default equipment step. Confirm that weight is available.');
    }
    var atLimit = q.cap != null && q.weight + steps[steps.length - 1] > q.cap + EPS;
    var reason = atLimit ? 'Next default step exceeds your equipment maximum.'
      : 'Next default step exceeds the 10% automatic-increase limit.';
    if (q.fixed) return hold(reason + ' Keep the fixed ' + q.min + ' reps; use a smaller available step or review the exercise.');
    var nextReps = Math.max(q.min, Math.min(q.reps + 1, ceiling));
    return q.reps < ceiling
      ? result(q.weight, nextReps, reason + ' Keep the weight and aim for ' + nextReps + ' reps (up to ' + ceiling + ').')
      : hold(reason + ' Rep bridge is complete. Use a smaller available step or review the exercise; no automatic load jump.');
  }

  /**
   * Explicit adapter around LH's public planning API. Keeping the original module intact
   * avoids changing exercise selection, cycle behavior, storage, or existing backups.
   * All plan-producing entry points are adapted, not just direct prescribe() calls.
   */
  function enhance(api) {
    if (!api || typeof api.prescribe !== 'function') throw new Error('Load logic.js before progression.js');
    if (api.smartProgressionVersion === 1) return api;
    var originalPrescribe = api.prescribe, originalGenerate = api.generate;
    var originalFromExercises = api.fromExercises;

    function prescribe(e, history, goal, a, now, lifter, target) {
      var base = originalPrescribe(e, history, goal, a, now, lifter, target);
      if (!e.gear.length || !history.length || !history.some(function (r) { return (r.w || 0) > 0; })) return base;
      var groups = new Map();
      history.forEach(function (r) {
        if (!groups.has(r.workoutId)) groups.set(r.workoutId, []);
        groups.get(r.workoutId).push(r);
      });
      var sessions = Array.from(groups.values()).sort(function (x, y) { return x[0].start - y[0].start; });
      var newest = sessions[sessions.length - 1], last = newest;
      function maxW(s) { return Math.max.apply(null, s.map(function (r) { return r.w || 0; })); }
      if (sessions.length >= 2) {
        var previous = sessions[sessions.length - 2];
        if (maxW(newest) > 0 && maxW(newest) <= maxW(previous) * 0.91) last = previous;
      }
      var w = maxW(last), days = (now - newest[0].start) / DAY;
      if (!finitePositive(w) || days >= 21) return base;
      var working = last.filter(function (r) { return (r.w || 0) >= w - 0.01; });
      var minR = Math.min.apply(null, working.map(function (r) { return r.reps || 0; }));
      var fixed = !!(target && target.reps > 0);
      var range = fixed ? [target.reps, target.reps] : api.repRange(goal, e.compound);
      var top = minR >= range[1] && !working.some(function (r) { return (r.rpe || 0) > 9; });
      var easy = working.every(function (r) { return (r.rpe == null ? 10 : r.rpe) <= 7; }) &&
        minR >= Math.floor((range[0] + range[1]) / 2);
      if (!top && !easy) return base;
      var d = decide({ weight: w, reps: minR, min: range[0], max: range[1], fixed: fixed,
        completed: working.length, expected: base.sets.length, lower: !!e.lower, compound: !!e.compound,
        gear: e.gear, cap: api.capFor(e, a) });
      return { sets: base.sets.map(function () { return { w: d.weight, r: d.reps }; }), note: d.note };
    }
    function planned(e, recs, goal, a, now, lifter, target) {
      var p = prescribe(e, recs, goal, a, now, lifter, target);
      return { exId: e.id, sets: p.sets, rest: api.restFor(goal, e.compound),
        note: target && target.note ? p.note + '. ' + target.note : p.note };
    }
    function replan(plan, all, records, goal, a, now, lifter, targets) {
      var byId = new Map(all.map(function (e) { return [e.id, e]; }));
      plan.items = plan.items.map(function (item, i) {
        var e = byId.get(item.exId);
        if (!e) return item;
        var p = planned(e, records.filter(function (r) { return r.exerciseId === e.id; }), goal, a, now, lifter,
          targets && targets[i]);
        return Object.assign({}, item, p);
      });
      return plan;
    }
    api.prescribe = prescribe;
    api.planned = planned;
    api.generate = function (all, records, goal, minutes, a, now, seed, swapOuts, lifter, sday, dayIndex) {
      var plan = originalGenerate.apply(api, arguments);
      return replan(plan, all, records, goal, a, now, lifter);
    };
    api.fromExercises = function (all, records, goal, a, now, lifter, targets) {
      var plan = originalFromExercises.apply(api, arguments);
      return replan(plan, all, records, goal, a, now, lifter, targets);
    };
    api.smartProgressionVersion = 1;
    return api;
  }
  var exported = { decide: decide, enhance: enhance };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else { root.LHProgression = exported; enhance(root.LH); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
