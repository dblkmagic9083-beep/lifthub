// Data-integrity and final-plan policies. No network, packages, or medical claims.
(function (root) {
  'use strict';
  function object(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function finite(x) { return typeof x === 'number' && Number.isFinite(x); }
  function requireValue(ok, message) { if (!ok) throw new Error(message); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function uniqueName(name, routines, replaceId, replaceNamed) {
    var clean = String(name || '').trim().slice(0, 60);
    requireValue(clean.length > 0, 'Enter a routine name.');
    if (replaceNamed) return clean;
    function used(n) { return routines.some(function (r) { return r.id !== replaceId && r.name.toLowerCase() === n.toLowerCase(); }); }
    var result = clean, n = 2;
    while (used(result)) { var suffix = ' (' + n++ + ')'; result = clean.slice(0, 60 - suffix.length) + suffix; }
    return result;
  }
  function validateTimer(t, exercises) {
    if (t == null) return null;
    requireValue(object(t), 'Invalid timed workout.');
    var ids = new Set(exercises.map(function (e) { return e.id; }));
    requireValue(['setup', 'run', 'done', 'result', 'results'].indexOf(t.stage) >= 0, 'Invalid timer stage.');
    requireValue(['TABATA', 'EMOM', 'AMRAP', 'INTERVALS'].indexOf(t.format) >= 0, 'Invalid timer format.');
    requireValue(Array.isArray(t.ex) && t.ex.every(function (id) { return ids.has(id); }), 'Unknown timer exercise.');
    ['work', 'rest', 'rounds', 'minutes', 'amrap'].forEach(function (k) {
      requireValue(finite(t[k]) && t[k] >= 0, 'Invalid timer ' + k + '.');
    });
    requireValue(t.minutes >= 1 && t.minutes <= 60 && t.work >= 5 && t.work <= 600 && t.rest <= 600 && t.rounds >= 1 && t.rounds <= 100, 'Timer settings out of range.');
    if (t.stage !== 'setup') {
      requireValue(finite(t.start) && t.start > 0 && finite(t.pausedTotal) && t.pausedTotal >= 0, 'Invalid timer clock.');
      requireValue(finite(t.paused) && t.paused >= 0, 'Invalid timer pause.');
      requireValue(Array.isArray(t.ph) && t.ph.length > 0 && t.ph.every(function (p) { return object(p) && finite(p.sec) && p.sec > 0 && typeof p.label === 'string'; }), 'Invalid timer phases.');
    }
    requireValue(object(t.res), 'Invalid timer results.');
    Object.keys(t.res).forEach(function (k) {
      var v = t.res[k]; requireValue(ids.has(+k) && object(v), 'Invalid timer result.');
      ['r', 'w'].forEach(function (p) { if (v[p] != null) requireValue(finite(v[p]) && v[p] >= 0, 'Invalid timer result value.'); });
    });
    return clone(t);
  }
  function backup(envelope, defaults, exercises) {
    requireValue(object(envelope) && envelope.app === 'lifthub-web' && envelope.version === 1, 'Unsupported backup type or version.');
    var d = envelope.data, ids = new Set(exercises.map(function (e) { return e.id; }));
    requireValue(object(d) && d.v === 1 && object(d.settings) && Array.isArray(d.workouts), 'Incomplete backup.');
    var st = d.settings;
    requireValue(['STRENGTH', 'HYPERTROPHY', 'GENERAL', 'CONDITIONING'].includes(st.goal), 'Invalid training goal.');
    requireValue(finite(st.minutes) && st.minutes >= 20 && st.minutes <= 120 && Array.isArray(st.gear) && st.gear.every(function (g) { return typeof g === 'string'; }), 'Invalid equipment or duration settings.');
    var known = defaults();
    Object.keys(known).forEach(function (k) { if (d[k] === undefined) d[k] = clone(known[k]); });
    Object.keys(known.settings).forEach(function (k) { if (st[k] === undefined) st[k] = clone(known.settings[k]); });
    requireValue(typeof st.name === 'string' && typeof st.autoDeload === 'boolean' && finite(st.cycleStart) && st.cycleStart >= 0, 'Invalid preferences.');
    ['dbMax', 'kbMax', 'bar'].forEach(function (k) { requireValue(finite(st[k]) && st[k] >= 0, 'Invalid weight setting.'); });
    requireValue(object(st.lifter), 'Invalid lifter profile.');
    requireValue(st.lifter.sex == null || ['MALE', 'FEMALE'].includes(st.lifter.sex), 'Invalid lifter sex.');
    requireValue(st.lifter.exp == null || ['BEGINNER', 'NOVICE', 'INTERMEDIATE', 'ADVANCED', 'ELITE'].includes(st.lifter.exp), 'Invalid experience.');
    ['bw', 'heightIn'].forEach(function (k) { if (st.lifter[k] != null) requireValue(finite(st.lifter[k]) && st.lifter[k] > 0, 'Invalid lifter measurements.'); });
    requireValue(['AUTO', 'FULL_BODY', 'UPPER_LOWER', 'PPL'].includes(st.split) && Number.isInteger(st.splitDay) && st.splitDay >= 0, 'Invalid split.');
    function target(t) { ['sets', 'reps'].forEach(function (k) { requireValue(Number.isInteger(t[k]) && t[k] >= 0 && t[k] <= 10000, 'Invalid routine target.'); }); requireValue(typeof t.note === 'string', 'Invalid routine note.'); }
    function sets(a) {
      requireValue(Array.isArray(a), 'Missing workout sets.');
      a.forEach(function (s) {
        requireValue(object(s) && typeof s.done === 'boolean' && (s.warm == null || typeof s.warm === 'boolean'), 'Invalid set flags.');
        requireValue(s.w == null || finite(s.w) && s.w >= 0, 'Invalid set weight.');
        requireValue(s.r == null || Number.isInteger(s.r) && s.r >= 0, 'Invalid repetitions.');
        requireValue(!s.done || s.r > 0, 'Completed set needs repetitions.');
        requireValue(s.rpe == null || finite(s.rpe) && s.rpe >= 0 && s.rpe <= 10, 'Invalid effort.');
      });
    }
    function workout(w, active) {
      requireValue(object(w) && finite(w.id) && finite(w.start) && w.start > 0, 'Invalid workout identity.');
      requireValue(active ? w.end == null : finite(w.end) && w.end >= w.start, 'Invalid workout timestamps.');
      requireValue(Array.isArray(w.items), 'Missing exercise list.');
      w.items.forEach(function (i) { requireValue(object(i) && ids.has(i.exId), 'Unknown workout exercise.'); sets(i.sets); });
    }
    var seen = new Set();
    d.workouts.forEach(function (w) { workout(w, false); requireValue(!seen.has(w.id), 'Duplicate workout ID.'); seen.add(w.id); });
    if (d.active != null) { workout(d.active, true); requireValue(!seen.has(d.active.id), 'Active workout duplicates history.'); }
    requireValue(Array.isArray(d.routines), 'Invalid routines.');
    seen.clear();
    d.routines.forEach(function (r) {
      requireValue(object(r) && finite(r.id) && !seen.has(r.id) && typeof r.name === 'string' && r.name.trim().length > 0 && Array.isArray(r.items), 'Invalid routine.'); seen.add(r.id);
      r.items.forEach(function (i) { requireValue(object(i) && ids.has(i.exId), 'Unknown routine exercise.'); target(i); });
    });
    ['notes', 'locks', 'swapOuts'].forEach(function (k) { requireValue(object(d[k]), 'Invalid ' + k + '.'); });
    Object.keys(d.notes).forEach(function (k) { requireValue(typeof d.notes[k] === 'string', 'Invalid setup note.'); });
    Object.keys(d.locks).forEach(function (k) { requireValue(Array.isArray(d.locks[k]) && d.locks[k].every(function (id) { return ids.has(id); }), 'Invalid locked routine.'); });
    Object.keys(d.swapOuts).forEach(function (k) { requireValue(Number.isInteger(d.swapOuts[k]) && d.swapOuts[k] >= 0, 'Invalid swap history.'); });
    ['measures', 'weighIns'].forEach(function (k) {
      requireValue(Array.isArray(d[k]), 'Invalid body log.');
      d[k].forEach(function (x) { requireValue(object(x) && /^\d{4}-\d{2}-\d{2}$/.test(x.day) && Number.isFinite(new Date(x.day + 'T12:00:00').getTime()), 'Invalid body-log date.'); requireValue(finite(k === 'measures' ? x.v : x.lb) && (k === 'measures' ? x.v : x.lb) > 0, 'Invalid body-log value.'); if (k === 'measures') requireValue(typeof x.kind === 'string', 'Invalid measurement kind.'); });
    });
    requireValue(Array.isArray(d.earnedAchievements) && d.earnedAchievements.every(function (x) { return typeof x === 'string' && x.length <= 120; }), 'Invalid achievement history.');
    d.timerState = validateTimer(d.timerState, exercises);
    // Plans are derived caches, not training history. Rebuild using current policies.
    d.plan = null; d.restEnd = 0;
    return d;
  }
  function minutes(plan) { return Math.round(plan.items.reduce(function (n, i) { return n + i.sets.length * (40 + i.rest) / 60; }, 0)); }
  function credit(e) {
    var m = {}; m[e.muscle] = 1;
    String(e.secondary || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) { if (x !== e.muscle) m[x] = 0.5; });
    return m;
  }
  function finish(plan, byId) {
    if (plan._fixed || !plan._limits) { plan.minutes = minutes(plan); return plan; }
    var used = {}, seconds = 0, policy = plan._limits;
    plan.items = plan.items.map(function (item) {
      var e = byId[item.exId]; if (!e) return null;
      var credits = credit(e), cost = 40 + item.rest, keep = [];
      item.sets.forEach(function (set) {
        var fits = (!policy.budget || seconds + cost <= policy.budget * 60 + 0.00001) && Object.keys(credits).every(function (m) {
          return (used[m] || 0) + credits[m] <= policy.cap + 0.00001 &&
            ((policy.weekly || {})[m] || 0) + (used[m] || 0) + credits[m] <= 20 + 0.00001;
        });
        if (!fits) return;
        keep.push(set); seconds += cost;
        Object.keys(credits).forEach(function (m) { used[m] = (used[m] || 0) + credits[m]; });
      });
      if (!keep.length) return null;
      var reduced = keep.length < item.sets.length;
      return Object.assign({}, item, { sets: keep, note: item.note + (reduced ? ' Work reduced to fit session, weekly or time limits.' : '') });
    }).filter(Boolean);
    plan.minutes = minutes(plan); return plan;
  }
  function install(api, exercises) {
    if (api.integrityVersion === 1) return api;
    var generate = api.generate, from = api.fromExercises, planned = api.planned, cycle = api.applyCycle;
    function lookup(all) { var by = {}; all.forEach(function (e) { by[e.id] = e; }); return by; }
    api.planned = function (e, records, goal, a, now, lifter, target) {
      var p = planned.apply(api, arguments); p.target = target ? clone(target) : null; return p;
    };
    api.generate = function (all, records, goal, budget, a, now, seed, swaps, lifter, day, dayIndex) {
      var p = generate.apply(api, arguments);
      p._limits = { weekly: api.weeklySets(records, now), cap: !day || day.muscles.length >= 7 ? 5 : 8, budget: budget };
      p._fixed = false; return finish(p, lookup(all));
    };
    api.fromExercises = function (all, records, goal, a, now, lifter, targets) {
      var p = from.apply(api, arguments);
      p.items.forEach(function (i, n) { i.target = targets && targets[n] ? clone(targets[n]) : null; });
      p._fixed = api.isFixedProgram(targets || []);
      p._limits = { weekly: api.weeklySets(records, now), cap: new Set(all.map(function (e) { return e.muscle; })).size >= 7 ? 5 : 8, budget: null };
      return finish(p, lookup(all));
    };
    api.applyCycle = function (p, week, byId) {
      if (p._fixed) { p.minutes = minutes(p); return p; }
      if (!p._baseItems) p._baseItems = clone(p.items);
      p.items = clone(p._baseItems); p._cycleWeek = week;
      p.minutes = minutes(p);
      var result = cycle(p, week, byId); return finish(result, byId);
    };
    // Use public, enhanced methods. Never close over the old fromExercises implementation.
    api.routinePlan = function (list, records, goal, a, now, lifter, targets, week, byId) {
      var p = api.fromExercises(list, records, goal, a, now, lifter, targets);
      return p._fixed ? p : api.applyCycle(p, week, byId);
    };
    api.integrityVersion = 1; return api;
  }
  function replacePlan(api, plan, index, e, records, goal, a, now, lifter, byId) {
    var old = plan.items[index]; if (!old) return plan;
    var target = old.target || (plan._fixed ? { sets: old.sets.length, reps: old.sets[0].r, note: '' } : null);
    var next = api.planned(e, records.filter(function (r) { return r.exerciseId === e.id; }), goal, a, now, lifter, target);
    // Rebuild cycle from base targets once, not from already increased/decreased sets.
    var base = plan._baseItems ? clone(plan._baseItems) : clone(plan.items);
    var baseIndex = base.findIndex(function (i) { return i.exId === old.exId; });
    if (baseIndex < 0) baseIndex = index;
    base[baseIndex] = next; plan.items = base; plan._baseItems = clone(base);
    return plan._fixed ? finish(plan, byId) : api.applyCycle(plan, plan._cycleWeek || 0, byId);
  }
  var api = { backup: backup, validateTimer: validateTimer, uniqueName: uniqueName, install: install, replacePlan: replacePlan, finish: finish };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.LHIntegrity = api; install(root.LH, root.LH_SEED.exercises); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
