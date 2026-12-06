// Lift Hub web: training logic. Ported from the Android app (TrainingEngine.kt, Lifter.kt, LogMath.kt)
// so both apps give the same numbers. Pure functions: no DOM, no storage. Runs in the browser and in Node tests.
(function (root) {
  'use strict';
  var DAY = 86400000, HOUR = 3600000;
  var MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'];
  var GOALS = { STRENGTH: 'Strength', HYPERTROPHY: 'Muscle', GENERAL: 'General', CONDITIONING: 'Conditioning' };

  function round5(x) { return Math.round(x / 5) * 5; }
  function down5(x) { return Math.floor(x / 5 + 1e-9) * 5; }
  function fmt(v) { if (v == null) return ''; return v % 1 === 0 ? String(v) : v.toFixed(1); }

  // ---- Recovery: each recent set costs fatigue that fades to zero over 72 hours ----
  function recovery(records, now) {
    var f = {}; MUSCLES.forEach(function (m) { f[m] = 0; });
    records.forEach(function (r) {
      var h = (now - r.start) / HOUR;
      if (h < 0 || h >= 72) return;
      var d = 1 - h / 72;
      if (r.muscle in f) f[r.muscle] += 10 * d;
      (r.secondary || '').split(',').map(function (s) { return s.trim(); }).forEach(function (m) { if (m in f) f[m] += 5 * d; });
    });
    var out = {}; MUSCLES.forEach(function (m) { out[m] = Math.round(Math.max(0, Math.min(100, 100 - f[m]))); });
    return out;
  }

  function repRange(goal, compound) {
    switch (goal) {
      case 'STRENGTH': return compound ? [3, 5] : [6, 10];
      case 'HYPERTROPHY': return compound ? [6, 10] : [10, 15];
      case 'GENERAL': return compound ? [8, 12] : [12, 15];
      default: return compound ? [10, 15] : [12, 20];
    }
  }
  function setsFor(goal, compound) { return (goal === 'STRENGTH' || goal === 'HYPERTROPHY') ? (compound ? 4 : 3) : 3; }
  function restFor(goal, compound) {
    switch (goal) {
      case 'STRENGTH': return compound ? 180 : 90;
      case 'HYPERTROPHY': return compound ? 120 : 75;
      case 'GENERAL': return compound ? 90 : 60;
      default: return compound ? 60 : 45;
    }
  }
  function stylesFor(goal) { return { STRENGTH: 'PB', HYPERTROPHY: 'BP', GENERAL: 'FBC', CONDITIONING: 'CF' }[goal]; }
  function minutesFor(goal, compound) { return setsFor(goal, compound) * (40 + restFor(goal, compound)) / 60; }

  function isAvailable(e, a) { return e.gear.every(function (g) { return a.gear.indexOf(g) >= 0; }); }
  function capFor(e, a) {
    if (e.gear.indexOf('dumbbells') >= 0) return a.dbMax || null;
    if (e.gear.indexOf('kettlebells') >= 0) return a.kbMax || null;
    return null;
  }

  // ---- Strength standards (1RM x body weight), Nippard / Rippetoe mid-band ----
  var STD = {
    MALE: {
      BEGINNER: { BENCH: 0.60, SQUAT: 0.85, DEADLIFT: 1.10, PRESS: 0.40, ROW: 0.55 },
      NOVICE: { BENCH: 0.85, SQUAT: 1.15, DEADLIFT: 1.40, PRESS: 0.55, ROW: 0.75 },
      INTERMEDIATE: { BENCH: 1.25, SQUAT: 1.50, DEADLIFT: 1.85, PRESS: 0.75, ROW: 1.00 },
      ADVANCED: { BENCH: 1.75, SQUAT: 2.10, DEADLIFT: 2.60, PRESS: 1.00, ROW: 1.30 }
    },
    FEMALE: {
      BEGINNER: { BENCH: 0.30, SQUAT: 0.60, DEADLIFT: 0.75, PRESS: 0.20, ROW: 0.30 },
      NOVICE: { BENCH: 0.45, SQUAT: 0.90, DEADLIFT: 1.10, PRESS: 0.30, ROW: 0.45 },
      INTERMEDIATE: { BENCH: 0.65, SQUAT: 1.25, DEADLIFT: 1.50, PRESS: 0.45, ROW: 0.60 },
      ADVANCED: { BENCH: 0.90, SQUAT: 1.60, DEADLIFT: 2.00, PRESS: 0.60, ROW: 0.80 }
    }
  };
  var BIG = [['BENCH', 'Bench press'], ['SQUAT', 'Back squat'], ['DEADLIFT', 'Deadlift'], ['PRESS', 'Overhead press'], ['ROW', 'Barbell row']];
  var EXPERIENCE = [
    ['BEGINNER', 'Beginner', 'New to lifting or back after a long break'],
    ['NOVICE', 'Novice', 'Lifting a few months, still adding weight most weeks'],
    ['INTERMEDIATE', 'Intermediate', '1-3 years of steady training'],
    ['ADVANCED', 'Advanced', '3+ years, gains come slowly']
  ];
  var WORKING_SHARE = 0.65;
  var BASELINE = { BENCH: 0.45, SQUAT: 0.55, DEADLIFT: 0.65, PRESS: 0.30, ROW: 0.40 };

  function lifterComplete(l) { return !!(l && l.sex && l.exp && l.bw >= 70 && l.bw <= 500); }
  function lifterWho(l) {
    var lab = EXPERIENCE.filter(function (x) { return x[0] === l.exp; })[0][1].toLowerCase();
    return lab + ' ' + (l.sex === 'FEMALE' ? 'woman' : 'man') + ', ' + fmt(l.bw) + ' lb';
  }
  function oneRepMax(lift, bw, sex, exp) { return down5(bw * STD[sex][exp][lift]); }
  function workingWeight(lift, bw, sex, exp) { return down5(bw * STD[sex][exp][lift] * WORKING_SHARE); }
  function familyOf(e) {
    var p = e.pattern;
    if (['push_v', 'shoulder_iso', 'rear_delt'].indexOf(p) >= 0) return 'PRESS';
    if (['hinge', 'hip_thrust', 'knee_flex', 'olympic'].indexOf(p) >= 0) return 'DEADLIFT';
    if (['squat', 'lunge', 'squat_machine', 'knee_ext', 'thruster', 'calves'].indexOf(p) >= 0) return 'SQUAT';
    if (['pull_h', 'pull_v', 'curl'].indexOf(p) >= 0) return 'ROW';
    return 'BENCH';
  }

  /** Fraction of body weight for a novice man, or null when a guess makes no sense. */
  function ratio(e) {
    var primary = e.gear[0]; if (!primary) return null;
    var iso = !e.compound, p = e.pattern;
    switch (primary) {
      case 'barbell':
        if (p === 'olympic') return 0.35;
        if (p === 'thruster') return 0.25;
        if (e.gear.indexOf('landmine') >= 0) return 0.15;
        if (iso) return 0.2;
        if (p === 'hip_thrust') return 0.6;
        if (p === 'hinge') return e.name.indexOf('Romanian') >= 0 ? 0.5 : 0.65;
        if (p === 'squat') return 0.55;
        if (p === 'push_v') return 0.3;
        if (p === 'pull_h') return 0.4;
        return 0.45;
      case 'trap_bar': return 0.7;
      case 'ez_bar': return p === 'tri_ext' ? 0.15 : 0.2;
      case 'dumbbells':
        if (['shoulder_iso', 'rear_delt', 'chest_iso'].indexOf(p) >= 0) return 0.05;
        if (['curl', 'tri_ext'].indexOf(p) >= 0) return 0.07;
        if (p === 'push_v') return 0.12;
        if (p === 'pull_h') return 0.17;
        if (p === 'squat') return 0.2;
        if (p === 'lunge' || p === 'thruster') return 0.08;
        if (p === 'hinge') return 0.15;
        if (p === 'carry') return null;
        return 0.15;
      case 'kettlebells': return p === 'hinge' ? 0.2 : p === 'getup' ? 0.07 : 0.1;
      case 'leg_press': return 1.0;
      case 'lat_pulldown': return 0.45;
      case 'seated_row': return 0.4;
      case 'leg_ext_curl': return 0.3;
      case 'cable': return iso ? 0.15 : 0.3;
      case 'smith': case 'chest_press': return 0.4;
      default: return null;
    }
  }
  function perHand(e) {
    return (e.gear[0] === 'dumbbells' && e.pattern !== 'squat') || (e.gear[0] === 'kettlebells' && e.pattern !== 'hinge');
  }
  function guess(e, l) {
    if (!lifterComplete(l)) return null;
    var r = ratio(e); if (r == null) return null;
    var fam = familyOf(e);
    var scale = STD[l.sex][l.exp][fam] * WORKING_SHARE / BASELINE[fam];
    var w = down5(l.bw * r * scale);
    var b = loadedBar(e, 45);
    return Math.max(w, b && b.bar > 0 ? b.bar : 5);
  }

  // ---- Plates ----
  var PLATES = [45, 35, 25, 10, 5, 2.5];
  function loadedBar(e, barLb) {
    var g = e.gear;
    if (g.indexOf('trap_bar') >= 0) return { bar: 55, label: 'trap bar (assumed 55)' };
    if (g.indexOf('ez_bar') >= 0) return { bar: 25, label: 'EZ bar (assumed 25)' };
    if (g.indexOf('smith') >= 0) return { bar: 20, label: 'Smith bar (assumed 20)' };
    if (g.indexOf('leg_press') >= 0) return { bar: 0, label: 'sled, plates only' };
    if (g.indexOf('landmine') >= 0) return null;
    if (g.indexOf('barbell') >= 0) return { bar: barLb, label: fmt(barLb) + ' lb bar' };
    return null;
  }
  function plateLoad(target, bar) {
    var left = (target - bar) / 2, side = [];
    if (left > 0) PLATES.forEach(function (p) { while (left >= p - 1e-9) { side.push(p); left -= p; } });
    var actual = bar + 2 * side.reduce(function (a, b) { return a + b; }, 0);
    return { side: side, actual: actual, exact: Math.abs(actual - target) < 0.01, belowBar: target < bar - 0.01 };
  }
  function describePlates(side) {
    var groups = [];
    side.forEach(function (p) { var g = groups[groups.length - 1]; if (g && g[0] === p) g[1]++; else groups.push([p, 1]); });
    return groups.map(function (g) { return fmt(g[0]) + (g[1] > 1 ? ' x' + g[1] : ''); }).join(' + ');
  }
  function plateLine(e, w, barLb) {
    if (!w || w <= 0) return null;
    var b = loadedBar(e, barLb); if (!b) return null;
    var l = plateLoad(w, b.bar);
    if (l.belowBar) return 'Lighter than the ' + b.label;
    if (!l.side.length) return 'Empty bar (' + b.label + ')';
    return 'Per side: ' + describePlates(l.side) + ' (' + b.label + ')' + (l.exact ? '' : ', makes ' + fmt(l.actual));
  }

  // ---- Warm-ups ----
  function warmupPlan(top, bar) {
    if (!(top > 0)) return [];
    var barbell = bar != null && bar > 0;
    var raw = barbell
      ? [{ w: bar, r: 10 }].concat([[0.4, 5], [0.6, 3], [0.8, 2]].map(function (x) { return { w: down5(top * x[0]), r: x[1] }; }))
      : [[0.5, 8], [0.75, 4]].map(function (x) { return { w: down5(top * x[0]), r: x[1] }; });
    var out = [];
    raw.forEach(function (s) {
      if (s.w <= 0) return;
      if (barbell && s.w < bar - 1e-9) return;
      if (s.w > top - 5 + 1e-9) return;
      var last = out[out.length - 1];
      if (last && s.w < last.w + 10 - 1e-9) return;
      out.push(s);
    });
    return out;
  }
  function warmupsFor(e, top, barLb) {
    if (ratio(e) == null) return [];
    var b = loadedBar(e, barLb);
    return warmupPlan(top, b ? b.bar : null);
  }

  // ---- Progression (double progression, deload-aware) ----
  function prescribe(e, history, goal, a, now, lifter) {
    var range = repRange(goal, e.compound), n = setsFor(goal, e.compound), loaded = e.gear.length > 0;
    var bySession = {};
    history.forEach(function (r) { (bySession[r.workoutId] = bySession[r.workoutId] || []).push(r); });
    var sessions = Object.keys(bySession).map(function (k) { return bySession[k]; })
      .sort(function (x, y) { return x[0].start - y[0].start; });
    var mid = Math.floor((range[0] + range[1]) / 2);
    var neverLoaded = loaded && !history.some(function (r) { return (r.w || 0) > 0; });
    function rep(w, r) { var s = []; for (var i = 0; i < n; i++) s.push({ w: w, r: r }); return s; }

    if (!sessions.length || neverLoaded) {
      if (!loaded) return { sets: rep(null, mid), note: 'New exercise' };
      var g = guess(e, lifter);
      if (g != null) {
        var cap = capFor(e, a), w0 = cap ? Math.min(g, cap) : g;
        return { sets: rep(w0, mid), note: 'Suggested start' + (perHand(e) ? ' each hand' : '') + ' for a ' + lifterWho(lifter) + '. Too easy? Add weight next set.' };
      }
      return {
        sets: rep(null, mid),
        note: ratio(e) != null && !lifterComplete(lifter)
          ? 'New: pick a weight for ' + mid + ' clean reps (set your lifter profile for a suggestion)'
          : 'New: pick a weight you can do for ' + mid + ' clean reps'
      };
    }
    function maxW(s) { return Math.max.apply(null, s.map(function (r) { return r.w || 0; })); }
    var newest = sessions[sessions.length - 1], last = newest;
    if (sessions.length >= 2) {
      var prev = sessions[sessions.length - 2], nw = maxW(newest), pw = maxW(prev);
      if (nw > 0 && nw <= pw * 0.91) last = prev;
    }
    var lastW = maxW(last);
    var working = last.filter(function (r) { return (r.w || 0) >= lastW - 0.01; });
    var reps = working.map(function (r) { return r.reps || 0; });
    var minR = Math.min.apply(null, reps), maxR = Math.max.apply(null, reps);
    var days = (now - newest[0].start) / DAY;
    var allEasy = working.every(function (r) { return (r.rpe == null ? 10 : r.rpe) <= 7; });
    if (!loaded || lastW <= 0) {
      return { sets: rep(null, days >= 21 ? range[0] : Math.max(range[0], maxR + 1)), note: 'Beat last time: ' + maxR + ' reps' };
    }
    var prevMissed = false;
    if (sessions.length >= 2) {
      var p = sessions[sessions.length - 2], pwm = maxW(p);
      prevMissed = Math.min.apply(null, p.filter(function (r) { return (r.w || 0) >= pwm - 0.01; }).map(function (r) { return r.reps || 0; })) < range[0];
    }
    var w, r, note, inc = e.lower ? 10 : 5;
    if (days >= 21) { w = round5(lastW * 0.9); r = range[0]; note = 'Back from a break: 90% of last weight'; }
    else if (minR >= range[1] && !working.some(function (x) { return (x.rpe || 0) > 9; })) { w = lastW + inc; r = range[0]; note = 'Hit the top of the range: +' + inc + ' lb'; }
    else if (allEasy && minR >= Math.floor((range[0] + range[1]) / 2)) { w = lastW + inc; r = range[0]; note = 'Felt easy last time: +' + inc + ' lb'; }
    else if (minR < range[0] && prevMissed) { w = round5(lastW * 0.9); r = range[0]; note = 'Missed reps twice: back off 10%'; }
    else { w = lastW; r = Math.min(range[1], Math.max(range[0], minR + 1)); note = 'Same weight, go for ' + r + ' reps'; }
    var c = capFor(e, a);
    if (c && w > c) { w = c; note += ' (capped at your ' + fmt(c) + ' lb max)'; }
    return { sets: rep(w, r), note: note };
  }

  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function planned(e, recs, goal, a, now, lifter) {
    var p = prescribe(e, recs, goal, a, now, lifter);
    return { exId: e.id, sets: p.sets, rest: restFor(goal, e.compound), note: p.note };
  }

  /** Compound lifts first, then accessories, for the freshest muscles, with your gear, inside the time budget. */
  function generate(all, records, goal, minutes, a, now, seed, swapOuts, lifter) {
    swapOuts = swapOuts || {};
    var rec = recovery(records, now), done = {};
    records.forEach(function (r) { done[r.exerciseId] = true; });
    var styles = stylesFor(goal);
    var pool = all.filter(function (e) {
      return !e.excluded && e.pattern && isAvailable(e, a) && e.styles.split('').some(function (c) { return styles.indexOf(c) >= 0; });
    });
    var rand = rng(seed == null ? now : seed), jitter = {};
    pool.forEach(function (e) { jitter[e.id] = Math.floor(rand() * 15); });
    function fresh(e) { return rec[e.muscle] == null ? 100 : rec[e.muscle]; }
    function score(e) { return fresh(e) + (e.favorite ? 15 : 0) + (done[e.id] ? 5 : 0) + jitter[e.id] - Math.min(40, (swapOuts[e.id] || 0) * 10); }
    var chosen = [], mins = 0, maxC = goal === 'CONDITIONING' ? 5 : 2;
    pool.filter(function (e) { return e.compound && fresh(e) >= 40; }).sort(function (x, y) { return score(y) - score(x); }).forEach(function (e) {
      if (chosen.length >= maxC) return;
      if (chosen.some(function (c) { return c.pattern === e.pattern || c.muscle === e.muscle; })) return;
      var m = minutesFor(goal, true);
      if (chosen.length && mins + m > minutes) return;
      chosen.push(e); mins += m;
    });
    pool.filter(function (e) { return chosen.indexOf(e) < 0 && fresh(e) >= 50; }).sort(function (x, y) { return score(y) - score(x); }).forEach(function (e) {
      if (chosen.length >= 8) return;
      if (chosen.some(function (c) { return c.pattern === e.pattern; })) return;
      var m = minutesFor(goal, e.compound);
      if (mins + m > minutes) return;
      chosen.push(e); mins += m;
    });
    return {
      goal: goal, minutes: Math.round(mins),
      items: chosen.map(function (e) { return planned(e, records.filter(function (r) { return r.exerciseId === e.id; }), goal, a, now, lifter); })
    };
  }

  function swapOptions(plan, index, all, a) {
    var byId = {}; all.forEach(function (e) { byId[e.id] = e; });
    var cur = byId[plan.items[index].exId], used = plan.items.map(function (i) { return i.exId; });
    return all.filter(function (e) { return !e.excluded && used.indexOf(e.id) < 0 && isAvailable(e, a) && e.muscle === cur.muscle; })
      .sort(function (x, y) { return ((y.pattern === cur.pattern ? 10 : 0) + (y.favorite ? 5 : 0)) - ((x.pattern === cur.pattern ? 10 : 0) + (x.favorite ? 5 : 0)); });
  }

  function epley(w, reps) { return w > 0 && reps >= 1 && reps <= 10 ? w * (1 + reps / 30) : null; }

  function personalRecords(records, byId) {
    var g = {};
    records.forEach(function (r) { (g[r.exerciseId] = g[r.exerciseId] || []).push(r); });
    return Object.keys(g).map(function (id) {
      var l = g[id], heavy = Math.max.apply(null, l.map(function (r) { return r.w || 0; }));
      if (heavy <= 0) return null;
      var e1 = l.map(function (r) { return epley(r.w || 0, r.reps || 0); }).filter(function (x) { return x != null; });
      return { exerciseId: +id, name: byId[id] ? byId[id].name : '?', heaviest: heavy, e1rm: e1.length ? Math.max.apply(null, e1) : null };
    }).filter(Boolean).sort(function (a, b) { return b.heaviest - a.heaviest; });
  }

  // ---- XP / level (simplified from the Android hero): 10 XP a set + 1 per 50 lb moved, capped 600 per muscle per week ----
  function xpForLevel(level) { return 100 + 140 * Math.max(0, level - 1); }
  function xpTotal(records) {
    var buckets = {};
    records.forEach(function (r) {
      var wk = Math.floor(r.start / (7 * DAY)), k = wk + '|' + r.muscle;
      buckets[k] = Math.min(600, (buckets[k] || 0) + 10 + Math.round((r.w || 0) * (r.reps || 0) / 50));
    });
    return Object.keys(buckets).reduce(function (s, k) { return s + buckets[k]; }, 0);
  }
  function levelFrom(xp) {
    var lvl = 1, rem = xp;
    while (rem >= xpForLevel(lvl)) { rem -= xpForLevel(lvl); lvl++; }
    return { level: lvl, into: rem, need: xpForLevel(lvl) };
  }
  var RANKS = [[1, 'Recruit'], [5, 'Private'], [10, 'Specialist'], [15, 'Corporal'], [20, 'Sergeant'], [25, 'Staff Sergeant'],
    [30, 'Sergeant First Class'], [35, 'Master Sergeant'], [40, 'First Sergeant'], [45, 'Sergeant Major'], [50, 'Command Sergeant Major']];
  function rankFor(level) { var r = RANKS[0][1]; RANKS.forEach(function (x) { if (level >= x[0]) r = x[1]; }); return r; }

  // ---- Set math ----
  function volume(sets) { return sets.filter(function (s) { return s.done && !s.warm; }).reduce(function (a, s) { return a + (s.w || 0) * (s.r || 0); }, 0); }
  function effortLabel(rpe) { if (rpe == null) return null; return rpe <= 7 ? 'Easy' : rpe <= 8.5 ? 'Good' : 'Hard'; }
  function nextEffort(rpe) { var l = effortLabel(rpe); return l == null ? 8 : l === 'Easy' ? 8 : l === 'Good' ? 9.5 : 6.5; }

  var api = {
    MUSCLES: MUSCLES, GOALS: GOALS, BIG: BIG, EXPERIENCE: EXPERIENCE, fmt: fmt,
    recovery: recovery, repRange: repRange, restFor: restFor, prescribe: prescribe, generate: generate, swapOptions: swapOptions,
    planned: planned, isAvailable: isAvailable, capFor: capFor,
    lifterComplete: lifterComplete, oneRepMax: oneRepMax, workingWeight: workingWeight, ratio: ratio, guess: guess, perHand: perHand,
    loadedBar: loadedBar, plateLoad: plateLoad, plateLine: plateLine, warmupPlan: warmupPlan, warmupsFor: warmupsFor,
    epley: epley, personalRecords: personalRecords, xpTotal: xpTotal, levelFrom: levelFrom, xpForLevel: xpForLevel, rankFor: rankFor,
    volume: volume, effortLabel: effortLabel, nextEffort: nextEffort
  };
  if (typeof module !== 'undefined') module.exports = api; else root.LH = api;
})(this);
