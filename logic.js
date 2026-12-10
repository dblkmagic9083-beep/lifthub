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
  // Lifts the general rules would load wrong (same table as the Android app's StartingWeight.NAMED).
  var NAMED = {"Pause Squat": 0.45, "Good Morning": 0.3, "Push Press": 0.35, "Barbell Lunge": 0.3, "Barbell Shrug": 0.5, "Hang Power Clean": 0.3, "Landmine Row": 0.25, "Arnold Press": 0.1, "Dumbbell Pullover": 0.12, "Incline Dumbbell Curl": 0.05, "Concentration Curl": 0.05, "Dumbbell Skull Crusher": 0.05, "Dumbbell Kickback": 0.04, "Dumbbell Front Raise": 0.04, "Dumbbell Shrug": 0.25, "Single-Leg Romanian Deadlift": 0.1, "Dumbbell Snatch": 0.12, "Dumbbell Floor Press": 0.15, "Renegade Row": 0.08, "Zottman Curl": 0.05, "Cable Lateral Raise": 0.05, "Low-to-High Cable Fly": 0.1, "Cable Glute Kickback": 0.07, "Pallof Press": 0.1, "Cable Crunch": 0.25, "Single-Arm Cable Row": 0.2, "Smith Machine Shoulder Press": 0.25, "Leg Press Calf Raise": 0.7, "Single-Leg Leg Press": 0.45, "Wide-Grip Seated Row": 0.35, "Incline Machine Press": 0.35, "EZ Bar Preacher Curl": 0.15, "EZ Bar Reverse Curl": 0.12, "Kettlebell Single-Arm Row": 0.15, "Kettlebell Windmill": 0.06};
  function ratio(e) {
    var primary = e.gear[0]; if (!primary) return null;
    if (NAMED[e.name] != null) return NAMED[e.name];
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
  // target = { sets, reps } from a routine/program (straight sets; all reps done -> weight goes up). 0/missing = goal default.
  function prescribe(e, history, goal, a, now, lifter, target) {
    var range = target && target.reps > 0 ? [target.reps, target.reps] : repRange(goal, e.compound);
    var n = target && target.sets > 0 ? target.sets : setsFor(goal, e.compound), loaded = e.gear.length > 0;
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

  function planned(e, recs, goal, a, now, lifter, target) {
    var p = prescribe(e, recs, goal, a, now, lifter, target);
    var note = target && target.note ? p.note + '. ' + target.note : p.note;
    return { exId: e.id, sets: p.sets, rest: restFor(goal, e.compound), note: note };
  }

  // ---- Training splits (Splits.kt) ----
  var SLOT = {
    SQUAT: ['squat', 'squat_machine'], HINGE: ['hinge', 'hip_thrust'], SINGLE_LEG: ['lunge', 'squat_machine', 'squat'],
    PUSH_H: ['push_h', 'push_incline', 'dip'], PUSH_V: ['push_v'], PULL_V: ['pull_v'], PULL_H: ['pull_h']
  };
  var UPPER = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'], LOWER = ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'];
  function day(name, muscles, slots) { return { name: name, muscles: muscles, slots: slots }; }
  var SPLITS = {
    AUTO: { label: 'Auto', blurb: 'Trains whatever muscles are most recovered', days: [] },
    FULL_BODY: { label: 'Full Body', blurb: '3 days a week, every muscle each day (A / B / C)', days: [
      day('Full Body A', MUSCLES, [SLOT.SQUAT, SLOT.PUSH_H, SLOT.PULL_V]),
      day('Full Body B', MUSCLES, [SLOT.HINGE, SLOT.PUSH_V, SLOT.PULL_H]),
      day('Full Body C', MUSCLES, [SLOT.SINGLE_LEG, SLOT.PUSH_H, SLOT.PULL_H])] },
    UPPER_LOWER: { label: 'Upper / Lower', blurb: '4 days a week, alternating upper and lower body', days: [
      day('Upper A', UPPER, [SLOT.PUSH_H, SLOT.PULL_V, SLOT.PUSH_V]), day('Lower A', LOWER, [SLOT.SQUAT, SLOT.HINGE]),
      day('Upper B', UPPER, [SLOT.PUSH_V, SLOT.PULL_H, SLOT.PUSH_H]), day('Lower B', LOWER, [SLOT.HINGE, SLOT.SINGLE_LEG])] },
    PPL: { label: 'Push / Pull / Legs', blurb: '3 or 6 days a week: chest-shoulders-triceps, back-biceps, legs', days: [
      day('Push', ['Chest', 'Shoulders', 'Triceps'], [SLOT.PUSH_H, SLOT.PUSH_V]),
      day('Pull', ['Back', 'Biceps'], [SLOT.PULL_V, SLOT.PULL_H]),
      day('Legs', LOWER, [SLOT.SQUAT, SLOT.HINGE])] }
  };
  function mod(a, n) { return ((a % n) + n) % n; }
  function splitDay(key, index) { var d = (SPLITS[key] || SPLITS.AUTO).days; return d.length ? d[mod(index, d.length)] : null; }
  function routineName(key, d) { return SPLITS[key].label + ': ' + d.name; }

  /**
   * Compound lifts first, then accessories, for the freshest muscles, with your gear, inside the time budget.
   * With a split day: only that day's muscles, its big-lift slots filled first, every muscle of the day covered.
   */
  /** Lower rank = earlier in the session (same rule as TrainingEngine.sessionRank on Android). */
  function sessionRank(e) {
    if (e.pattern === 'olympic' || e.pattern === 'thruster' || e.pattern === 'burpee') return 0;
    if (e.compound) return 1;
    if (e.muscle === 'Core') return 3;
    return 2;
  }

  function generate(all, records, goal, minutes, a, now, seed, swapOuts, lifter, sday, dayIndex) {
    swapOuts = swapOuts || {};
    var rec = recovery(records, now), done = {};
    // Evidence-based steering (SCIENCE.rules): weekly sets, 2x frequency, joint spacing, per-session cap.
    var wkSets = weeklySets(records, now), wkFreq = weeklyFrequency(records, now);
    var blocked = recentHeavyPatterns(records, all, now);
    var cap = !sday || sday.muscles.length >= 7 ? SCIENCE.SESSION_CAP : SCIENCE.SESSION_CAP_SPLIT, sess = {};
    function volumeBonus(e) { return ((wkSets[e.muscle] || 0) < SCIENCE.SETS_MIN ? 20 : 0) + ((wkFreq[e.muscle] || 0) < SCIENCE.FREQ ? 15 : 0); }
    function allowed(e) { return (wkSets[e.muscle] || 0) < SCIENCE.SETS_MAX && blocked.indexOf(e.pattern) < 0; }
    function fitsSession(e) { var h = sess[e.muscle] || 0; return h === 0 || h + setsFor(goal, e.compound) <= cap; }
    function take(e) { sess[e.muscle] = (sess[e.muscle] || 0) + setsFor(goal, e.compound); }
    records.forEach(function (r) { done[r.exerciseId] = true; });
    var styles = stylesFor(goal);
    var pool = all.filter(function (e) {
      return !e.excluded && e.pattern && isAvailable(e, a) && e.styles.split('').some(function (c) { return styles.indexOf(c) >= 0; }) &&
        (!sday || sday.muscles.indexOf(e.muscle) >= 0);
    });
    var rand = rng(seed == null ? now : seed), jitter = {};
    pool.forEach(function (e) { jitter[e.id] = Math.floor(rand() * 15); });
    function fresh(e) { return rec[e.muscle] == null ? 100 : rec[e.muscle]; }
    function score(e) { return fresh(e) + volumeBonus(e) + (e.favorite ? 15 : 0) + (done[e.id] ? 5 : 0) + jitter[e.id] - Math.min(40, (swapOuts[e.id] || 0) * 10); }
    function best(list, extra) {
      var b = null, bs = -1e9;
      list.forEach(function (e) { var v = score(e) + (extra ? extra(e) : 0); if (v > bs) { bs = v; b = e; } });
      return b;
    }
    var chosen = [], mins = 0;
    var minC = sday ? 15 : 40, minA = sday ? 25 : 50;
    function has(e) { return chosen.indexOf(e) >= 0; }
    if (!sday) {
      var maxC = goal === 'CONDITIONING' ? 5 : 2, stop = false;
      pool.filter(function (e) { return e.compound && fresh(e) >= minC && allowed(e); }).sort(function (x, y) { return score(y) - score(x); }).forEach(function (e) {
        if (stop || chosen.length >= maxC) return;
        if (chosen.some(function (c) { return c.pattern === e.pattern || c.muscle === e.muscle; })) return;
        var m = minutesFor(goal, true);
        if (chosen.length && mins + m > minutes) { stop = true; return; }
        chosen.push(e); mins += m; take(e);
      });
    } else {
      var comps = pool.filter(function (e) { return e.compound && fresh(e) >= minC && allowed(e); }), full = false;
      sday.slots.forEach(function (slot) {
        if (full) return;
        var e = best(comps.filter(function (x) { return !has(x) && slot.indexOf(x.pattern) >= 0 && !chosen.some(function (c) { return c.pattern === x.pattern; }); }));
        if (!e) return;
        var m = minutesFor(goal, true);
        if (chosen.length && mins + m > minutes) { full = true; return; }
        chosen.push(e); mins += m; take(e);
      });
      while (!full && chosen.length < sday.slots.length) {
        var f = best(comps.filter(function (x) { return !has(x) && !chosen.some(function (c) { return c.pattern === x.pattern || c.muscle === x.muscle; }); }));
        if (!f) break;
        var m2 = minutesFor(goal, true);
        if (chosen.length && mins + m2 > minutes) break;
        chosen.push(f); mins += m2; take(f);
      }
    }
    var cand = pool.filter(function (e) { return !has(e) && fresh(e) >= minA && allowed(e); });
    while (chosen.length < 8) {
      var covered = chosen.map(function (c) { return c.muscle; });
      var e2 = best(cand.filter(function (c) { return !chosen.some(function (x) { return x.pattern === c.pattern; }) && fitsSession(c) && mins + minutesFor(goal, c.compound) <= minutes; }),
        function (c) { return sday && covered.indexOf(c.muscle) < 0 ? 25 : 0; });
      if (!e2) break;
      chosen.push(e2); mins += minutesFor(goal, e2.compound); take(e2); cand.splice(cand.indexOf(e2), 1);
    }
    // Order by demand: explosive first (fresh CNS), then compounds, isolation, core last. Ties keep slot order.
    var ordered = chosen.map(function (e, i) { return { e: e, i: i }; }).sort(function (x, y) {
      return sessionRank(x.e) - sessionRank(y.e) || x.i - y.i;
    }).map(function (x) { return x.e; });
    return {
      goal: goal, minutes: Math.round(mins), dayName: sday ? sday.name : null, splitDay: sday ? dayIndex : -1, locked: false,
      items: ordered.map(function (e) { return planned(e, records.filter(function (r) { return r.exerciseId === e.id; }), goal, a, now, lifter); })
    };
  }

  /** A plan from a fixed list (locked split day): fresh weights from your history. */
  function fromExercises(list, records, goal, a, now, lifter, targets) {
    var items = list.map(function (e, i) {
      return planned(e, records.filter(function (r) { return r.exerciseId === e.id; }), goal, a, now, lifter, targets ? targets[i] : null);
    });
    var mins = 0;
    items.forEach(function (it) { mins += it.sets.length * (40 + it.rest) / 60; });
    return { goal: goal, minutes: Math.round(mins), dayName: null, splitDay: -1, locked: false, items: items };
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

  // ---- XP / level: same curve as Android (100 for level 1, +140 each level) ----
  function xpForLevel(level) { return 100 + 140 * Math.max(0, level - 1); }
  function levelFrom(xp) {
    var lvl = 1, rem = xp;
    while (rem >= xpForLevel(lvl)) { rem -= xpForLevel(lvl); lvl++; }
    return { level: lvl, into: rem, need: xpForLevel(lvl) };
  }

  // ---- Hero (port of Android CharacterEngine.kt). Everything is earned from logged work. ----
  var EXPLOSIVE = ['olympic', 'plyo', 'slam', 'thruster', 'burpee', 'rope', 'sled'];
  var CARDIO = ['cardio_row', 'cardio_bike', 'cardio_ski', 'cardio_rope', 'cardio_run', 'core_dyn', 'crawl'];
  var STAGES = ['Recruit', 'Fighter', 'Warrior', 'Champion', 'Legend', 'Mythic'];
  var STAGE_LEVELS = [1, 5, 10, 20, 35, 50];
  var RANK_NAMES = {
    military: ['Recruit', 'Private', 'Specialist', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Sergeant First Class', 'Master Sergeant', 'Sergeant Major'],
    fantasy: ['Squire', 'Footman', 'Knight', 'Captain', 'Champion', 'Warlord', 'Legend', 'Mythic', 'Ascended']
  };
  var RANK_LEVELS = [1, 3, 6, 10, 15, 22, 30, 40, 50];
  var PARTS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];
  var HERO_CLASS = { STRENGTH: 'Juggernaut', HYPERTROPHY: 'Titan', CONDITIONING: 'Ranger', GENERAL: 'Operator' };
  function partOf(m) {
    return { Chest: 'Chest', Back: 'Back', Shoulders: 'Shoulders', Biceps: 'Arms', Triceps: 'Arms', Forearms: 'Arms',
      Quads: 'Legs', Hamstrings: 'Legs', Glutes: 'Legs', Calves: 'Legs', Core: 'Core' }[m] || null;
  }
  function lastAtOrBelow(levels, level) { var i = 0; levels.forEach(function (x, k) { if (level >= x) i = k; }); return i; }
  function rankFor(level, style) { return RANK_NAMES[style === 'fantasy' ? 'fantasy' : 'military'][lastAtOrBelow(RANK_LEVELS, level)]; }
  /** Monday 00:00 of the week before the week starting at ws. */
  function prevWeek(ws) { var d = new Date(ws); d.setDate(d.getDate() - 7); return d.getTime(); }

  // Strength score (TrainingEngine.strengthScore): best est. 1RM in 90 days vs body weight, 0-1000.
  var SCORE_LIFTS = [
    ['Squat', ['Barbell Back Squat'], [0.75, 1.25, 1.5, 2.25, 2.75]],
    ['Bench', ['Barbell Bench Press'], [0.5, 0.75, 1.25, 1.75, 2.0]],
    ['Deadlift', ['Conventional Deadlift', 'Sumo Deadlift', 'Trap Bar Deadlift'], [1.0, 1.5, 2.0, 2.5, 3.0]],
    ['Overhead press', ['Overhead Press'], [0.35, 0.55, 0.8, 1.05, 1.35]]
  ];
  var SCORE_LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];
  function strengthScore(records, bw, now) {
    if (!(bw > 0)) return null;
    var recent = records.filter(function (r) { return now - r.start >= 0 && now - r.start <= 90 * DAY; });
    var lifts = [];
    SCORE_LIFTS.forEach(function (L) {
      var best = null;
      recent.forEach(function (r) { if (L[1].indexOf(r.name) < 0) return; var e = epley(r.w || 0, r.reps || 0); if (e != null && (best == null || e > best)) best = e; });
      if (best == null) return;
      var ratio = best / bw, idx = -1; L[2].forEach(function (s, k) { if (ratio >= s) idx = k; });
      lifts.push({ lift: L[0], e1rm: best, ratio: ratio, level: idx < 0 ? 'Untrained' : SCORE_LEVELS[idx], points: Math.min(1, ratio / L[2][L[2].length - 1]) * 1000 });
    });
    if (!lifts.length) return null;
    var score = Math.round(lifts.reduce(function (a, l) { return a + l.points; }, 0) / lifts.length);
    return { score: score, level: score < 300 ? 'Beginner' : score < 450 ? 'Novice' : score < 650 ? 'Intermediate' : score < 850 ? 'Advanced' : 'Elite', lifts: lifts };
  }

  // Weekly quest tied to the science target: this many muscles at 10+ hard sets.
  var SETS_QUEST_MUSCLES = 6, SETS_QUEST = 'Get ' + SETS_QUEST_MUSCLES + ' muscles to 10+ hard sets'; // 10 = SCIENCE.SETS_MIN (defined below)
  function setsQuestProgress(records, now) {
    var s = weeklySets(records, now); return MUSCLES.filter(function (m) { return (s[m] || 0) >= SCIENCE.SETS_MIN; }).length;
  }
  /** What one workout earned: the hero before vs after it was saved (Android CharacterEngine.report). */
  function heroReport(b, a) {
    var wasDone = b.quests.filter(function (q) { return q.done; }).map(function (q) { return q.title; });
    var wasUn = b.achievements.filter(function (x) { return x.unlocked; }).map(function (x) { return x.title; });
    return {
      xpGained: Math.max(0, a.xp - b.xp), levelBefore: b.level, levelAfter: a.level, leveledUp: a.level > b.level,
      newRank: a.rank !== b.rank && a.level > b.level ? a.rank : null, newStage: a.stage > b.stage ? a.stageName : null,
      newPrs: Math.max(0, a.prs - b.prs), streak: a.streak, streakUp: a.streak > b.streak,
      questsDone: a.quests.filter(function (q) { return q.done && wasDone.indexOf(q.title) < 0; }).map(function (q) { return q.title; }),
      unlocked: a.achievements.filter(function (x) { return x.unlocked && wasUn.indexOf(x.title) < 0; }).map(function (x) { return x.title; }),
      into: a.into, need: a.need
    };
  }

  // ---- Achievements (Android v0.18 CharacterEngine.achievements): 46 tiers; streak and lift clubs use best-ever ----
  var OVER_9000 = "IT'S OVER 9,000!!!";
  function bestStreak(workouts) {
    var weeks = {}; workouts.forEach(function (w) { var k = weekStart(w.start); weeks[k] = (weeks[k] || 0) + 1; });
    var strong = Object.keys(weeks).filter(function (k) { return weeks[k] >= 2; }).map(Number).sort(function (a, b) { return a - b; });
    var best = 0, run = 0, prev = null;
    strong.forEach(function (wk) { run = prev != null && weekStart(prev + 8 * DAY) === wk ? run + 1 : 1; if (run > best) best = run; prev = wk; });
    return best;
  }
  function setsQuestWeeks(records) {
    var byWeek = {}; records.forEach(function (r) { var k = weekStart(r.start); (byWeek[k] = byWeek[k] || []).push(r); });
    return Object.keys(byWeek).filter(function (k) { return setsQuestProgress(byWeek[k], +k + 6 * DAY + 23 * HOUR) >= SETS_QUEST_MUSCLES; }).length;
  }
  var CLUB_LIFTS = { SQUAT: ['Barbell Back Squat'], BENCH: ['Barbell Bench Press'], DEADLIFT: ['Conventional Deadlift', 'Sumo Deadlift', 'Trap Bar Deadlift'], PRESS: ['Overhead Press'] };
  var LIFT_LABEL = { SQUAT: 'Back squat', BENCH: 'Bench press', DEADLIFT: 'Deadlift', PRESS: 'Overhead press' };
  function bestE1rm(records, lift) {
    var best = 0; records.forEach(function (r) { if (CLUB_LIFTS[lift].indexOf(r.name) < 0) return; var e = epley(r.w || 0, r.reps || 0); if (e != null && e > best) best = e; });
    return best;
  }
  function clubScale(lift, sex) { return sex === 'FEMALE' ? STD.FEMALE.INTERMEDIATE[lift] / STD.MALE.INTERMEDIATE[lift] : 1; }
  function xs(v) { return String(v) + 'x'; }
  /** workouts: [{ start, vol, note }]; opts: { bw, sex }. */
  function achievementsFor(records, workouts, weighIns, parts, stage, prs, opts) {
    var out = []; function add(t, d, u) { out.push({ title: t, detail: d, unlocked: !!u }); }
    var n = workouts.length;
    [[1, 'First Blood'], [10, 'Regular'], [25, 'Committed'], [50, 'Veteran'], [100, 'Centurion'], [250, 'Lifer'], [500, 'Iron Legend']]
      .forEach(function (a) { add(a[1], a[0] === 1 ? 'Finish your first workout' : 'Finish ' + a[0] + ' workouts', n >= a[0]); });
    var streak = bestStreak(workouts);
    [[4, 'Iron Month'], [8, 'Two Months Strong'], [12, 'Quarter Strong'], [26, 'Half-Year Hard'], [52, 'Year of Iron']]
      .forEach(function (a) { add(a[1], a[0] + '-week streak, 2+ workouts every week', streak >= a[0]); });
    var qw = setsQuestWeeks(records);
    [[1, 'Volume Dialed'], [4, 'Dialed In'], [12, 'Textbook Training']]
      .forEach(function (a) { add(a[1], 'Clear the hard-sets quest in ' + a[0] + ' week' + (a[0] === 1 ? '' : 's'), qw >= a[0]); });
    [[1, 'Record Breaker'], [10, 'PR Hunter'], [25, 'PR Machine'], [50, 'PR Collector'], [100, 'PR Legend']]
      .forEach(function (a) { add(a[1], a[0] === 1 ? 'Beat a previous best weight' : 'Set ' + a[0] + ' PRs', prs >= a[0]); });
    var bw = opts.bw, best = {}; Object.keys(CLUB_LIFTS).forEach(function (l) { best[l] = bestE1rm(records, l); });
    [['BENCH', 1.0, 'Bodyweight Bench'], ['BENCH', 1.5, 'Bench Boss'], ['SQUAT', 1.5, 'Squat Standard'], ['SQUAT', 2.0, 'Double Squat'],
      ['DEADLIFT', 2.0, 'Double Deadlift'], ['DEADLIFT', 2.5, 'Deadlift Beast'], ['PRESS', 0.75, 'Overhead Strong'], ['PRESS', 1.0, 'Bodyweight Press']]
      .forEach(function (c) {
        var need = c[1] * clubScale(c[0], opts.sex);
        var label = opts.sex === 'FEMALE' ? xs(Math.floor(need * 100) / 100) : xs(c[1]);
        add(c[2], LIFT_LABEL[c[0]] + ' ' + label + ' body weight (est. 1RM)', bw > 0 && best[c[0]] >= need * bw);
      });
    add('1,000 lb Club', 'Squat + bench + deadlift est. 1RMs total 1,000 lb', best.SQUAT + best.BENCH + best.DEADLIFT >= 1000);
    var lifetime = workouts.reduce(function (a, w) { return a + (w.vol || 0); }, 0);
    [[100000, 'Six Figures'], [500000, 'Half a Million'], [1000000, 'Millionaire'], [5000000, 'Five Million']]
      .forEach(function (a) { add(a[1], 'Move ' + a[0].toLocaleString('en-US') + ' lb in total', lifetime >= a[0]); });
    STAGES.slice(1).forEach(function (name, i) { add(name + ' Form', 'Reach level ' + STAGE_LEVELS[i + 1] + ': ' + (opts.rankStyle === 'fantasy' ? STAGE_GEAR_FANTASY : STAGE_GEAR)[i + 1].toLowerCase(), stage >= i + 1); });
    add('Balanced', 'Every body part at level 5', parts.every(function (p) { return p.level >= 5; }));
    add('Complete Athlete', 'Every body part at level 10', parts.every(function (p) { return p.level >= 10; }));
    var maxVolume = Math.max.apply(null, [0].concat(workouts.map(function (w) { return w.vol || 0; })));
    add(OVER_9000, 'Move more than 9,000 lb in one workout', maxVolume > 9000);
    add('Twenty Thousand', 'Move 20,000 lb in one workout', maxVolume >= 20000);
    var timed = workouts.filter(function (w) { return w.note && timerKey(w.note) != null; }).length;
    add('On the Clock', 'Finish a timed workout (Tabata, EMOM, AMRAP, intervals)', timed >= 1);
    add('Interval Addict', 'Finish 10 timed workouts', timed >= 10);
    add('Weigh-In Discipline', 'Log body weight 7 times', weighIns.length >= 7);
    add('Scale Regular', 'Log body weight 30 times', weighIns.length >= 30);
    return out;
  }
  var STAGE_GEAR = ['PT shirt and shorts', 'Uniform, boots, hand wraps', 'Plate carrier, patrol cap',
    'Helmet with NODs, aura', 'Cape and radio', 'Gold-trimmed gear, NODs down and glowing'];
  var STAGE_GEAR_FANTASY = ['Linen tunic and sandals', 'Tunic, leather boots, hand wraps', 'Leather armor and coif',
    'Chainmail, steel helm, aura', 'Cape and sword', 'Gold-trimmed armor, glowing visor'];

  /**
   * records: working-set records (oldest first, need name/muscle/secondary/exerciseId/start/w/reps);
   * workouts: [{ start, vol }]; weighIns: ['YYYY-MM-DD', ...] body weight log days; patterns: { exerciseId: pattern };
   * workouts: [{ start, vol, note }]; opts: { goal, rankStyle, bw, sex }.
   */
  function hero(records, workouts, weighIns, patterns, opts, now) {
    opts = opts || {};
    var thisWeek = weekStart(now);
    var xp = 0, muscleWeek = {}, best = {}, prs = 0, prsThisWeek = 0;
    records.slice().sort(function (a, b) { return a.start - b.start; }).forEach(function (r) {
      var vol = (r.w || 0) * (r.reps || 0), k = weekStart(r.start) + '|' + r.muscle, used = muscleWeek[k] || 0;
      var gain = Math.min(10 + Math.floor(Math.min(40, vol / 50)), Math.max(0, 600 - used));
      muscleWeek[k] = used + gain; xp += gain;
      var w = r.w || 0, prev = best[r.exerciseId];
      if (w > 0 && (prev == null || w > prev)) {
        if (prev != null) { xp += 100; prs++; if (r.start >= thisWeek) prsThisWeek++; }
        best[r.exerciseId] = w;
      }
    });
    xp += workouts.length * 50;

    // Weekly streak: consecutive weeks with 2+ workouts (this week may still be in progress).
    var perWeek = {}; workouts.forEach(function (w) { var k = weekStart(w.start); perWeek[k] = (perWeek[k] || 0) + 1; });
    function strong(wk) { return (perWeek[wk] || 0) >= 2; }
    var streak = 0, wk = thisWeek;
    if (!strong(wk)) wk = prevWeek(wk);
    while (strong(wk)) { streak++; wk = prevWeek(wk); }
    xp += streak * 150;

    var lv = levelFrom(xp), stage = lastAtOrBelow(STAGE_LEVELS, lv.level);
    var rec = recovery(records, now), hp = Math.round(MUSCLES.reduce(function (a, m) { return a + rec[m]; }, 0) / MUSCLES.length);

    function clamp(v) { return Math.max(1, Math.min(99, Math.floor(v))); }
    var last60 = records.filter(function (r) { return now - r.start >= 0 && now - r.start <= 60 * DAY; });
    var score = strengthScore(records, opts.bw, now);
    var str = clamp(score ? score.score / 10 : last60.filter(function (r) { return (r.reps == null ? 99 : r.reps) <= 6 && (r.w || 0) > 0; }).length / 2);
    var end = clamp(last60.filter(function (r) { return (r.reps || 0) >= 12 || CARDIO.indexOf(patterns[r.exerciseId]) >= 0; }).length / 2);
    var pwr = clamp(last60.filter(function (r) { return EXPLOSIVE.indexOf(patterns[r.exerciseId]) >= 0; }).length);
    var cut = new Date(now); cut.setHours(0, 0, 0, 0); cut.setDate(cut.getDate() - 30);
    var bw30 = weighIns.filter(function (d) { return new Date(d + 'T00:00:00').getTime() >= cut.getTime(); }).length;
    var vit = clamp(Math.floor(hp / 2) + Math.min(49, bw30 * 3));
    var workouts30 = workouts.filter(function (w) { return now - w.start >= 0 && now - w.start <= 30 * DAY; }).length;
    var will = clamp(streak * 10 + workouts30 * 3);
    var attributes = [
      { key: 'STR', name: 'Strength', value: str, hint: 'Big-lift 1RMs vs body weight' },
      { key: 'END', name: 'Endurance', value: end, hint: 'High-rep sets and conditioning' },
      { key: 'PWR', name: 'Power', value: pwr, hint: 'Explosive work: cleans, jumps, swings, slams' },
      { key: 'VIT', name: 'Vitality', value: vit, hint: 'Recovery and body weight check-ins' },
      { key: 'WILL', name: 'Willpower', value: will, hint: 'Streaks and showing up' }
    ];

    var partSets = {}; records.forEach(function (r) { var p = partOf(r.muscle); if (p) partSets[p] = (partSets[p] || 0) + 1; });
    var parts = PARTS.map(function (p) { var s = partSets[p] || 0; return { name: p, level: 1 + Math.floor(Math.sqrt(s)), sets: s }; });

    var achievements = achievementsFor(records, workouts, weighIns, parts, stage, prs, opts);

    var weekRecs = records.filter(function (r) { return r.start >= thisWeek; });
    var legDays = {}; weekRecs.forEach(function (r) { if (partOf(r.muscle) === 'Legs') legDays[r.workoutId] = 1; });
    var bwThisWeek = weighIns.filter(function (d) { return new Date(d + 'T00:00:00').getTime() >= thisWeek; }).length;
    var quests = [
      ['Train 3 times this week', workouts.filter(function (w) { return w.start >= thisWeek; }).length, 3],
      ['Hit legs twice this week', Object.keys(legDays).length, 2],
      ['Boss fight: set a new PR', prsThisWeek, 1],
      ['Log body weight 3 times', bwThisWeek, 3],
      [SETS_QUEST, setsQuestProgress(records, now), SETS_QUEST_MUSCLES]
    ].map(function (q) { return { title: q[0], progress: q[1], target: q[2], done: q[1] >= q[2] }; });

    return {
      heroClass: HERO_CLASS[opts.goal] || 'Operator', level: lv.level, xp: xp, into: lv.into, need: lv.need,
      rank: rankFor(lv.level, opts.rankStyle), stage: stage, stageName: STAGES[stage],
      nextStageLevel: STAGE_LEVELS[stage + 1] == null ? null : STAGE_LEVELS[stage + 1],
      fantasy: opts.rankStyle === 'fantasy', hp: hp, streak: streak, prs: prs, score: score, attributes: attributes, parts: parts, achievements: achievements, quests: quests
    };
  }

  // ---- Set math ----
  function volume(sets) { return sets.filter(function (s) { return s.done && !s.warm; }).reduce(function (a, s) { return a + (s.w || 0) * (s.r || 0); }, 0); }
  function effortLabel(rpe) { if (rpe == null) return null; return rpe <= 7 ? 'Easy' : rpe <= 8.5 ? 'Good' : 'Hard'; }
  function nextEffort(rpe) { var l = effortLabel(rpe); return l == null ? 8 : l === 'Easy' ? 8 : l === 'Good' ? 9.5 : 6.5; }

  // ---- Evidence-based programming (Science.kt, Android v0.16) ----
  var SCIENCE = {
    SETS_MIN: 10, SETS_MAX: 20, SESSION_CAP: 5, SESSION_CAP_SPLIT: 8, FREQ: 2, BLOCK_WEEKS: 5,
    JOINT_HEAVY: ['hinge', 'squat', 'olympic'],
    rules: [{"title": "Train each muscle at least twice a week", "inApp": "The planner favors muscles you've hit fewer than 2 times this week.", "source": "Schoenfeld BJ, Ogborn D, Krieger JW. Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis. Sports Med. 2016;46(11):1689-1697."}, {"title": "Higher frequency mostly helps by spreading volume", "inApp": "Frequency is used to fit weekly sets in, not as magic on its own.", "source": "Grgic J, Schoenfeld BJ, et al. Effect of resistance training frequency on gains in muscular strength: a systematic review and meta-analysis. Sports Med. 2018;48(5):1207-1220."}, {"title": "10-20 hard sets per muscle per week", "inApp": "Hero tab tracks sets per muscle; the planner fills muscles under 10 and backs off over 20.", "source": "Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. J Sports Sci. 2017;35(11):1073-1082."}, {"title": "Cap sets per muscle per session", "inApp": "No more than 5 hard sets for one muscle per full-body workout (8 on split days); the rest goes to another day.", "source": "Krieger J. Training frequency for hypertrophy: the evidence-based bible. Weightology, 2019. Ogasawara R, et al. J Appl Physiol. 2017;123(4):710-716."}, {"title": "Most sets 1-3 reps short of failure (RPE 7-9)", "inApp": "Each week of the block has a target RPE; progression only adds weight when sets stay at RPE 9 or less.", "source": "Zourdos MC, Klemp A, Dolan C, et al. Novel resistance training-specific rating of perceived exertion scale measuring repetitions in reserve. J Strength Cond Res. 2016;30(1):267-275."}, {"title": "Ramp effort over a block, then deload", "inApp": "Weeks 1-4: RPE 6-7, 7-8, 8, 8-9 (with an extra set on big lifts in weeks 3-4). Week 5: deload.", "source": "Periodization approach informed by Jeff Nippard, High Frequency Full Body Program (intermediate-advanced)."}, {"title": "Don't hammer the same joints on back-to-back days", "inApp": "If you did heavy squats, deadlifts or cleans yesterday, today's plan skips those patterns.", "source": "Str\u00f6mb\u00e4ck E, et al. Prevalence and consequences of injuries in powerlifting. Orthop J Sports Med. 2018;6(5):2325967118771016."}, {"title": "Control the lowering; tempo is flexible", "inApp": "Form cues call for a controlled 1-2 second lowering.", "source": "Schoenfeld BJ, Ogborn DI, Krieger JW. Effect of repetition duration during resistance training on muscle hypertrophy. Sports Med. 2015;45(4):577-585."}, {"title": "Use full range of motion", "inApp": "Form cues stress full range; partial reps aren't prescribed.", "source": "Bloomquist K, et al. Effect of range of motion in heavy load squatting on muscle and tendon adaptations. Eur J Appl Physiol. 2013;113(8):2133-2142."}, {"title": "Breath-holding spikes blood pressure", "inApp": "Breathing cue on lifts: in on the way down, out on the way up. Bracing hard is optional on big lifts; be careful if your blood pressure runs high.", "source": "Lepley AS, Hatzel BM. J Strength Cond Res. 2010;24(8):2179-2183. Narloch JA, Brandstater ME. Arch Phys Med Rehabil. 1995;76(5):457-462."}, {"title": "Sore is okay if full range is pain-free", "inApp": "If soreness stops a full, pain-free range, swap or remove that exercise today; the planner moves the volume later.", "source": "Training guidance informed by Jeff Nippard, High Frequency Full Body Program."}],
    credit: "Programming approach informed by Jeff Nippard's High Frequency Full Body Program. Rules are supported by the peer-reviewed studies listed. Not medical advice.",
    breathing: "Breathe in as you lower, out as you lift. Lower under control (1-2 seconds) through a full range."
  };
  /** Hard-set credit this week (Mon-Sun): full set for the main muscle, half for helpers. */
  function weeklySets(records, now) {
    var start = weekStart(now), out = {};
    records.forEach(function (r) {
      if (r.start < start || r.start > now) return;
      out[r.muscle] = (out[r.muscle] || 0) + 1;
      (r.secondary || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (m) { out[m] = (out[m] || 0) + 0.5; });
    });
    return out;
  }
  /** Separate workouts hitting each muscle (as main muscle) this week. */
  function weeklyFrequency(records, now) {
    var start = weekStart(now), w = {};
    records.forEach(function (r) { if (r.start < start || r.start > now) return; (w[r.muscle] = w[r.muscle] || {})[r.workoutId] = 1; });
    var out = {}; Object.keys(w).forEach(function (m) { out[m] = Object.keys(w[m]).length; }); return out;
  }
  /** Heavy joint patterns trained since the start of yesterday; the planner skips them today. */
  function recentHeavyPatterns(records, all, now) {
    var pat = {}; all.forEach(function (e) { pat[e.id] = e.pattern; });
    var d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 1); var since = d.getTime(), out = [];
    records.forEach(function (r) {
      var p = pat[r.exerciseId];
      if (r.start >= since && (r.w || 0) > 0 && SCIENCE.JOINT_HEAVY.indexOf(p) >= 0 && out.indexOf(p) < 0) out.push(p);
    });
    return out;
  }
  function cycleWeek(cycleStart, now) { return Math.floor(Math.max(0, now - cycleStart) / (7 * DAY)) % SCIENCE.BLOCK_WEEKS + 1; }
  function cyclePhase(w) { return w <= 2 ? 'Build' : w === 3 ? 'Push' : w === 4 ? 'Peak' : 'Deload'; }
  function targetRpe(w) { return { 1: '6-7', 2: '7-8', 3: '8', 4: '8-9', 5: '6' }[w] || '7-9'; }
  function weekBlurb(w) {
    return { 1: 'Build week. Keep 3-4 reps in the tank while you settle in.', 2: 'Build week. A little harder: 2-3 reps in the tank.',
      3: 'Push week. One extra set on the big lifts, about 2 reps in the tank.', 4: 'Peak week. Hardest week of the block: 1-2 reps in the tank.' }[w] ||
      'Deload week. Fewer sets, about 10% lighter. Recover so you can push next block.';
  }
  /** Adds the week's target RPE; weeks 3-4 add a set on compound lifts; week 5 is ~60% of sets at 90% weight. */
  function applyCycle(plan, week, byId) {
    if (!(week > 0)) return plan;
    var rpe = 'Target RPE ' + targetRpe(week) + '. ';
    plan.items.forEach(function (it) {
      var e = byId[it.exId];
      if ((week === 3 || week === 4) && e && e.compound && it.sets.length) {
        var l = it.sets[it.sets.length - 1]; it.sets.push({ w: l.w, r: l.r }); it.note = rpe + '+1 set this week. ' + it.note;
      } else if (week === SCIENCE.BLOCK_WEEKS) {
        it.sets = it.sets.slice(0, Math.max(2, Math.round(it.sets.length * 0.6))).map(function (x) { return { w: x.w == null ? null : round5(x.w * 0.9), r: x.r }; });
        it.note = rpe + 'Deload week: lighter on purpose so you recover.';
      } else it.note = rpe + it.note;
    });
    if (week === SCIENCE.BLOCK_WEEKS) plan.minutes = Math.round(plan.minutes * 0.65);
    plan.week = week;
    return plan;
  }

  /** True when a routine has fixed sets/reps on any lift (every program template does). */
  function isFixedProgram(targets) {
    return (targets || []).some(function (t) { return t && (t.sets > 0 || t.reps > 0); });
  }
  /** Saved routine -> plan. Plain routines follow the 5-week block; fixed programs (5x5, 5/3/1...) run as written. */
  function routinePlan(list, records, goal, a, now, lifter, targets, week, byId) {
    var plan = fromExercises(list, records, goal, a, now, lifter, targets);
    return isFixedProgram(targets) ? plan : applyCycle(plan, week, byId);
  }

  // ---- Timer workouts (Intervals.kt) ----
  var TIMER = {
    TABATA: { label: 'Tabata', blurb: '20 s all-out, 10 s rest, 8 rounds per exercise. 1 min rest between exercises.', n: 4 },
    EMOM: { label: 'EMOM', blurb: "Every minute on the minute: do your reps, rest what's left of the minute. Exercises rotate each minute.", n: 3 },
    AMRAP: { label: 'AMRAP', blurb: 'As many rounds as possible of the circuit before the clock runs out.', n: 4 },
    INTERVALS: { label: 'Intervals', blurb: 'Your own work and rest times. Exercises rotate each round.', n: 3 }
  };
  var GET_READY = 10;
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /** s = { format, work, rest, rounds, minutes }. Phase = { label, sec, work, ex, round }. */
  function phases(s, names) {
    var n = Math.max(1, names.length), out = [{ label: 'Get ready', sec: GET_READY, work: false, ex: 0, round: 0 }];
    function nm(i) { return names[mod(i, n)] || 'Work'; }
    var r, m;
    if (s.format === 'TABATA') {
      for (var ex = 0; ex < n; ex++) {
        for (r = 1; r <= 8; r++) {
          out.push({ label: nm(ex), sec: 20, work: true, ex: ex, round: r });
          if (r < 8) out.push({ label: 'Rest', sec: 10, work: false, ex: ex, round: r });
        }
        if (ex < n - 1) out.push({ label: 'Rest. Next: ' + nm(ex + 1), sec: 60, work: false, ex: ex + 1, round: 0 });
      }
    } else if (s.format === 'EMOM') {
      for (m = 1; m <= clamp(s.minutes, 1, 60); m++) out.push({ label: nm(m - 1), sec: 60, work: true, ex: mod(m - 1, n), round: m });
    } else if (s.format === 'AMRAP') {
      out.push({ label: 'AMRAP', sec: clamp(s.minutes, 1, 60) * 60, work: true, ex: 0, round: 1 });
    } else {
      var rounds = clamp(s.rounds, 1, 100);
      for (r = 1; r <= rounds; r++) {
        out.push({ label: nm(r - 1), sec: clamp(s.work, 5, 600), work: true, ex: mod(r - 1, n), round: r });
        if (r < rounds && s.rest > 0) out.push({ label: 'Rest. Next: ' + nm(r), sec: Math.min(s.rest, 600), work: false, ex: mod(r, n), round: r });
      }
    }
    return out;
  }
  function totalSeconds(ph) { return ph.reduce(function (a, p) { return a + p.sec; }, 0); }
  /** [phase index, seconds left] at elapsed seconds, or null when done. */
  function phaseAt(ph, elapsed) {
    var t = Math.max(0, elapsed);
    for (var i = 0; i < ph.length; i++) { if (t < ph[i].sec) return [i, ph[i].sec - t]; t -= ph[i].sec; }
    return null;
  }
  function timerSummary(s, count, ph) {
    var min = Math.floor((totalSeconds(ph) - GET_READY + 59) / 60);
    var head = s.format === 'TABATA' ? 'Tabata 20/10 x8, ' + count + ' exercises' : s.format === 'EMOM' ? 'EMOM ' + s.minutes + ' min' :
      s.format === 'AMRAP' ? 'AMRAP ' + s.minutes + ' min' : 'Intervals ' + s.work + '/' + s.rest + ' x' + s.rounds;
    return head + ' (' + min + ' min)';
  }
  var TIMED = ['plyo', 'burpee', 'core_dyn', 'thruster', 'hinge', 'slam', 'rope', 'squat', 'push_h', 'push_v', 'lunge',
    'cardio_row', 'cardio_bike', 'cardio_ski', 'cardio_rope', 'core_flex', 'olympic', 'pull_v', 'pull_h', 'rotation', 'dip'];
  function timedSuitable(e, a) {
    return !e.excluded && e.styles.indexOf('C') >= 0 && TIMED.indexOf(e.pattern) >= 0 && isAvailable(e, a) &&
      !/\((seconds|yards|minutes|lengths)\)/.test(e.name);
  }
  function timedPick(all, a, count, seed) {
    var rand = rng(seed), pool = all.filter(function (e) { return timedSuitable(e, a); });
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    pool = pool.filter(function (e) { return e.favorite; }).concat(pool.filter(function (e) { return !e.favorite; }));
    var out = [];
    [true, false].forEach(function (strict) {
      pool.forEach(function (e) {
        if (out.length >= count || out.indexOf(e) >= 0 || out.some(function (o) { return o.pattern === e.pattern; })) return;
        if (strict && out.some(function (o) { return o.muscle === e.muscle; })) return;
        out.push(e);
      });
    });
    return out;
  }
  /** Timer workout key from a note: "AMRAP 12 min (12 min), 9 rounds" -> "AMRAP 12 min". */
  function timerKey(note) {
    note = note || '';
    if (!Object.keys(TIMER).some(function (k) { return note.indexOf(TIMER[k].label + ' ') === 0; })) return null;
    var k = note.split(' (')[0].trim(); return k || null;
  }
  /** Best per timer setup; AMRAP by rounds when counted, else total reps. Workouts: { id, start, note, items }. Newest first. */
  function timerBests(workouts) {
    var best = {};
    workouts.forEach(function (w) {
      var key = timerKey(w.note); if (!key) return;
      var m = /, (\d+) rounds/.exec(w.note || ''), rounds = key.indexOf('AMRAP') === 0 && m ? +m[1] : 0;
      var reps = 0; w.items.forEach(function (it) { it.sets.forEach(function (s) { if (s.done && !s.warm) reps += s.r || 0; }); });
      var b = rounds > 0 ? { label: key, score: rounds, unit: 'rounds', time: w.start } : { label: key, score: reps, unit: 'reps', time: w.start };
      if (b.score <= 0) return;
      var k = b.label + '|' + b.unit, cur = best[k];
      if (!cur || b.score > cur.score || (b.score === cur.score && b.time < cur.time)) best[k] = b;
    });
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (x, y) { return y.time - x.time; });
  }

  // ---- Progress charts (Progress.kt) ----
  var METRICS = { E1RM: ['Est. 1RM', 'lb'], HEAVIEST: ['Heaviest', 'lb'], VOLUME: ['Volume', 'lb'], BEST_REPS: ['Best set', 'reps'], TOTAL_REPS: ['Total reps', 'reps'] };
  var RANGES = { M3: ['3 mo', 90], Y1: ['1 yr', 365], ALL: ['All', null] };
  function metricsFor(recs) {
    return recs.some(function (r) { return (r.w || 0) > 0; }) ? ['E1RM', 'HEAVIEST', 'VOLUME', 'BEST_REPS'] : ['BEST_REPS', 'TOTAL_REPS'];
  }
  /** One point per session, oldest first: [{ t, v }]. */
  function series(recs, metric, range, now) {
    var days = (RANGES[range] || RANGES.ALL)[1], from = days == null ? -Infinity : now - days * DAY, g = {}, order = [];
    recs.forEach(function (r) { if (r.start < from) return; if (!g[r.workoutId]) { g[r.workoutId] = []; order.push(r.workoutId); } g[r.workoutId].push(r); });
    return order.map(function (k) { return g[k]; }).sort(function (x, y) { return x[0].start - y[0].start; }).map(function (s) {
      var v = null, vals;
      if (metric === 'E1RM') { vals = s.map(function (r) { return epley(r.w || 0, r.reps || 0); }).filter(function (x) { return x != null; }); v = vals.length ? Math.max.apply(null, vals) : null; }
      else if (metric === 'HEAVIEST') { vals = s.map(function (r) { return r.w || 0; }).filter(function (x) { return x > 0; }); v = vals.length ? Math.max.apply(null, vals) : null; }
      else if (metric === 'VOLUME') { v = s.reduce(function (a, r) { return a + (r.w || 0) * (r.reps || 0); }, 0) || null; }
      else if (metric === 'BEST_REPS') { v = Math.max.apply(null, s.map(function (r) { return r.reps || 0; })); }
      else { v = s.reduce(function (a, r) { return a + (r.reps || 0); }, 0) || null; }
      return v == null ? null : { t: s[0].start, v: v };
    }).filter(Boolean);
  }

  // ---- PR alerts, weekly summary, supersets (Highlights.kt) ----
  /** prev = earlier sessions' records for the lift; session = [[w, reps]] of this workout's other done working sets. */
  function prCheck(name, w, r, prev, session) {
    if (!(r > 0) || !prev.length) return null;
    w = w || 0;
    var prevWeighted = prev.some(function (x) { return (x.w || 0) > 0; });
    function hit(kind, v, was) { return { kind: kind, value: v, previous: was, message: 'NEW PR: ' + name + '. ' + kind + ' ' + fmt(v) + (kind === 'Reps' ? '' : ' lb') + ' (was ' + fmt(was) + ')' }; }
    if (w <= 0) {
      if (prevWeighted) return null;
      var bestR = Math.max.apply(null, prev.map(function (x) { return x.reps || 0; }));
      var sesR = Math.max.apply(null, [0].concat(session.filter(function (x) { return !(x[0] > 0); }).map(function (x) { return x[1] || 0; })));
      return r > bestR && r > sesR ? hit('Reps', r, bestR) : null;
    }
    var heavy = Math.max.apply(null, prev.map(function (x) { return x.w || 0; }));
    var sesH = Math.max.apply(null, [0].concat(session.map(function (x) { return x[0] || 0; })));
    if (prevWeighted && w > heavy && w > sesH) return hit('Heaviest', w, heavy);
    var e1 = epley(w, r); if (e1 == null) return null;
    var pe = prev.map(function (x) { return epley(x.w || 0, x.reps || 0); }).filter(function (x) { return x != null; });
    if (!pe.length) return null;
    var prevE1 = Math.max.apply(null, pe);
    var se = Math.max.apply(null, [0].concat(session.map(function (x) { return epley(x[0] || 0, x[1] || 0) || 0; })));
    return e1 > prevE1 + 0.5 && e1 > se + 0.5 ? hit('Est. 1RM', Math.round(e1), Math.round(prevE1)) : null;
  }
  /** Monday 00:00 local time of the week holding now. */
  function weekStart(now) {
    var d = new Date(now); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - mod(d.getDay() - 1, 7));
    return d.getTime();
  }
  /** workouts: [{ start, vol, sets }]; recs: records(). */
  function weekly(workouts, recs, now) {
    var start = weekStart(now), ls = new Date(start); ls.setDate(ls.getDate() - 7); var lastStart = ls.getTime();
    var tw = workouts.filter(function (w) { return w.start >= start && w.start <= now; });
    var lw = workouts.filter(function (w) { return w.start >= lastStart && w.start < start; });
    var g = {};
    recs.forEach(function (r) { (g[r.exerciseId] = g[r.exerciseId] || []).push(r); });
    var prs = [];
    Object.keys(g).forEach(function (id) {
      var l = g[id], recent = l.filter(function (r) { return r.start >= start; }), before = l.filter(function (r) { return r.start < start; });
      if (!recent.length || !before.length) return;
      function mx(a, f) { return Math.max.apply(null, a.map(f)); }
      function e1(a) { return Math.max.apply(null, [0].concat(a.map(function (r) { return epley(r.w || 0, r.reps || 0) || 0; }))); }
      var weighted = recent.some(function (r) { return (r.w || 0) > 0; });
      var heavy = weighted && mx(recent, function (r) { return r.w || 0; }) > mx(before, function (r) { return r.w || 0; });
      var e = e1(before) > 0 && e1(recent) > e1(before) + 0.5;
      var bw = !weighted && before.every(function (r) { return !((r.w || 0) > 0); }) && mx(recent, function (r) { return r.reps || 0; }) > mx(before, function (r) { return r.reps || 0; });
      if (heavy || e || bw) prs.push(recent[0].name || String(id));
    });
    function sum(a, k) { return a.reduce(function (s, w) { return s + (w[k] || 0); }, 0); }
    var vol = sum(tw, 'vol'), lvol = sum(lw, 'vol');
    return { workouts: tw.length, volume: vol, sets: sum(tw, 'sets'), lastWorkouts: lw.length, lastVolume: lvol,
      changePct: lvol > 0 ? Math.round((vol - lvol) * 100 / lvol) : null, prs: prs.sort() };
  }
  /** items: [{ ss }] in order. Rest after item i unless a later item shares its superset group. */
  function restAfter(items, i) {
    var g = items[i] && items[i].ss; if (g == null) return true;
    for (var k = i + 1; k < items.length; k++) if (items[k].ss === g) return false;
    return true;
  }
  /** Labels "A1", "A2", ... for paired items; lone members get none. */
  function supersetLabels(items) {
    var groups = [], out = {};
    items.forEach(function (it) { if (it.ss != null && groups.indexOf(it.ss) < 0) groups.push(it.ss); });
    var letter = 0;
    groups.forEach(function (g) {
      var idx = []; items.forEach(function (it, i) { if (it.ss === g) idx.push(i); });
      if (idx.length < 2) return;
      var L = String.fromCharCode(65 + (letter++ % 26));
      idx.forEach(function (i, n) { out[i] = L + (n + 1); });
    });
    return out;
  }
  var MEASURES = ['Waist', 'Chest', 'Arms', 'Thighs', 'Hips', 'Neck'];
  function parseInches(t) { var v = parseFloat(String(t).trim()); return isFinite(v) && v >= 3 && v <= 100 ? v : null; }

  var api = {
    MUSCLES: MUSCLES, GOALS: GOALS, BIG: BIG, EXPERIENCE: EXPERIENCE, fmt: fmt,
    recovery: recovery, repRange: repRange, restFor: restFor, prescribe: prescribe, generate: generate, swapOptions: swapOptions,
    planned: planned, isAvailable: isAvailable, capFor: capFor,
    lifterComplete: lifterComplete, oneRepMax: oneRepMax, workingWeight: workingWeight, ratio: ratio, guess: guess, perHand: perHand,
    loadedBar: loadedBar, plateLoad: plateLoad, plateLine: plateLine, warmupPlan: warmupPlan, warmupsFor: warmupsFor,
    epley: epley, personalRecords: personalRecords, levelFrom: levelFrom, xpForLevel: xpForLevel, rankFor: rankFor,
    hero: hero, heroReport: heroReport, bestStreak: bestStreak, setsQuestWeeks: setsQuestWeeks, OVER_9000: OVER_9000, setsQuestProgress: setsQuestProgress, SETS_QUEST: SETS_QUEST, strengthScore: strengthScore, partOf: partOf, STAGES: STAGES, PARTS: PARTS,
    volume: volume, effortLabel: effortLabel, nextEffort: nextEffort,
    sessionRank: sessionRank, SPLITS: SPLITS, splitDay: splitDay, routineName: routineName, fromExercises: fromExercises,
    TIMER: TIMER, phases: phases, totalSeconds: totalSeconds, phaseAt: phaseAt, timerSummary: timerSummary,
    timedSuitable: timedSuitable, timedPick: timedPick, timerKey: timerKey, timerBests: timerBests,
    METRICS: METRICS, RANGES: RANGES, metricsFor: metricsFor, series: series,
    prCheck: prCheck, weekStart: weekStart, weekly: weekly, restAfter: restAfter, supersetLabels: supersetLabels,
    MEASURES: MEASURES, parseInches: parseInches,
    SCIENCE: SCIENCE, weeklySets: weeklySets, weeklyFrequency: weeklyFrequency, recentHeavyPatterns: recentHeavyPatterns,
    cycleWeek: cycleWeek, cyclePhase: cyclePhase, targetRpe: targetRpe, weekBlurb: weekBlurb, applyCycle: applyCycle, routinePlan: routinePlan, isFixedProgram: isFixedProgram
  };
  if (typeof module !== 'undefined') module.exports = api; else root.LH = api;
})(this);
