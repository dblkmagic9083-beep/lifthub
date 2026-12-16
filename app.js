// Lift Hub web app: UI + storage. All data lives in this browser (localStorage). No server, no accounts.
(async function () {
  'use strict';
  var KEY = 'lifthub.v1';
  var EX = LH_SEED.exercises, GEAR = LH_SEED.gear, BY = {};
  EX.forEach(function (e) { BY[e.id] = e; });
  var GOAL_KEYS = ['STRENGTH', 'HYPERTROPHY', 'GENERAL', 'CONDITIONING'];
  var PRESETS = {
    Gym: GEAR.map(function (g) { return g.key; }),
    Home: ['dumbbells', 'adj_bench', 'flat_bench', 'pullup_bar', 'bands', 'kettlebells', 'jump_rope', 'ab_wheel'],
    'No gear': []
  };
  var WARMUP_REST = 45;
  var Safety = window.LH_SAFETY, saveFailures = new Map();

  function defaults() {
    return {
      v: 1,
      settings: { name: '', goal: 'HYPERTROPHY', minutes: 60, gear: PRESETS.Gym.slice(), dbMax: 0, kbMax: 0, bar: 45, autoDeload: true, cycleStart: 0,
        lifter: { sex: null, exp: null, heightIn: null, bw: null }, split: 'AUTO', splitDay: 0, rankStyle: 'military' },
      workouts: [], active: null, plan: null, swapOuts: {}, lastBackup: 0,
      notes: {}, locks: {}, measures: [], routines: [], weighIns: []
    };
  }
  var S, expectedRaw = null, writesBlocked = false;
  function bootError(message) {
    var view = document.getElementById('view');
    view.innerHTML = '<div class="card"><h2>Data protected</h2><p id="bootReason"></p><button id="rawBackup">Export stored data</button><button id="bootRetry">Reload</button></div>';
    document.getElementById('bootReason').textContent = message;
    document.getElementById('bootRetry').onclick = function () { location.reload(); };
    document.getElementById('rawBackup').onclick = function () {
      try {
        var raw = localStorage.getItem(KEY);
        if (raw === null) { alert('No stored data was found.'); return; }
        var url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
        var link = document.createElement('a'); link.href = url; link.download = 'LiftHub-raw-recovery.json';
        document.body.appendChild(link); link.click(); link.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
      } catch (e) { alert('Storage is unavailable: ' + e.message); }
    };
  }
  function load() {
    expectedRaw = localStorage.getItem(KEY);
    S = window.LH_ACTIVITY_SESSION.normalize(expectedRaw === null ? defaults() : JSON.parse(expectedRaw));
    var d = defaults();
    Object.keys(d).forEach(function (k) { if (S[k] === undefined) S[k] = d[k]; });
    Object.keys(d.settings).forEach(function (k) { if (S.settings[k] === undefined) S.settings[k] = d.settings[k]; });
  }
  function persistState(next, operation) {
    if (writesBlocked) throw new Error('Another tab changed the stored data. Close other tabs and reload before saving.');
    var normalized = window.LH_ACTIVITY_SESSION.normalize(next);
    expectedRaw = window.LH_ACTIVITY_SESSION.persist(localStorage, KEY, expectedRaw, normalized);
    S = normalized;
    clearSaveFailure('state');
    if (operation) clearSaveFailure(operation);
  }
  function save() {
    try { persistState(S); return true; }
    catch (e) { saveFailure(e, function () { if (save()) render(); }); return false; }
  }
  try {
    if (!await window.LH_ACTIVITY_SESSION.acquireWriter(navigator, window)) {
      bootError('Close another Lift Hub tab or installed window, then reload. This browser must support Web Locks over HTTPS to safely edit data.');
      return;
    }
    load();
  } catch (e) { bootError('Could not open saved data. Nothing was reset. ' + e.message); return; }
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && e.newValue !== expectedRaw) { writesBlocked = true; toast('Another tab changed your data. Export a recovery backup, close other tabs and reload.'); }
  });
  window.LH_ACTIVITY_UI.connect({ read: function () { return S; }, commit: persistState, render: function () { render(); },
    back: function () { screen = null; tab = 'today'; render(); } });
  window.LH_HYBRID_UI.connect({
    read: function () { return S; }, commit: persistState, records: records, exercises: EX, avail: avail, lifter: lifter,
    render: render,
    back: function () { screen = null; tab = 'today'; render(); },
    activities: function () { screen = 'activities'; tab = 'today'; render(); },
    startLifting: function (plan) {
      if (!allowPrescription()) throw new Error("Safety hold is active");
      if (S.active) throw new Error('Finish or discard the existing lifting session first');
      if (!plan.items.length || plan.splitDay !== -1) throw new Error('Invalid hybrid plan');
      var now = Date.now();
      var next = Object.assign({}, S, { active: { id: now, start: now, note: plan.dayName,
        items: plan.items.map(function (it) { return { exId: it.exId, rest: it.rest, note: it.note, sets: newSets(it) }; }) } });
      persistState(next);
      screen = null; tab = 'today'; render();
    }
  });
  if (!S.settings.cycleStart) { S.settings.cycleStart = Date.now(); save(); }
  function blockWeek() { return S.settings.autoDeload ? LH.cycleWeek(S.settings.cycleStart, Date.now()) : 0; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

  // ---------- helpers ----------
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var fmt = LH.fmt;
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }
  function dateStr(ms) { return new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); }
  function avail() { return { gear: S.settings.gear, dbMax: S.settings.dbMax, kbMax: S.settings.kbMax }; }
  function lifter() { return !Safety.held(S) && Safety.policy(S).estimates && LH.lifterComplete(S.settings.lifter) ? S.settings.lifter : null; }

  /** Every saved working set as a flat record, oldest first (what the engine reads). */
  function records() {
    var out = [];
    S.workouts.forEach(function (w) {
      w.items.forEach(function (it) {
        var e = BY[it.exId]; if (!e) return;
        it.sets.forEach(function (s) {
          if (!s.done || s.warm) return;
          out.push({ workoutId: w.id, start: w.start, exerciseId: e.id, name: e.name, muscle: e.muscle, secondary: e.secondary, w: s.w, reps: s.r, rpe: s.rpe });
        });
      });
    });
    return out.sort(function (a, b) { return a.start - b.start; });
  }
  var PATTERN = {}; EX.forEach(function (e) { PATTERN[e.id] = e.pattern; });
  /** The character sheet (Android CharacterEngine port). Body weight = latest weigh-in, else the lifter profile. */
  function heroNow() {
    var ws = S.workouts.map(function (w) {
      var vol = 0; w.items.forEach(function (it) { vol += LH.volume(it.sets); }); return { start: w.start, vol: vol, note: w.note || '' };
    });
    var wi = S.weighIns.slice().sort(function (a, b) { return a.day < b.day ? -1 : 1; });
    var bw = wi.length ? wi[wi.length - 1].lb : S.settings.lifter.bw;
    return LH.hero(records(), ws, wi.map(function (x) { return x.day; }), PATTERN,
      { goal: S.settings.goal, rankStyle: S.settings.rankStyle, bw: bw, sex: S.settings.lifter.sex }, Date.now());
  }

  // ---------- rest timer (on screen; iPhone web apps can't alarm with the screen off) ----------
  var restEnd = 0, restTick = null, audio = null, beeped = false;
  function unlockAudio() {
    if (audio) return;
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
  }
  function beep() {
    if (!audio) return;
    try {
      [0, 0.35, 0.7].forEach(function (d) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.25, audio.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d + 0.25);
        o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.3);
      });
    } catch (e) { }
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  }
  function startRest(sec) {
    restEnd = Date.now() + sec * 1000; beeped = false;
    S.restEnd = restEnd; if (!save()) return; drawRest();
  }
  function stopRest() { restEnd = 0; S.restEnd = 0; if (!save()) return; drawRest(); }
  function drawRest() {
    var el = $('#rest');
    document.body.classList.toggle('resting', !!restEnd);
    if (!restEnd) { el.hidden = true; clearInterval(restTick); restTick = null; return; }
    el.hidden = false;
    if (!restTick) restTick = setInterval(drawRest, 250);
    var left = Math.ceil((restEnd - Date.now()) / 1000);
    if (left <= 0) {
      if (!beeped) { beeped = true; beep(); }
      el.className = 'over';
      el.innerHTML = '<div class="t">Rest over</div><button class="pri small" data-a="restStop">OK</button>';
      if (left < -60) stopRest();
      return;
    }
    el.className = '';
    var m = Math.floor(left / 60), s = left % 60;
    el.innerHTML = '<div class="t">' + m + ':' + (s < 10 ? '0' : '') + s + '</div>' +
      '<button class="small" data-a="restAdd" data-v="-15">-15</button><button class="small" data-a="restAdd" data-v="15">+15</button>' +
      '<button class="small ghost" data-a="restStop">Skip</button>';
  }
  if (S.restEnd && S.restEnd > Date.now() - 60000) { restEnd = S.restEnd; beeped = S.restEnd < Date.now(); }

  // ---------- plan ----------
  function makePlan(seed) {
    if (!allowPrescription()) return;
    var st = S.settings, d = LH.splitDay(st.split, st.splitDay), n = (LH.SPLITS[st.split] || LH.SPLITS.AUTO).days.length;
    var idx = n ? ((st.splitDay % n) + n) % n : -1;
    var lockIds = d ? S.locks[LH.routineName(st.split, d)] : null;
    var locked = (lockIds || []).map(function (id) { return BY[id]; }).filter(function (e) { return e && LH.isAvailable(e, avail()); });
    if (d && locked.length) {
      S.plan = LH.fromExercises(locked, records(), st.goal, avail(), Date.now(), lifter());
      S.plan.dayName = d.name; S.plan.splitDay = idx; S.plan.locked = true;
    } else {
      S.plan = LH.generate(EX, records(), st.goal, st.minutes, avail(), Date.now(), seed == null ? Date.now() : seed, S.swapOuts, lifter(), d, idx);
    }
    LH.applyCycle(S.plan, blockWeek(), BY);
    if (!save()) return;
  }
  // ---------- routines + program templates ----------
  // A routine = { id, name, items: [{ exId, sets, reps, note }] }; sets/reps 0 = app decides from your goal.
  var PROGRAMS = window.LH_PROGRAMS || [];
  var BYNAME = {}; EX.forEach(function (e) { BYNAME[e.name.toLowerCase()] = e; });
  var screen = null, openProg = null, rd = null; // rd = routine being edited (a copy)
  function routineNamed(n) { return S.routines.filter(function (r) { return r.name === n; })[0]; }
  function progRoutineName(t, d) { return t.name + ': ' + d.name; }
  function hasProgram(t) { return t.days.every(function (d) { return !!routineNamed(progRoutineName(t, d)); }); }
  function putRoutine(name, items, replaceId, state) {
    state = state || S;
    name = String(name || '').trim().slice(0, 60);
    if (!name || !items.length) return;
    state.routines = state.routines.filter(function (r) { return r.id !== replaceId && r.name !== name; });
    state.routines.push({ id: Date.now() + Math.floor(Math.random() * 1000), name: name, items: items.map(function (x) { return { exId: x.exId, sets: x.sets || 0, reps: x.reps || 0, note: x.note || '' }; }) });
    state.routines.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
  }
  function useProgram(t) {
    var missing = [];
    t.days.forEach(function (d) {
      var items = [];
      d.items.forEach(function (pi) {
        var e = BYNAME[pi.ex.toLowerCase()];
        if (e) items.push({ exId: e.id, sets: pi.sets, reps: pi.reps, note: pi.note }); else missing.push(pi.ex);
      });
      putRoutine(progRoutineName(t, d), items);
    });
    if (!save()) return;
    return missing;
  }
  function loadRoutine(r) {
    if (!allowPrescription()) return;
    var items = r.items.filter(function (x) { return BY[x.exId]; });
    S.plan = LH.routinePlan(items.map(function (x) { return BY[x.exId]; }), records(), S.settings.goal, avail(), Date.now(), lifter(),
      items.map(function (x) { return (x.sets || x.reps || x.note) ? { sets: x.sets, reps: x.reps, note: x.note } : null; }), blockWeek(), BY);
    S.plan.dayName = r.name;
    if (!save()) return;
  }

  function viewPrograms() {
    var h = '<div class="row" style="margin-bottom:8px"><button class="small ghost" data-a="scrBack">‹ Back</button><h2 style="margin:0">Program templates</h2></div>' +
      '<div class="dim" style="margin-bottom:10px">Every template is editable. Swap exercises, adjust volume, save your own. Using one adds each day to My routines.</div>';
    PROGRAMS.forEach(function (t, k) {
      var open = openProg === k, added = hasProgram(t);
      h += '<div class="card"><div data-a="progOpen" data-v="' + k + '" style="cursor:pointer"><div class="lbl acc">' + esc(t.level.toUpperCase()) + '</div>' +
        '<h3 style="margin:2px 0">' + esc(t.name) + '</h3><div class="dim">' + esc(t.blurb) + '</div>' +
        (added ? '<div style="color:var(--ok);margin-top:4px">In My routines</div>' : '') +
        (open ? '' : '<div class="dim" style="margin-top:4px">' + t.days.length + ' days · tap to see the lifts</div>') + '</div>';
      if (open) {
        t.days.forEach(function (d) {
          h += '<div style="margin-top:10px"><b class="acc">' + esc(d.name) + '</b>' + d.items.map(function (pi) {
            return '<div class="row sp"><span>' + esc(pi.ex) + '</span><b>' + pi.sets + ' x ' + pi.reps + '</b></div>';
          }).join('') + '</div>';
        });
        h += '<button class="pri wide" style="margin-top:12px" data-a="progUse" data-v="' + k + '">' + (added ? 'Reset to template' : 'Use program') + '</button>';
      }
      h += '</div>';
    });
    return h;
  }

  function viewRoutineEdit() {
    var h = '<div class="row" style="margin-bottom:8px"><button class="small ghost" data-a="scrBack">‹ Back</button><h2 style="margin:0">Edit routine</h2></div>' +
      '<label class="f">Name</label><input id="rName" value="' + esc(rd.name) + '" maxlength="60">' +
      '<div class="dim" style="margin:6px 0 10px">Sets/reps "auto" = the app decides from your goal. Hit every rep and the weight goes up next time.</div>';
    rd.items.forEach(function (x, i) {
      var e = BY[x.exId]; if (!e) return;
      function step(key, label) {
        return '<span class="dim">' + label + '</span><button class="small ghost" data-a="rStep" data-v="' + key + '" data-i="' + i + '" data-j="-1">−</button>' +
          '<b style="min-width:34px;display:inline-block;text-align:center">' + (x[key] ? x[key] : 'auto') + '</b>' +
          '<button class="small ghost" data-a="rStep" data-v="' + key + '" data-i="' + i + '" data-j="1">+</button>';
      }
      h += '<div class="card" style="margin:8px 0"><div class="row sp"><div><h3>' + esc(e.name) + '</h3><div class="dim">' + esc(e.muscle) + '</div></div>' +
        '<div class="row"><button class="small ghost" data-a="rMove" data-i="' + i + '" data-j="-1"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button class="small ghost" data-a="rMove" data-i="' + i + '" data-j="1"' + (i === rd.items.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button class="small ghost" data-a="rRm" data-i="' + i + '">✕</button></div></div>' +
        '<div class="row" style="margin-top:6px;align-items:center;flex-wrap:wrap">' + step('sets', 'Sets') + step('reps', 'Reps') +
        '<button class="small" data-a="rSwap" data-i="' + i + '">Swap</button></div>' +
        (x.note ? '<div class="dim" style="margin-top:4px">' + esc(x.note) + '</div>' : '') + '</div>';
    });
    h += '<button class="wide" data-a="rAdd">+ Add exercise</button>' +
      '<div class="row" style="margin-top:12px"><button style="flex:1" data-a="rSaveNew"' + (rd.items.length ? '' : ' disabled') + '>Save as new</button>' +
      '<button class="pri" style="flex:1" data-a="rSave"' + (rd.items.length ? '' : ' disabled') + '>Save</button></div>';
    return h;
  }

  function routinesCard() {
    var h = '<div class="card"><h2>My routines</h2><button class="wide" data-a="programs">📋 Program templates (5x5, 5/3/1, PPL...)</button>';
    if (!S.routines.length) h += '<div class="dim" style="margin-top:8px">No routines yet. Pick a program template to get started.</div>';
    S.routines.forEach(function (r) {
      h += '<div class="row sp" style="margin-top:8px;align-items:center"><div style="flex:1;cursor:pointer" data-a="rLoad" data-v="' + r.id + '"><b>' + esc(r.name) + '</b>' +
        '<div class="dim">' + r.items.length + ' exercises · tap to load</div></div>' +
        '<button class="small ghost" data-a="rEdit" data-v="' + r.id + '">✎</button><button class="small ghost" data-a="rDel" data-v="' + r.id + '">✕</button></div>';
    });
    return h + '</div>';
  }

  function replanItem(i, exId) {
    var e = BY[exId], recs = records().filter(function (r) { return r.exerciseId === exId; });
    S.plan.items[i] = LH.planned(e, recs, S.settings.goal, avail(), Date.now(), lifter());
  }

  function commitRoutineDraft(newName) {
    if (!rd || !rd.items.length) return;
    var editor = rd, next = JSON.parse(JSON.stringify(S));
    var nameInput = document.getElementById('rName');
    if (!newName && nameInput) rd.name = nameInput.value;
    var name = newName || rd.name;
    if (!String(name).trim()) { toast('Enter a routine name'); return; }
    putRoutine(name, rd.items, newName ? null : rd.id, next);
    if (!newName && rd.id != null) next.routines.find(function (r) { return r.name === String(name).trim().slice(0,60); }).id = rd.id;
    try { persistState(next, 'routine'); }
    catch (e) {
      saveFailure(e, function () {
        if (rd !== editor) {
          saveFailure(new Error('The routine editor changed. Open the original draft before retrying; no routine was overwritten.'), null, false, 'routine'); return;
        }
        commitRoutineDraft(newName);
      }, false, 'routine'); return;
    }
    rd = null; screen = null; toast('Routine saved'); render();
  }
  function discardWorkout(expectedId) {
    if (!S.active || S.active.id !== expectedId) {
      saveFailure(new Error('The active workout changed. The original discard was not applied to another session.'), null, false, 'discard'); return;
    }
    var next = JSON.parse(JSON.stringify(S)); next.active = null; next.restEnd = 0;
    try { persistState(next, 'discard'); }
    catch (e) { saveFailure(e, function () { discardWorkout(expectedId); }, false, 'discard'); return; }
    clearSaveFailure('finish'); restEnd = 0; drawRest(); render();
  }

  function newSets(item) {
    return item.sets.map(function (s) { return { w: s.w, r: s.r, rpe: null, done: false }; });
  }
  function startWorkout(items) {
    if (items.length && !allowPrescription()) return;
    if (S.active) { toast('Finish the existing workout first.'); return; }
    var next = JSON.parse(JSON.stringify(S));
    if (S.plan && items === S.plan.items && S.plan.splitDay >= 0) {
      next.settings.splitDay = (S.plan.splitDay + 1) % (LH.SPLITS[S.settings.split].days.length || 1);
    }
    next.active = { id: Date.now(), start: Date.now(), items: items.map(function (it) {
      return { exId: it.exId, rest: it.rest, note: it.note, sets: newSets(it) };
    }) };
    try { persistState(next, 'start'); } catch (e) { saveFailure(e, function () { startWorkout(items); }, false, 'start'); return; }
    tab = 'today'; render();
  }

  function addExercise(exId) {
    var recs = records().filter(function (r) { return r.exerciseId === exId; });
    var p = Safety.held(S) ? { sets: [{w:null,r:null}], rest:60, note:'Manual record only. Safety hold remains active.' } : LH.planned(BY[exId], recs, S.settings.goal, avail(), Date.now(), lifter());
    S.active.items.push({ exId: exId, rest: p.rest, note: p.note, sets: newSets(p) });
    if (!save()) return;
  }
  function suggestion(it) {
    if (Safety.held(S)) return null;
    var e = BY[it.exId];
    if (!e.gear.length) return null;
    if (records().some(function (r) { return r.exerciseId === e.id && (r.w || 0) > 0; })) return null;
    var g = LH.guess(e, lifter()); if (g == null) return null;
    var c = LH.capFor(e, avail()); return c ? Math.min(g, c) : g;
  }
  function workingTop(it) {
    var ws = it.sets.filter(function (s) { return !s.warm && s.w > 0; });
    return ws.length ? Math.max.apply(null, ws.map(function (s) { return s.w; })) : (suggestion(it) || 0);
  }
  function warmupsAllowed(it) {
    if (Safety.held(S)) return [];
    if (it.sets.some(function (s) { return s.warm; })) return [];
    if (it.sets.some(function (s) { return !s.warm && s.done; })) return [];
    return LH.warmupsFor(BY[it.exId], workingTop(it), S.settings.bar);
  }
  function finishWorkout(expectedId) {
    if (!S.active || (expectedId != null && S.active.id !== expectedId)) {
      saveFailure(new Error('The active workout changed. No other session was finished.'), null, false, 'finish'); return;
    }
    expectedId = S.active.id;
    var next = JSON.parse(JSON.stringify(S)), w = next.active;
    w.items.forEach(function (it) { it.sets = it.sets.filter(function (s) { return s.done; }); });
    w.items = w.items.filter(function (it) { return it.sets.length; }); w.end = Date.now();
    var before = heroNow();
    if (w.items.length) next.workouts.push(w);
    next.active = null; next.plan = null; next.restEnd = 0;
    try { persistState(next, 'finish'); } catch (e) { saveFailure(e, function () { finishWorkout(expectedId); }, false, 'finish'); return; }
    restEnd = 0; drawRest();
    if (!w.items.length) { toast('No checked sets, nothing saved'); render(); return; }
    var vol = 0; w.items.forEach(function (it) { vol += LH.volume(it.sets); });
    toast('Saved. Volume ' + Math.round(vol).toLocaleString() + ' lb');
    tab = 'history'; render(); xpReport(before);
  }

  // ---------- timed workouts (Tabata, EMOM, AMRAP, intervals) ----------
  var timer = null, tTick = null, wakeLock = null;

  function newTimer(format, seed) {
    seed = seed || Date.now();
    return { stage: 'setup', format: format, work: 40, rest: 20, rounds: 10, minutes: 12, seed: seed,
      ex: LH.timedPick(EX, avail(), LH.TIMER[format].n, seed).map(function (e) { return e.id; }), res: {}, amrap: 0 };
  }
  function tSettings() { return { format: timer.format, work: timer.work, rest: timer.rest, rounds: timer.rounds, minutes: timer.minutes }; }
  function tNames() { return timer.ex.map(function (id) { return BY[id].name; }); }
  function tone(freq, dur) {
    if (!audio) return;
    try {
      var o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.3, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      o.start(); o.stop(audio.currentTime + dur + 0.05);
    } catch (e) { }
  }
  function tElapsed() { return ((timer.paused || Date.now()) - timer.start - timer.pausedTotal) / 1000; }
  function tStart() {
    if (!allowPrescription()) return;
    if (!timer.ex.length) { toast('Add at least one exercise'); return; }
    if (audio && audio.state === 'suspended') audio.resume();
    timer.ph = LH.phases(tSettings(), tNames());
    timer.stage = 'run'; timer.start = Date.now(); timer.pausedTotal = 0; timer.paused = 0; timer.lastIdx = -1; timer.lastSec = -1;
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; }).catch(function () { }); } catch (e) { }
    clearInterval(tTick); tTick = setInterval(tDraw, 200);
    render();
  }
  function tStop(toResults) {
    clearInterval(tTick); tTick = null;
    if (wakeLock) { try { wakeLock.release(); } catch (e) { } wakeLock = null; }
    if (toResults) { timer.stage = 'done'; timer.end = Date.now(); tone(1320, 0.6); if (navigator.vibrate) navigator.vibrate([300, 100, 300]); }
    render();
  }
  function tDraw() {
    if (!timer || timer.stage !== 'run') return;
    var at = LH.phaseAt(timer.ph, Math.floor(tElapsed()));
    if (!at) { tStop(true); return; }
    var p = timer.ph[at[0]], left = at[1];
    if (!timer.paused) {
      if (at[0] !== timer.lastIdx) { if (timer.lastIdx >= 0) tone(p.work ? 1175 : 660, 0.45); if (navigator.vibrate) navigator.vibrate(p.work ? 200 : 80); timer.lastIdx = at[0]; }
      if (left <= 3 && left !== timer.lastSec) tone(880, 0.12);
      timer.lastSec = left;
    }
    var el = $('#tclock'); if (!el) return;
    var total = LH.totalSeconds(timer.ph), done = Math.min(total, tElapsed());
    var m = Math.floor(left / 60), sx = left % 60;
    el.className = 'tclock ' + (p.work ? 'work' : 'rest') + (timer.paused ? ' paused' : '');
    el.innerHTML = '<div class="tl">' + esc(timer.paused ? 'PAUSED' : p.work ? 'GO' : 'REST') + '</div>' +
      '<div class="tt">' + m + ':' + (sx < 10 ? '0' : '') + sx + '</div><div class="tn">' + esc(p.label) + '</div>' +
      '<div class="dim">' + (p.round ? (timer.format === 'EMOM' ? 'Minute ' : 'Round ') + p.round + ' · ' : '') + 'Total left ' +
      Math.floor((total - done) / 60) + ':' + ('0' + Math.floor((total - done) % 60)).slice(-2) + '</div>' +
      '<div class="bar" style="margin-top:10px"><i style="width:' + (100 * done / total).toFixed(1) + '%"></i></div>';
  }
  function tBestKey() { return LH.timerKey(LH.timerSummary(tSettings(), timer.ex.length, timer.ph || LH.phases(tSettings(), tNames()))); }
  function tBestLine() {
    var key = tBestKey(), prev = LH.timerBests(S.workouts).filter(function (b) { return b.label === key; });
    var amrap = timer.format === 'AMRAP' && timer.amrap > 0;
    var score = amrap ? timer.amrap : timer.ex.reduce(function (a, id) { return a + ((timer.res[id] || {}).r || 0); }, 0);
    var unit = amrap ? 'rounds' : 'reps', p = prev.filter(function (b) { return b.unit === unit; })[0];
    if (!score) return p ? 'Your best: ' + p.score + ' ' + unit : '';
    if (!p) return 'First time on this setup: ' + score + ' ' + unit;
    return score > p.score ? '<b class="ok">NEW BEST! ' + score + ' ' + unit + ' (was ' + p.score + ')</b>' : 'Best: ' + p.score + ' ' + unit + ' · today ' + score;
  }
  function viewTimer() {
    var T = timer, f = LH.TIMER[T.format], h = '';
    if (T.stage === 'setup') {
      h += '<div class="card"><div class="row sp"><h2>Timed workout</h2><button class="small ghost" data-a="tCancel">Cancel</button></div><div class="seg">' +
        Object.keys(LH.TIMER).map(function (k) { return '<button class="' + (k === T.format ? 'on' : '') + '" data-a="tFmt" data-v="' + k + '">' + LH.TIMER[k].label + '</button>'; }).join('') +
        '</div><div class="dim" style="margin-top:6px">' + esc(f.blurb) + '</div>';
      function step(label, key, by, unit) {
        return '<div class="row sp step"><span>' + label + '</span><span class="row"><button class="small" data-a="tStep" data-v="' + key + '" data-i="' + (-by) + '">−</button><b>' + T[key] + ' ' + unit +
          '</b><button class="small" data-a="tStep" data-v="' + key + '" data-i="' + by + '">+</button></span></div>';
      }
      if (T.format === 'EMOM' || T.format === 'AMRAP') h += step('Length', 'minutes', 1, 'min');
      if (T.format === 'INTERVALS') h += step('Work', 'work', 5, 's') + step('Rest', 'rest', 5, 's') + step('Rounds', 'rounds', 1, '');
      var ph = LH.phases(tSettings(), tNames());
      h += '<div class="dim" style="margin-top:8px">Total about ' + Math.ceil((LH.totalSeconds(ph) - 10) / 60) + ' min</div></div>';
      h += '<div class="card"><h2>Exercises</h2>' + (T.ex.length ? '' : '<div class="dim">None fit your gear. Add one below or check Settings → Gear.</div>') +
        T.ex.map(function (id, i) {
          var e = BY[id];
          return '<div class="row sp exrow"><div><b>' + (i + 1) + '. ' + esc(e.name) + '</b><div class="dim small">' + esc(e.muscle) + '</div></div><span class="row">' +
            '<button class="small" data-a="tSwap" data-i="' + i + '">Swap</button><button class="small ghost" data-a="info" data-v="' + id + '">ⓘ</button>' +
            '<button class="small ghost" data-a="tRm" data-i="' + i + '">✕</button></span></div>';
        }).join('') +
        '<div class="row" style="margin-top:8px"><button class="small" data-a="tAdd">+ Add</button><button class="small ghost" data-a="tShuffle">Reshuffle</button></div></div>';
      var bests = LH.timerBests(S.workouts);
      if (bests.length) h += '<div class="card"><div class="lbl">YOUR BESTS</div>' + bests.slice(0, 5).map(function (b) {
        return '<div class="row sp"><span>' + esc(b.label) + '</span><b class="acc">' + b.score + ' ' + b.unit + '</b></div>';
      }).join('') + '</div>';
      h += '<button class="pri wide big" data-a="tGo">Start</button><div class="dim" style="margin-top:6px">Keep this screen open: the beeps only play while it is.</div>';
      return h;
    }
    if (T.stage === 'run') {
      h += '<div id="tclock" class="tclock"></div>';
      if (T.format === 'AMRAP') h += '<button class="wide big" data-a="tRound">+1 round (' + T.amrap + ')</button>';
      h += '<div class="card"><div class="lbl">CIRCUIT</div>' + tNames().map(function (n, i) { return '<div>' + (i + 1) + '. ' + esc(n) + '</div>'; }).join('') + '</div>';
      h += '<div class="row"><button style="flex:2" data-a="tPause">' + (T.paused ? 'Resume' : 'Pause') + '</button><button class="danger" style="flex:1" data-a="tEnd">End</button></div>';
      setTimeout(tDraw, 0);
      return h;
    }
    h += '<div class="card"><h2>Done: ' + esc(LH.timerSummary(tSettings(), T.ex.length, T.ph)) + '</h2>' +
      (T.format === 'AMRAP' ? '<div>Rounds counted: <b class="acc">' + T.amrap + '</b></div>' : '') +
      '<div class="dim">Enter total reps (or calories) for each exercise. Weight is optional.</div></div>';
    T.ex.forEach(function (id, i) {
      var r = T.res[id] || {};
      h += '<div class="card"><h3>' + esc(BY[id].name) + '</h3><div class="row"><input inputmode="numeric" placeholder="total reps" value="' + (r.r || '') + '" data-tr="r" data-v="' + id + '">' +
        '<input inputmode="decimal" placeholder="lb (optional)" value="' + (r.w || '') + '" data-tr="w" data-v="' + id + '"></div></div>';
    });
    h += '<div class="card" id="tbest">' + tBestLine() + '</div>' +
      '<div class="row"><button class="pri" style="flex:2" data-a="tSave">Save</button><button class="danger" style="flex:1" data-a="tDiscard">Discard</button></div>';
    return h;
  }
  function tSave() {
    if (!timer) return;
    var T = timer;
    var items = T.ex.filter(function (id) { return (T.res[id] || {}).r > 0; }).map(function (id) {
      var r = T.res[id]; return { exId: id, rest: 0, note: '', sets: [{ w: r.w > 0 ? r.w : null, r: r.r, rpe: null, done: true }] };
    });
    if (!items.length) { toast('Enter reps for at least one exercise'); return; }
    var note = LH.timerSummary(tSettings(), T.ex.length, T.ph) + (T.format === 'AMRAP' && T.amrap > 0 ? ', ' + T.amrap + ' rounds' : '');
    var before = heroNow(), next = JSON.parse(JSON.stringify(S));
    next.workouts.push({ id: Date.now(), start: T.start, end: Math.max(T.end || Date.now(), T.start + 60000), note: note, items: items });
    try { persistState(next, 'timer'); } catch (e) { saveFailure(e, function () {
      if (timer !== T) { saveFailure(new Error('The timer changed. No replacement timer was saved by an old retry.'), null, false, 'timer'); return; }
      tSave();
    }, false, 'timer'); return; }
    timer = null; toast('Saved'); tab = 'history'; render(); xpReport(before);
  }

  // ---------- PR alerts ----------
  var prTimer = null;

  function checkPr(it, s) {
    var e = BY[it.exId];
    var prev = records().filter(function (r) { return r.exerciseId === e.id; });
    var session = it.sets.filter(function (x) { return x !== s && x.done && !x.warm; }).map(function (x) { return [x.w, x.r]; });
    var hit = LH.prCheck(e.name, s.w, s.r, prev, session);
    if (!hit) return;
    var el = $('#pr');
    el.innerHTML = '<span class="cup">🏆</span><b>' + esc(hit.message) + '</b>';
    el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    if (navigator.vibrate) navigator.vibrate([60, 60, 120]);
    clearTimeout(prTimer); prTimer = setTimeout(hidePr, 6000);
  }
  function hidePr() { clearTimeout(prTimer); var el = $('#pr'); el.hidden = true; el.classList.remove('show'); }

  // ---------- supersets ----------
  /** Pair item i with the next one, or split it out if it's already paired. */
  function toggleSuperset(i) {
    var items = S.active.items, me = items[i];
    var paired = me.ss != null && items.some(function (x, k) { return k !== i && x.ss === me.ss; });
    if (paired) {
      var g = me.ss; delete me.ss;
      var left = items.filter(function (x) { return x.ss === g; });
      if (left.length === 1) delete left[0].ss;
      return;
    }
    var next = items[i + 1]; if (!next) return;
    var grp = next.ss != null ? next.ss : Date.now();
    me.ss = grp; next.ss = grp;
  }

  function noteSheet(id) {
    var cur = S.notes[id] || '';
    sheet('<h2>Setup note: ' + esc(BY[id].name) + '</h2><div class="dim">Shows every time you do this lift.</div>' +
      '<input id="noteIn" maxlength="120" style="margin-top:10px" placeholder="e.g. seat 4, pin at 12, use the 50s" value="' + esc(cur) + '">' +
      '<div class="row" style="margin-top:12px"><button class="pri" style="flex:2" data-a="noteSave" data-v="' + id + '">Save</button>' +
      (cur ? '<button style="flex:1" data-a="noteClear" data-v="' + id + '">Clear</button>' : '') +
      '<button class="ghost" style="flex:1" data-a="close">Cancel</button></div>');
    setTimeout(function () { var x = $('#noteIn'); if (x) x.focus(); }, 50);
  }

  // ---------- views ----------
  var tab = 'today', openWorkout = null;

  function header() {
    var hr = heroNow();
    var name = S.settings.name ? esc(S.settings.name) : 'Lifter';
    $('#top').innerHTML = '<div class="toprow">' + LH_AVATAR.svg(hr, { width: 36, height: 52 }) + '<div style="flex:1"><h1>LIFT <b>HUB</b></h1><div class="sub">' + name + ' · Lv ' + hr.level + ' ' + esc(hr.rank) +
      ' · ' + hr.into + '/' + hr.need + ' XP' + (hr.streak ? ' · 🔥 ' + hr.streak + ' wk' : '') + '</div><div class="bar" style="margin-top:6px"><i style="width:' + Math.round(100 * hr.into / hr.need) + '%"></i></div></div></div>';
  }

  function goalSeg() {
    return '<div class="seg">' + GOAL_KEYS.map(function (g) {
      return '<button class="' + (S.settings.goal === g ? 'on' : '') + '" data-a="goal" data-v="' + g + '">' + LH.GOALS[g] + '</button>';
    }).join('') + '</div>';
  }

  function profileCard() {
    if (LH.lifterComplete(S.settings.lifter)) return '';
    return '<div class="card"><h2>Get suggested weights</h2><div class="dim">Set sex, experience and body weight once. ' +
      'Optional estimates are off until enabled in Safety / estimates. They are not tested strength.</div><div style="margin-top:10px"><button class="pri" data-a="profile">Set lifter profile</button></div></div>';
  }

  function workoutStats(w) {
    var vol = 0, sets = 0;
    w.items.forEach(function (it) { vol += LH.volume(it.sets); sets += it.sets.filter(function (x) { return x.done && !x.warm; }).length; });
    return { start: w.start, vol: vol, sets: sets };
  }
  function weeklyCard() {
    var wk = LH.weekly(S.workouts.map(workoutStats), records(), Date.now());
    var line = wk.lastWorkouts === 0 && wk.workouts === 0 ? "No workouts last week or this week yet. Today's a good day to start." :
      wk.changePct == null ? 'Last week: ' + wk.lastWorkouts + ' workout' + (wk.lastWorkouts === 1 ? '' : 's') + '.' :
      'Last week: ' + wk.lastWorkouts + ' workout' + (wk.lastWorkouts === 1 ? '' : 's') + ', ' + Math.round(wk.lastVolume).toLocaleString() +
      ' lb. Volume ' + (wk.changePct >= 0 ? '+' : '') + wk.changePct + '% so far.';
    return '<div class="card"><div class="lbl">THIS WEEK</div><div class="stats">' +
      stat(wk.workouts, 'Workouts') + stat(Math.round(wk.volume).toLocaleString(), 'lb volume') + stat(wk.prs.length, wk.prs.length === 1 ? 'New PR' : 'New PRs') +
      '</div><div style="margin-top:8px">' + line + '</div>' +
      (wk.prs.length ? '<div class="ok small" style="margin-top:4px">PRs: ' + esc(wk.prs.slice(0, 4).join(', ')) + (wk.prs.length > 4 ? ' +' + (wk.prs.length - 4) + ' more' : '') + '</div>' : '') + '</div>';
  }
  function blockCard() {
    var w = blockWeek(); if (!w) return '';
    return '<div class="card' + (w === LH.SCIENCE.BLOCK_WEEKS ? ' lock' : '') + '"><div class="lbl">WEEK ' + w + ' OF ' + LH.SCIENCE.BLOCK_WEEKS + ' · ' +
      LH.cyclePhase(w).toUpperCase() + ' · RPE ' + LH.targetRpe(w) + '</div><div>' + esc(LH.weekBlurb(w)) + '</div></div>';
  }
  function hardSetsCard() {
    var recs = records(), now = Date.now(), sets = LH.weeklySets(recs, now), freq = LH.weeklyFrequency(recs, now), SC = LH.SCIENCE;
    return '<div class="card"><h2>Hard sets this week</h2><div class="dim">Target ' + SC.SETS_MIN + '-' + SC.SETS_MAX + ' per muscle, each muscle ' + SC.FREQ + 'x.</div><div style="margin-top:8px">' +
      LH.MUSCLES.map(function (m) {
        var x = sets[m] || 0, f = freq[m] || 0;
        var st = x >= SC.SETS_MAX ? 'max' : x >= SC.SETS_MIN ? 'on target' : fmt(SC.SETS_MIN - x) + ' to go';
        var col = x >= SC.SETS_MAX ? 'var(--bad)' : x >= SC.SETS_MIN ? 'var(--ok)' : 'var(--acc)';
        return '<div style="margin:6px 0"><div class="row sp small"><span>' + m + '</span><span class="dim">' + fmt(x) + ' · ' + f + 'x · ' + st + '</span></div>' +
          '<div class="bar"><i style="width:' + Math.min(100, 100 * x / SC.SETS_MAX) + '%;background:' + col + '"></i></div></div>';
      }).join('') + '</div><div class="dim small">Helper muscles count half a set. Warm-ups don\'t count. Week runs Monday to Sunday.</div></div>';
  }
  function scienceCard() {
    var SC = LH.SCIENCE;
    return '<div class="card"><h2>Why it trains you this way</h2>' + (sciOpen
      ? SC.rules.map(function (r, i) {
          return '<div style="margin-top:10px"><b class="acc">' + (i + 1) + '. ' + esc(r.title) + '</b><div>' + esc(r.inApp) + '</div><div class="dim small">Source: ' + esc(r.source) + '</div></div>';
        }).join('') + '<div class="dim small" style="margin-top:10px">' + esc(SC.credit) + '</div><button class="small ghost" style="margin-top:8px" data-a="sci">Close</button>'
      : '<div class="dim">' + SC.rules.length + ' evidence-based rules with sources.</div><button class="small" style="margin-top:8px" data-a="sci">Read them</button>') + '</div>';
  }
  var sciOpen = false;
  function stat(v, label) { return '<div class="stat"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></div>'; }

  function viewToday() {
    if (screen === 'hybrid') return window.LH_HYBRID_UI.view();
    if (S.active) return viewLogger();
    if (timer) return viewTimer();
    if (screen === 'programs') return viewPrograms();
    if (screen === 'routine' && rd) return viewRoutineEdit();
    var st = S.settings, sp = LH.SPLITS[st.split] || LH.SPLITS.AUTO;
    var h = '<div class="card"><button class="wide" data-a="hybrid">Hybrid physique planner</button></div>' + '<div class="card"><button class="wide" data-a="activities">' + (S.activityDraft ? 'Resume activity / DEKA / Ruck' : 'Activities / DEKA / Ruck') + '</button></div>' + weeklyCard() + blockCard() + profileCard();
    var rec = LH.recovery(records(), Date.now());
    h += '<div class="card"><h2>Today\'s plan</h2>' + goalSeg() +
      '<label class="f">Minutes: <b class="acc">' + st.minutes + '</b></label>' +
      '<input type="range" min="20" max="120" step="5" value="' + st.minutes + '" data-in="minutes">' +
      '<label class="f">Split</label><div class="seg">' + Object.keys(LH.SPLITS).map(function (k) {
        return '<button class="' + (st.split === k ? 'on' : '') + '" data-a="split" data-v="' + k + '">' + LH.SPLITS[k].label + '</button>';
      }).join('') + '</div><div class="dim" style="margin-top:4px">' + esc(sp.blurb) + '</div>';
    var nextDay = LH.splitDay(st.split, st.splitDay);
    if (sp.days.length) {
      var cur = ((st.splitDay % sp.days.length) + sp.days.length) % sp.days.length;
      h += '<label class="f">Next day (tap to change)</label><div class="seg">' + sp.days.map(function (d, i) {
        return '<button class="' + (i === cur ? 'on' : '') + '" data-a="splitDay" data-v="' + i + '">' + esc(d.name) +
          (S.locks[LH.routineName(st.split, d)] ? ' 🔒' : '') + '</button>';
      }).join('') + '</div>';
    }
    if (!S.plan) {
      h += '<div style="margin-top:12px"><button class="pri wide" data-a="gen">' + (nextDay ? 'Build ' + esc(nextDay.name) + ' workout' : 'Build my workout') + '</button></div>';
    } else if (!S.plan.items.length) {
      h += '<p class="dim">Nothing fits. Add gear in Settings or allow more minutes.</p><button class="pri wide" data-a="gen">Try again</button>';
    } else {
      var title = S.plan.dayName ? esc(S.plan.dayName) + (S.plan.locked ? ' (locked)' : '') + ' · ' : '';
      h += '<div class="dim" style="margin:8px 0">' + title + 'About ' + S.plan.minutes + ' min · ' + LH.GOALS[S.plan.goal] + '</div>';
      S.plan.items.forEach(function (it, i) {
        var e = BY[it.exId], s = it.sets[0];
        var load = s.w ? fmt(s.w) + ' lb' + (LH.perHand(e) ? ' each' : '') : (e.gear.length ? 'pick weight' : 'bodyweight');
        h += '<div class="card" style="margin:8px 0"><div class="row sp"><div><h3>' + esc(e.name) + '</h3><div class="dim">' +
          it.sets.length + ' x ' + s.r + ' · ' + load + ' · rest ' + it.rest + 's</div><div class="dim">' + esc(it.note) + '</div>' +
          (S.notes[e.id] ? '<div class="note">Setup: ' + esc(S.notes[e.id]) + '</div>' : '') + '</div></div>' +
          '<div class="row" style="margin-top:8px"><button class="small" data-a="swap" data-i="' + i + '">Swap</button>' +
          '<button class="small ghost" data-a="info" data-v="' + e.id + '">ⓘ Form</button>' +
          '<button class="small ghost" data-a="drop" data-i="' + i + '">Remove</button></div></div>';
      });
      if (S.plan.splitDay >= 0) {
        h += '<div class="card lock"><div><b>' + (S.plan.locked ? 'Locked in' : 'Like these picks?') + '</b></div><div class="dim">' +
          (S.plan.locked ? 'Every ' + esc(S.plan.dayName) + ' uses these lifts, with fresh weights each time.' :
            'Lock them in and every ' + esc(S.plan.dayName) + ' uses the same lifts (weights still progress).') + '</div>' +
          '<div class="row" style="margin-top:8px"><button class="small pri" data-a="lock">' + (S.plan.locked ? 'Update' : 'Lock in') + '</button>' +
          (S.plan.locked ? '<button class="small ghost" data-a="unlock">Unlock</button>' : '') + '</div></div>';
      }
      h += '<div class="row" style="margin-bottom:8px"><button class="small ghost" data-a="planSave">Save as routine</button><button class="small ghost" data-a="planClear">Close plan</button></div>';
      h += '<div class="row"><button class="pri" style="flex:2" data-a="start">Start workout</button><button style="flex:1" data-a="gen">' + (S.plan.locked ? 'Refresh' : 'Reshuffle') + '</button></div>';
    }
    h += '</div><div class="row"><button class="ghost" style="flex:1" data-a="empty">Start empty workout</button><button style="flex:1" data-a="timer">⏱ Timed workout</button></div>';
    h += '<div class="dim" style="margin:4px 2px 0">Timed: Tabata, EMOM, AMRAP, intervals.</div>';
    if (!S.plan) h += routinesCard();
    h += '<div class="card"><h2>Lifting-fatigue estimate</h2><p class="dim">From logged lifting sets and a fixed 72-hour decay only. Excludes running, rucking, sleep and symptoms. No logs means unknown, not fully recovered.</p><div class="muscles">' + LH.MUSCLES.map(function (m) {
      return '<div><div class="row sp"><span>' + m + '</span><span class="dim">' + (records().some(function(r){return r.muscle===m||(r.secondary||'').includes(m);}) ? rec[m] + '% estimate' : 'Unknown') + '</span></div><div class="bar"><i style="width:' + rec[m] + '%;background:' + (rec[m] >= 80 ? 'var(--ok)' : rec[m] >= 50 ? 'var(--acc)' : 'var(--bad)') + '"></i></div></div>';
    }).join('') + '</div></div>';
    return h;
  }

  function viewLogger() {
    var w = S.active, mins = Math.round((Date.now() - w.start) / 60000);
    var vol = 0; w.items.forEach(function (it) { vol += LH.volume(it.sets); });
    var h = '<div class="card"><div class="row sp"><h2>Workout</h2><span class="dim">' + mins + ' min · ' + Math.round(vol).toLocaleString() + ' lb</span></div>' +
      '<div class="dim">Check a set when done. Only checked sets are saved.</div></div>';
    var ssl = LH.supersetLabels(w.items);
    w.items.forEach(function (it, i) {
      var e = BY[it.exId], sug = suggestion(it), wu = warmupsAllowed(it), n = 0;
      var empty = it.sets.some(function (s) { return !s.done && !s.warm && !(s.w > 0); });
      h += '<div class="card' + (ssl[i] ? ' ss' : '') + '">' + (ssl[i] ? '<div class="lbl">SUPERSET ' + ssl[i] + '</div>' : '') + '<div class="row sp"><h3>' + esc(e.name) + '</h3><div class="row"><button class="small ghost" data-a="info" data-v="' + e.id + '">ⓘ Form</button><button class="small ghost" data-a="exMenu" data-i="' + i + '">⋯</button></div></div>' +
        '<div class="dim">' + esc(it.note || '') + '</div>' +
        (S.notes[e.id] ? '<div class="note" data-a="noteEdit" data-v="' + e.id + '">Setup: ' + esc(S.notes[e.id]) + '</div>'
          : '<div class="dim small" data-a="noteEdit" data-v="' + e.id + '" style="padding:4px 0">+ Setup note (seat, pin, dumbbells)</div>');
      if (sug && empty) h += '<div class="row" style="margin:6px 0"><span class="acc">Suggested start: ' + fmt(sug) + ' lb' + (LH.perHand(e) ? ' each hand' : '') + '</span><button class="small pri" data-a="fill" data-i="' + i + '">Fill</button></div>';
      if (wu.length) h += '<div style="margin:6px 0"><button class="small" data-a="warm" data-i="' + i + '">Warm-ups (' + wu.length + ')</button></div>';
      h += '<div class="hdr"><span>Set</span><span>lb</span><span>Reps</span><span>Effort</span><span></span></div>';
      it.sets.forEach(function (s, j) {
        var label = s.warm ? 'W' : String(++n), eff = LH.effortLabel(s.rpe);
        h += '<div class="set' + (s.done ? ' done' : '') + (s.warm ? ' warm' : '') + '"><span class="n">' + label + '</span>' +
          '<input inputmode="decimal" placeholder="' + (e.gear.length ? 'lb' : 'BW') + '" value="' + (s.w == null ? '' : fmt(s.w)) + '" data-set="w" data-i="' + i + '" data-j="' + j + '">' +
          '<input inputmode="numeric" placeholder="reps" value="' + (s.r == null ? '' : s.r) + '" data-set="r" data-i="' + i + '" data-j="' + j + '">' +
          (s.warm ? '<span></span>' : '<button class="eff ' + (eff || '') + '" data-a="eff" data-i="' + i + '" data-j="' + j + '">' + (eff || 'Effort') + '</button>') +
          '<button class="chk" data-a="check" data-i="' + i + '" data-j="' + j + '">' + (s.done ? '✓' : '') + '</button></div>';
        var pl = s.done ? null : LH.plateLine(e, s.w, S.settings.bar);
        h += '<div class="plate" id="pl-' + i + '-' + j + '"' + (pl ? '' : ' hidden') + '>' + esc(pl || '') + '</div>';
      });
      h += '<div class="row" style="margin-top:6px"><button class="small" data-a="addSet" data-i="' + i + '">+ Set</button>' +
        '<button class="small ghost" data-a="rmSet" data-i="' + i + '">- Set</button>' +
        (ssl[i] ? '<button class="small ghost" data-a="ssToggle" data-i="' + i + '">Unpair</button>' :
          i < w.items.length - 1 ? '<button class="small ghost" data-a="ssToggle" data-i="' + i + '">Superset</button>' : '') +
        '<span class="dim" style="margin-left:auto">' + (LH.restAfter(w.items, i) ? 'rest ' + it.rest + 's' : 'no rest') + '</span></div></div>';
    });
    h += '<button class="wide" data-a="addEx">+ Add exercise</button>' +
      '<div class="row" style="margin-top:12px"><button class="pri" style="flex:2" data-a="finish">Finish</button><button class="danger" style="flex:1" data-a="discard">Discard</button></div>';
    return h;
  }

  function viewHistory() {
    if (openWorkout != null) {
      var w = S.workouts.filter(function (x) { return x.id === openWorkout; })[0];
      if (!w) { openWorkout = null; return viewHistory(); }
      var h = '<button class="small ghost" data-a="back">← Back</button><div class="card"><h2>' + dateStr(w.start) + '</h2><div class="dim">' +
        Math.round(((w.end || w.start) - w.start) / 60000) + ' min</div>' + (w.note ? '<div style="margin-top:4px">' + esc(w.note) + '</div>' : '') + '</div>';
      w.items.forEach(function (it) {
        var e = BY[it.exId], n = 0;
        h += '<div class="card"><h3>' + esc(e ? e.name : '?') + '</h3>' + it.sets.map(function (s) {
          return '<div class="dim">' + (s.warm ? 'W' : ++n) + '. ' + (s.w ? fmt(s.w) + ' lb x ' : '') + (s.r || 0) + ' reps' + (s.warm ? ' (warm-up)' : LH.effortLabel(s.rpe) ? ' · ' + LH.effortLabel(s.rpe) : '') + '</div>';
        }).join('') + '</div>';
      });
      h += '<button class="danger wide" data-a="delWorkout" data-v="' + w.id + '">Delete this workout</button>';
      return h;
    }
    if (!S.workouts.length) return '<div class="card"><h2>No workouts yet</h2><div class="dim">Finish a workout and it shows up here.</div></div>';
    return S.workouts.slice().reverse().map(function (w) {
      var sets = 0, vol = 0;
      w.items.forEach(function (it) { sets += it.sets.filter(function (s) { return !s.warm; }).length; vol += LH.volume(it.sets); });
      return '<div class="card" data-a="openW" data-v="' + w.id + '"><div class="row sp"><h3>' + dateStr(w.start) + '</h3><span class="dim">' + sets + ' sets</span></div>' +
        (w.note ? '<div class="acc small">' + esc(w.note) + '</div>' : '') +
        '<div class="dim">' + w.items.map(function (it) { return esc(BY[it.exId] ? BY[it.exId].name : '?'); }).join(', ') + '</div>' +
        '<div class="dim">' + Math.round(vol).toLocaleString() + ' lb volume</div></div>';
    }).join('');
  }

  // ---------- charts (inline SVG) ----------
  function chart(points, unit) {
    if (points.length < 2) return '<div class="dim" style="margin-top:8px">Log this ' + (points.length ? 'once more' : 'a couple of times') + ' to see a trend.</div>';
    var W = 340, H = 170, L = 40, R = 10, T = 14, B = 26;
    var vs = points.map(function (p) { return p.v; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    var pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    var t0 = points[0].t, t1 = points[points.length - 1].t, span = Math.max(1, t1 - t0);
    function x(t) { return L + (W - L - R) * (t - t0) / span; }
    function y(v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); }
    var line = points.map(function (p, i) { return (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
    var area = line + ' L' + x(t1).toFixed(1) + ' ' + (H - B) + ' L' + x(t0).toFixed(1) + ' ' + (H - B) + ' Z';
    var bi = 0; points.forEach(function (p, i) { if (p.v >= points[bi].v) bi = i; });
    var g = '';
    [0, 0.5, 1].forEach(function (f) {
      var v = lo + (hi - lo) * f, yy = y(v).toFixed(1);
      g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" class="gl"/><text x="' + (L - 4) + '" y="' + (+yy + 4) + '" text-anchor="end">' + Math.round(v) + '</text>';
    });
    function d(t) { return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
    g += '<text x="' + L + '" y="' + (H - 6) + '">' + d(t0) + '</text><text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + d(t1) + '</text>';
    var dots = points.map(function (p) { return '<circle cx="' + x(p.t).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="3"/>'; }).join('');
    var bp = points[bi];
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Trend in ' + unit + '">' + g +
      '<path d="' + area + '" class="ar"/><path d="' + line + '" class="ln"/>' + dots +
      '<circle cx="' + x(bp.t).toFixed(1) + '" cy="' + y(bp.v).toFixed(1) + '" r="7" class="best"/></svg>';
  }
  function trendStats(points, unit) {
    if (!points.length) return '';
    var vs = points.map(function (p) { return p.v; }), last = vs[vs.length - 1], best = Math.max.apply(null, vs), ch = last - vs[0];
    function f(v) { return fmt(Math.round(v * 10) / 10); }
    return '<div class="stats">' + stat(f(last) + ' ' + unit, 'Latest') + stat(f(best) + ' ' + unit, 'Best') +
      stat(points.length < 2 ? '-' : (ch > 0 ? '+' : '') + f(ch) + ' ' + unit, 'Change') + '</div>';
  }

  var prog = { ex: null, metric: null, range: 'ALL' }, mKind = 'Waist';
  function progressCard(recs) {
    var ids = []; recs.forEach(function (r) { if (ids.indexOf(r.exerciseId) < 0) ids.push(r.exerciseId); });
    if (!ids.length) return '<div class="card"><h2>Lift progress</h2><div class="dim">Finish a workout to see charts.</div></div>';
    if (ids.indexOf(prog.ex) < 0) {
      var cnt = {}; recs.forEach(function (r) { cnt[r.exerciseId] = (cnt[r.exerciseId] || 0) + 1; });
      prog.ex = ids.sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
    }
    var mine = recs.filter(function (r) { return r.exerciseId === prog.ex; }), ms = LH.metricsFor(mine);
    if (ms.indexOf(prog.metric) < 0) prog.metric = ms[0];
    var pts = LH.series(mine, prog.metric, prog.range, Date.now()), unit = LH.METRICS[prog.metric][1];
    return '<div class="card"><h2>Lift progress</h2><select data-in="progEx">' + ids.map(function (id) { return BY[id]; }).filter(Boolean)
      .sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (e) {
        return '<option value="' + e.id + '"' + (e.id === prog.ex ? ' selected' : '') + '>' + esc(e.name) + '</option>';
      }).join('') + '</select><div class="seg" style="margin-top:8px">' + ms.map(function (m) {
        return '<button class="small' + (m === prog.metric ? ' on' : '') + '" data-a="progM" data-v="' + m + '">' + LH.METRICS[m][0] + '</button>';
      }).join('') + '</div><div class="seg" style="margin-top:6px">' + Object.keys(LH.RANGES).map(function (k) {
        return '<button class="small' + (k === prog.range ? ' on' : '') + '" data-a="progR" data-v="' + k + '">' + LH.RANGES[k][0] + '</button>';
      }).join('') + '</div>' + trendStats(pts, unit) + chart(pts, unit) + '</div>';
  }
  function measureCard() {
    var mine = S.measures.filter(function (m) { return m.kind === mKind; }).sort(function (a, b) { return a.day < b.day ? -1 : 1; });
    var pts = mine.map(function (m) { return { t: new Date(m.day + 'T12:00:00').getTime(), v: m.v }; });
    return '<div class="card"><h2>Body measurements</h2><div class="seg">' + LH.MEASURES.map(function (k) {
      return '<button class="small' + (k === mKind ? ' on' : '') + '" data-a="mKind" data-v="' + k + '">' + k + '</button>';
    }).join('') + '</div><div class="row" style="margin-top:8px"><input id="mIn" inputmode="decimal" placeholder="' + mKind + ' today (inches)">' +
      '<button class="pri" data-a="mSave">Save</button></div>' +
      '<div class="dim small" style="margin-top:4px">Same spot, same time of day (morning, before eating).</div>' +
      trendStats(pts, 'in') + (pts.length >= 2 ? chart(pts, 'in') : '') +
      mine.slice(-4).reverse().map(function (m) {
        return '<div class="row sp"><span class="dim">' + m.day + '</span><span>' + fmt(m.v) + ' in <button class="small ghost" data-a="mDel" data-v="' + m.day + '">✕</button></span></div>';
      }).join('') + '</div>';
  }
  function timerBestsCard() {
    var b = LH.timerBests(S.workouts);
    if (!b.length) return '';
    return '<div class="card"><h2>Timed workout bests</h2>' + b.map(function (x) {
      return '<div class="row sp"><span>' + esc(x.label) + '</span><b class="acc">' + x.score + ' ' + x.unit + '</b></div>';
    }).join('') + '</div>';
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /** After a save: XP earned, level/rank/stage ups, PRs, streak, quests and achievements. */
  function xpReport(before) {
    var after = heroNow(), r = LH.heroReport(before, after);
    var h = '<div class="xprep"><div class="lbl">' + (r.leveledUp ? 'LEVEL UP!' : 'WORKOUT SAVED') + '</div>' +
      '<h2>' + (r.leveledUp ? 'Level ' + r.levelAfter : '+' + r.xpGained + ' XP') + '</h2>' +
      (r.leveledUp ? '<div class="acc big">+' + r.xpGained + ' XP</div>' : '') +
      (r.newRank ? '<div>New rank: <b>' + esc(r.newRank) + '</b></div>' : '') +
      (r.newStage ? '<div class="center">' + LH_AVATAR.svg(after, { width: 90, height: 130 }) + '</div><div>Your hero is now a <b>' + esc(r.newStage) + '</b>: ' + esc(LH_AVATAR.stageGear(after.fantasy)[after.stage].toLowerCase()) + '</div>' : '') +
      '<div class="bar" style="margin:10px 0 4px"><i style="width:' + Math.round(100 * r.into / r.need) + '%"></i></div>' +
      '<div class="dim small">' + r.into + ' / ' + r.need + ' XP to level ' + (r.levelAfter + 1) + '</div><div style="margin-top:8px">' +
      (r.newPrs ? '<div>🏆 ' + r.newPrs + ' PR' + (r.newPrs === 1 ? '' : 's') + ' (+' + r.newPrs * 100 + ' XP)</div>' : '') +
      (r.streakUp ? '<div>🔥 Streak: ' + r.streak + ' week' + (r.streak === 1 ? '' : 's') + ' (2+ workouts a week)</div>' : '') +
      r.questsDone.map(function (q) { return '<div>✅ Quest done: ' + esc(q) + '</div>'; }).join('') +
      r.unlocked.map(function (a) { return '<div>🏅 Achievement: ' + esc(a) + '</div>'; }).join('') +
      '</div><button class="pri wide" style="margin-top:14px" data-a="closeSheet">Nice</button></div>';
    sheet(h);
  }
  function heroCards() {
    var hr = heroNow(), name = S.settings.name ? esc(S.settings.name) : 'Lifter';
    var h = '<div class="card hero"><div class="herotop">' + LH_AVATAR.svg(hr, { width: 110, height: 160 }) + '<div class="herotxt">' +
      '<div class="lbl acc">' + esc(hr.stageName.toUpperCase()) + ' · ' + esc(hr.heroClass.toUpperCase()) + '</div>' +
      '<h2 style="margin-top:2px">' + name + '</h2><div>Level ' + hr.level + ' · ' + esc(hr.rank) + '</div>' +
      '<div class="dim small" style="margin-top:6px">' + (hr.nextStageLevel ? 'Next form at level ' + hr.nextStageLevel + ': ' + esc(LH_AVATAR.stageGear(hr.fantasy)[hr.stage + 1].toLowerCase()) : 'Final form reached') + '</div>' +
      '<div class="dim small">Your body grows where you train. Skip a muscle and it shows.</div></div></div>' +
      '<div class="bar" style="margin:8px 0 4px"><i style="width:' + Math.round(100 * hr.into / hr.need) + '%"></i></div>' +
      '<div class="dim small">' + hr.into + ' / ' + hr.need + ' XP to level ' + (hr.level + 1) + ' · ' + hr.xp.toLocaleString() + ' XP total' +
'</div>' +
      '<div class="stats" style="margin-top:10px">' + stat(hr.hp + '%', 'HP (recovery)') + stat(hr.streak + ' wk', 'Streak (2+ a week)') + stat(hr.prs, 'PRs') + '</div>' +
      (hr.score ? '<div class="dim small" style="margin-top:6px">Strength score ' + hr.score.score + ' (' + hr.score.level + ')</div>' : '') + '</div>';
    h += '<div class="card"><h2>Weekly quests</h2><div class="dim small">Reset Monday.</div>' + hr.quests.map(function (q) {
      return '<div style="margin-top:8px"><div class="row sp"><span>' + (q.done ? '✅ ' : '') + esc(q.title) + '</span><b class="' + (q.done ? 'ok' : 'acc') + '">' +
        Math.min(q.progress, q.target) + '/' + q.target + '</b></div><div class="bar' + (q.done ? ' done' : '') + '"><i style="width:' + Math.round(100 * Math.min(1, q.progress / q.target)) + '%"></i></div></div>';
    }).join('') + '</div>';
    h += '<div class="card"><h2>Attributes</h2>' + hr.attributes.map(function (a) {
      return '<div style="margin-top:8px"><div class="row sp"><span><b>' + a.key + '</b> <span class="dim small">' + esc(a.hint) + '</span></span><b>' + a.value + '</b></div>' +
        '<div class="bar"><i style="width:' + a.value + '%"></i></div></div>';
    }).join('') + '</div>';
    h += '<div class="card"><h2>Body parts</h2><div class="muscles">' + hr.parts.map(function (p) {
      return '<div class="row sp"><span>' + p.name + '</span><span><b>Lv ' + p.level + '</b> <span class="dim small">' + p.sets + ' sets</span></span></div>';
    }).join('') + '</div></div>';
    var got = hr.achievements.filter(function (a) { return a.unlocked; }).length;
    // Unlocked first, then the next 6 to chase; the rest behind "Show all" (same as Android).
    var sorted = hr.achievements.filter(function (a) { return a.unlocked; }).concat(hr.achievements.filter(function (a) { return !a.unlocked; }));
    var shown = achAll ? sorted : sorted.slice(0, got + 6);
    h += '<div class="card"><h2>Achievements <span class="dim">' + got + '/' + hr.achievements.length + '</span></h2><div class="ach">' + shown.map(function (a) {
      return '<div class="' + (a.unlocked ? 'on' : '') + '"><b>' + (a.unlocked ? '🏅 ' : '🔒 ') + esc(a.title) + '</b><div class="dim small">' + esc(a.detail) + '</div></div>';
    }).join('') + '</div>' + (sorted.length > got + 6 ? '<button class="small ghost" style="margin-top:8px" data-a="achAll">' + (achAll ? 'Show less' : 'Show all ' + sorted.length) + '</button>' : '') + '</div>';
    return h;
  }
  var achAll = false;
  function weighInCard() {
    var wi = S.weighIns.slice().sort(function (a, b) { return a.day < b.day ? -1 : 1; });
    var pts = wi.map(function (m) { return { t: new Date(m.day + 'T12:00:00').getTime(), v: m.lb }; });
    return '<div class="card"><h2>Body weight</h2><div class="row"><input id="bwIn" inputmode="decimal" placeholder="Weight today (lb)">' +
      '<button class="pri" data-a="bwSave">Save</button></div>' +
      '<div class="dim small" style="margin-top:4px">Updates your lifter profile. Counts for VIT and the weigh-in quest.</div>' +
      trendStats(pts, 'lb') + (pts.length >= 2 ? chart(pts, 'lb') : '') +
      wi.slice(-4).reverse().map(function (m) {
        return '<div class="row sp"><span class="dim">' + m.day + '</span><span>' + fmt(m.lb) + ' lb <button class="small ghost" data-a="bwDel" data-v="' + m.day + '">✕</button></span></div>';
      }).join('') + '</div>';
  }

  function viewRecords() {
    var recs = records();
    var prs = LH.personalRecords(recs, BY);
    var h = heroCards() + hardSetsCard() + weighInCard() + progressCard(recs) + measureCard() + timerBestsCard() + '<div class="card"><h2>Personal records</h2>';
    if (!prs.length) h += '<div class="dim">Log weighted sets to see PRs.</div>';
    else h += '<table><tr><th>Lift</th><th>Heaviest</th><th>Est. 1RM</th></tr>' + prs.map(function (p) {
      return '<tr><td>' + esc(p.name) + '</td><td>' + fmt(p.heaviest) + '</td><td>' + (p.e1rm ? Math.round(p.e1rm) : '-') + '</td></tr>';
    }).join('') + '</table>';
    h += '</div>';
    var l = lifter();
    if (l) {
      h += '<div class="card"><h2>Your numbers</h2><div class="dim">Typical for a ' + esc(LH.EXPERIENCE.filter(function (x) { return x[0] === l.exp; })[0][1].toLowerCase()) +
        ' at ' + fmt(l.bw) + ' lb. Guides, not rules.</div><table><tr><th>Lift</th><th>1RM</th><th>Working</th></tr>' +
        LH.BIG.map(function (b) { return '<tr><td>' + b[1] + '</td><td>' + LH.oneRepMax(b[0], l.bw, l.sex, l.exp) + '</td><td>' + LH.workingWeight(b[0], l.bw, l.sex, l.exp) + '</td></tr>'; }).join('') +
        '</table></div>';
    }
    return h;
  }

  function viewSettings() {
    var st = S.settings, l = st.lifter;
    var h = '<div class="card"><h2>You</h2><label class="f">Name</label><input data-in="name" value="' + esc(st.name) + '" placeholder="Your name">' +
      '<div style="margin-top:12px" class="dim">' + (lifter() ? 'Lifter: ' + esc(l.sex === 'FEMALE' ? 'woman' : 'man') + ', ' + esc(LH.EXPERIENCE.filter(function (x) { return x[0] === l.exp; })[0][1]) + ', ' + fmt(l.bw) + ' lb' : 'Lifter profile not set') + '</div>' +
      '<button style="margin-top:8px" data-a="profile">Edit lifter profile</button>' +
      '<label class="f">Rank names</label><div class="seg">' + [['military', 'Military'], ['fantasy', 'Fantasy']].map(function (r) {
        return '<button class="' + (st.rankStyle === r[0] ? 'on' : '') + '" data-a="rankStyle" data-v="' + r[0] + '">' + r[1] + '</button>';
      }).join('') + '</div></div>';
    var bw = blockWeek();
    h += '<div class="card"><div class="row sp"><div><h2>5-week block with deload</h2><div class="dim">Effort ramps: RPE 6-7, 7-8, 8, 8-9, then a deload week.</div></div>' +
      '<button class="small' + (st.autoDeload ? ' pri' : '') + '" data-a="block">' + (st.autoDeload ? 'On' : 'Off') + '</button></div>' +
      (st.autoDeload ? '<div style="margin-top:8px">Now: week ' + bw + ' (' + LH.cyclePhase(bw) + ', target RPE ' + LH.targetRpe(bw) + ')</div>' +
        '<button class="small ghost" style="margin-top:6px" data-a="blockRestart">Start a new block today</button>' : '') + '</div>' + scienceCard();
    h += '<div class="card"><h2>Gear</h2><div class="row wrap" style="margin-bottom:8px">' + Object.keys(PRESETS).map(function (p) {
      return '<button class="small" data-a="preset" data-v="' + p + '">' + p + '</button>';
    }).join('') + '</div><div class="gear">' + GEAR.map(function (g) {
      return '<label><input type="checkbox" data-gear="' + g.key + '"' + (st.gear.indexOf(g.key) >= 0 ? ' checked' : '') + '>' + esc(g.name) + '</label>';
    }).join('') + '</div>' +
      '<label class="f">Heaviest dumbbell (lb, 0 = no limit)</label><input inputmode="numeric" data-in="dbMax" value="' + (st.dbMax || 0) + '">' +
      '<label class="f">Heaviest kettlebell (lb, 0 = no limit)</label><input inputmode="numeric" data-in="kbMax" value="' + (st.kbMax || 0) + '">' +
      '<label class="f">Barbell weight</label><div class="seg">' + [45, 35, 15].map(function (b) {
        return '<button class="' + (st.bar === b ? 'on' : '') + '" data-a="bar" data-v="' + b + '">' + b + ' lb</button>';
      }).join('') + '</div></div>';
    h += '<div class="card"><h2>Backup</h2><div class="dim">Your data lives only in this browser on this phone. ' +
      'Save a backup file now and then (Files app or iCloud Drive).' + (S.lastBackup ? ' Last: ' + dateStr(S.lastBackup) + '.' : ' No backup yet.') + '</div>' +
      '<div class="row" style="margin-top:10px"><button class="pri" data-a="export">Save backup</button><button data-a="import">Restore</button></div>' +
      '<input type="file" id="importFile" accept=".json,application/json" hidden></div>';
    h += '<div class="card"><h2>Install on iPhone</h2><div class="dim">In Safari: Share button → Add to Home Screen. ' +
      'Open it from the home screen icon. That keeps it full screen and keeps your data safer.</div></div>';
    h += '<div class="card"><div class="dim">Lift Hub web 2.11 · ' + EX.length + ' exercises · ' + S.workouts.length + ' workouts saved</div></div>';
    return h;
  }


  function clearSaveFailure(operation) {
    saveFailures.delete(operation || 'state'); drawSaveFailures();
  }
  function saveFailure(error, retry, committed, operation) {
    var key = operation || 'state'; saveFailures.delete(key);
    saveFailures.set(key, { message: error.message || String(error), retry: retry, committed: !!committed }); drawSaveFailures();
  }
  function drawSaveFailures() {
    var el = document.getElementById('saveFailure');
    if (!saveFailures.size) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('section'); el.id = 'saveFailure'; el.className = 'card'; el.setAttribute('role','alert'); document.getElementById('view').before(el); }
    el.replaceChildren(); var hasRetry = false;
    Array.from(saveFailures.entries()).reverse().forEach(function (entry) {
      var key = entry[0], failure = entry[1], text = document.createElement('p');
      text.textContent = (failure.committed ? 'DATA RESTORED; SCREEN ERROR: ' : 'NOT SAVED: ') + failure.message +
        (failure.committed ? ' Do not import again; reload without clearing storage.' : ' Keep this window open. Your entries have not been discarded.');
      el.appendChild(text);
      if (failure.retry) {
        var b = document.createElement('button'); b.textContent = 'Retry ' + key + ' save'; b.dataset.retryOperation = key;
        if (!hasRetry) { b.id = 'retryLastSave'; hasRetry = true; }
        b.onclick = function () { var current = saveFailures.get(key); if (current && current.retry) current.retry(); }; el.appendChild(b);
      }
    });
    var out = document.createElement('button'); out.textContent = 'Export recovery'; out.id = 'exportRecovery'; out.onclick = function () {
      var payload = { app:'lifthub-recovery', version:1, data:window.LH_ACTIVITY_UI.snapshot(S), legacyTimer:timer, routineDraft:rd };
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})); a.download = 'LiftHub-recovery.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(a.href);},30000);
    }; el.appendChild(out);
    var note = document.createElement('p'); note.textContent = 'Recovery includes unsaved timer/routine input. It is a recovery file, not a normal importable backup.'; el.appendChild(note);
  }
  function allowPrescription() {
    if (!Safety.held(S)) return true;
    toast('Safety hold active. Review it in Safety / estimates. Completed work can still be logged.'); return false;
  }
  function safetyCard() {
    var p=Safety.policy(S), hold=Safety.held(S);
    return '<section class="card" id="safetyCard"><h2>Safety / estimates</h2>' +
      (hold ? '<p role="alert"><b>Safety hold active.</b> New recommendations and timed starts are paused across modes. Save or log completed work; do not train through concerning pain.</p><button data-a="safetyClear">Review and clear hold</button>' : '<button data-a="safetyHold">Report pain / pause recommendations</button>') +
      '<p>Profile-based starting weights: '+(p.estimates?'ON, estimates only':'OFF, choose your load')+'. Not measured capacity or clearance to lift.</p><button data-a="estimateToggle">'+(p.estimates?'Turn estimates off':'Enable optional estimates')+'</button></section>';
  }

  function render() {
    header();
    var v = screen === 'activities' ? window.LH_ACTIVITY_UI.view(S) : tab === 'today' ? viewToday() : tab === 'history' ? viewHistory() : tab === 'records' ? viewRecords() : viewSettings();
    $('#view').innerHTML = ((Safety.held(S) || tab === 'settings') ? safetyCard() : '') + v;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    drawRest();
  }

  // ---------- sheets ----------
  function sheet(html) { var s = $('#sheet'); s.innerHTML = '<div class="in">' + html + '</div>'; s.hidden = false; }
  function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }

  var draft = null;
  function profileSheet() {
    var l = S.settings.lifter;
    draft = draft || { sex: l.sex, exp: l.exp, heightIn: l.heightIn, bw: l.bw };
    sheet('<h2>Lifter profile</h2><div class="dim">Used only to suggest first weights. Stays on this phone.</div>' +
      '<label class="f">Sex (strength standards differ)</label><div class="seg">' +
      [['MALE', 'Man'], ['FEMALE', 'Woman']].map(function (x) { return '<button class="' + (draft.sex === x[0] ? 'on' : '') + '" data-a="pSex" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '</div><label class="f">Experience</label><div class="list">' + LH.EXPERIENCE.map(function (x) {
        return '<button class="' + (draft.exp === x[0] ? 'pri' : '') + '" data-a="pExp" data-v="' + x[0] + '"><b>' + x[1] + '</b><div class="dim" style="color:inherit">' + x[2] + '</div></button>';
      }).join('') + '</div>' +
      '<label class="f">Body weight (lb)</label><input inputmode="decimal" id="pBw" value="' + (draft.bw || '') + '">' +
      '<label class="f">Height (inches, optional)</label><input inputmode="numeric" id="pH" value="' + (draft.heightIn || '') + '">' +
      '<div class="row" style="margin-top:14px"><button class="pri" style="flex:2" data-a="pSave">Save</button><button style="flex:1" data-a="close">Cancel</button></div>');
  }
  function readProfileInputs() {
    if (!draft || !$('#pBw')) return;
    draft.bw = num($('#pBw').value); draft.heightIn = num($('#pH').value);
  }

  function pickExercise(title, list, action, extra) {
    var html = '<h2>' + esc(title) + '</h2><input id="exSearch" placeholder="Search" style="margin-bottom:8px"><div class="list" id="exList">' +
      list.map(function (e) {
        return '<button data-a="' + action + '" data-v="' + e.id + '"' + (extra != null ? ' data-i="' + extra + '"' : '') + ' data-name="' + esc(e.name.toLowerCase()) + '">' +
          esc(e.name) + '<div class="dim">' + esc(e.muscle) + (e.gear.length ? ' · ' + e.gear.map(function (g) { var x = GEAR.filter(function (y) { return y.key === g; })[0]; return x ? x.name : g; }).join(', ') : ' · bodyweight') + '</div></button>';
      }).join('') + '</div><button class="wide ghost" data-a="close">Cancel</button>';
    sheet(html);
  }

  function demoUrl(name) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent('how to ' + name + ' proper form #shorts'); }
  function infoSheet(id) {
    var e = BY[id], c = (window.LH_CUES || {})[e.name];
    var h = '<h2>' + esc(e.name) + '</h2><div class="dim">' + esc(e.muscle) + (e.secondary ? ' · also ' + esc(e.secondary.split(',').join(', ')) : '') + '</div>';
    if (c) h += '<div class="card" style="margin-top:10px"><div><b>Setup:</b> ' + esc(c.setup) + '</div>' +
      c.cues.map(function (x, k) { return '<div style="margin-top:4px">' + (k + 1) + '. ' + esc(x) + '</div>'; }).join('') +
      '<div style="margin-top:8px;color:var(--bad)"><b>Avoid:</b> ' + esc(c.mistake) + '</div>' +
      '<div class="dim small" style="margin-top:8px">' + esc(LH.SCIENCE.breathing) + '</div></div>';
    h += '<a class="btn pri" style="display:block;text-align:center;text-decoration:none;margin:10px 0;color:#111;font-weight:700" href="' + demoUrl(e.name) + '" target="_blank" rel="noopener">▶ Watch demo videos</a>' +
      '<div class="dim">Opens YouTube. Not medical advice; sharp pain means stop.</div><button class="wide ghost" style="margin-top:10px" data-a="close">Close</button>';
    sheet(h);
  }

  // ---------- backup ----------
  function exportBackup() {
    var data; try { data = window.LH_ACTIVITY_SESSION.backup(window.LH_ACTIVITY_UI.snapshot(S)); } catch (e) { saveFailure(e, exportBackup); return; }
    var name = 'LiftHub-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    var file;
    try { file = new File([data], name, { type: 'application/json' }); } catch (e) { file = null; }
    function done() { S.lastBackup = Date.now(); if (!save()) return; render(); }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).then(function () { done(); toast('Backup shared. Verify the saved file.'); }).catch(function (e) { if (e.name !== 'AbortError') { toast('Sharing failed. Trying file download.'); download(); } else toast('Backup cancelled.'); });
    } else download();
    function download() {
      try { var a = document.createElement('a'); var url = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000); done(); toast('Backup download requested. Verify the file.'); } catch (e) { saveFailure(e, exportBackup); }
    }
  }
  function importBackup(file) {
    var r = new FileReader();
    r.onerror = function () { saveFailure(new Error('Backup could not be read. Nothing replaced.'), null); };
    r.onload = function () {
      var committed = false;
      try {
        var d = window.LH_ACTIVITY_SESSION.restore(r.result);
        // An older backup cannot silently dismiss a currently active concern.
        if (Safety.held(S)) d = Safety.update(d, { hold: true });
        if (!confirm('Replace lifting history, activity history and unfinished drafts with this backup (' + d.workouts.length + ' workouts)?')) return;
        persistState(d, 'restore'); committed = true; load(); window.LH_ACTIVITY_UI.reset(); restEnd = 0;
        toast('Restored ' + S.workouts.length + ' workouts and ' + S.activityLog.sessions.length + ' activities'); render();
      } catch (e) {
        saveFailure(new Error((committed ? 'Data was restored, but the screen could not refresh. Reload without clearing storage. ' : 'Restore refused; stored records were not replaced. ') + e.message), null, committed, 'restore');
      }
    };
    r.readAsText(file);
  }

  // ---------- events ----------
  document.addEventListener('click', function (ev) {
    unlockAudio();
    var b = ev.target.closest('[data-a],[data-tab]'); if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; screen = null; openWorkout = null; render(); window.scrollTo(0, 0); return; }
    var a = b.dataset.a, i = +b.dataset.i, j = +b.dataset.j, v = b.dataset.v;
    var it = S.active && !isNaN(i) ? S.active.items[i] : null;
    switch (a) {
      case 'safetyHold':
        S=Safety.update(S,{hold:true});S.plan=null;save();render();break;
      case 'safetyClear':
        if (!confirm('Clearing this hold is your decision, not medical clearance. Do not clear it to train through concerning pain. Continue?')) break;
        var cleared=Safety.update(S,{hold:false});
        if(cleared.settings.hybridProfile?.readiness==='PAIN') cleared.settings.hybridProfile=Object.assign({},cleared.settings.hybridProfile,{readiness:'UNKNOWN',checkinDay:null});
        try { persistState(cleared); render(); } catch(e) { saveFailure(e,null); } break;
      case 'estimateToggle':
        var estimates=!Safety.policy(S).estimates;
        if(estimates&&!confirm('These loads are profile-based estimates, not tested strength. Begin with a load you can control, and reduce it as needed. Enable?'))break;
        var changed=Safety.update(S,{estimates});changed.plan=null;
        try{persistState(changed);render();}catch(e){saveFailure(e,null);}break;
      case 'activities': screen = 'activities'; tab = 'today'; render(); window.scrollTo(0, 0); break;
      case 'hybrid': screen = 'hybrid'; tab = 'today'; render(); window.scrollTo(0, 0); break;
      case 'goal': S.settings.goal = v; S.plan = null; if (!save()) return; render(); break;
      case 'gen': makePlan(); render(); break;
      case 'split': S.settings.split = v; S.settings.splitDay = 0; S.plan = null; if (!save()) return; render(); break;
      case 'splitDay': S.settings.splitDay = +v; if (S.plan && S.plan.splitDay >= 0) makePlan(); if (!save()) return; render(); break;
      case 'lock':
        var ld = LH.splitDay(S.settings.split, S.plan.splitDay);
        S.locks[LH.routineName(S.settings.split, ld)] = S.plan.items.map(function (x) { return x.exId; });
        S.plan.locked = true; if (!save()) return; toast(ld.name + ' locked in'); render(); break;
      case 'unlock':
        var ud = LH.splitDay(S.settings.split, S.plan.splitDay);
        delete S.locks[LH.routineName(S.settings.split, ud)];
        S.settings.splitDay = S.plan.splitDay; makePlan(); toast(ud.name + ' unlocked'); render(); break;
      case 'timer': timer = newTimer('TABATA'); render(); window.scrollTo(0, 0); break;
      case 'programs': screen = 'programs'; openProg = null; render(); window.scrollTo(0, 0); break;
      case 'scrBack': screen = screen === 'routine' && rd && rd.from === 'programs' ? 'programs' : null; rd = null; render(); window.scrollTo(0, 0); break;
      case 'progOpen': openProg = openProg === +v ? null : +v; render(); break;
      case 'progUse':
        var pt = PROGRAMS[+v];
        if (hasProgram(pt) && !confirm('Reset your ' + pt.name + ' routines back to the template? Workout history stays.')) break;
        var miss = useProgram(pt); if (miss == null) return;
        toast(pt.days.length + ' routines added to My routines' + (miss.length ? ' (skipped: ' + miss.join(', ') + ')' : ''));
        screen = null; render(); window.scrollTo(0, 0); break;
      case 'rLoad': var lr = S.routines.filter(function (r) { return r.id === +v; })[0]; if (lr) { loadRoutine(lr); render(); window.scrollTo(0, 0); } break;
      case 'rDel':
        var dr = S.routines.filter(function (r) { return r.id === +v; })[0];
        if (dr && confirm('Delete ' + dr.name + '? Your workout history stays.')) { S.routines = S.routines.filter(function (r) { return r !== dr; }); if (!save()) return; render(); }
        break;
      case 'rEdit':
        var er = S.routines.filter(function (r) { return r.id === +v; })[0];
        if (er) { rd = JSON.parse(JSON.stringify(er)); screen = 'routine'; render(); window.scrollTo(0, 0); }
        break;
      case 'rStep': rd.items[i][v] = Math.max(0, Math.min(v === 'sets' ? 10 : 60, (rd.items[i][v] || 0) + j)); render(); break;
      case 'rMove': var k2 = i + j; if (k2 >= 0 && k2 < rd.items.length) { var tm = rd.items[k2]; rd.items[k2] = rd.items[i]; rd.items[i] = tm; } render(); break;
      case 'rRm': rd.items.splice(i, 1); render(); break;
      case 'rSwap': pickExercise('Swap ' + BY[rd.items[i].exId].name, EX, 'rSwapDo', i); break;
      case 'rSwapDo': rd.items[i].exId = +v; closeSheet(); render(); break;
      case 'rAdd': pickExercise('Add exercise', EX, 'rAddDo'); break;
      case 'rAddDo': rd.items.push({ exId: +v, sets: 3, reps: 10, note: '' }); closeSheet(); render(); break;
      case 'rSave': commitRoutineDraft(); break;
      case 'rSaveNew':
        var nn = prompt('Name for the new routine', rd.name + ' (mine)');
        if (nn && nn.trim()) commitRoutineDraft(nn.trim());
        break;
      case 'planSave':
        var pn = prompt('Name this routine', S.plan.dayName || 'My routine');
        if (pn && pn.trim()) { putRoutine(pn, S.plan.items.map(function (x) { return { exId: x.exId, sets: 0, reps: 0, note: '' }; }), null); if (!save()) return; toast('Saved to My routines'); render(); }
        break;
      case 'planClear': S.plan = null; if (!save()) return; render(); break;
      case 'swap':
        var opts = LH.swapOptions(S.plan, i, EX, avail());
        if (!opts.length) { toast('No other exercise for that muscle with your gear'); break; }
        pickExercise('Swap ' + BY[S.plan.items[i].exId].name, opts, 'doSwap', i); break;
      case 'doSwap':
        var old = S.plan.items[i].exId; S.swapOuts[old] = (S.swapOuts[old] || 0) + 1;
        replanItem(i, +v); if (!save()) return; closeSheet(); render(); break;
      case 'drop':
        var d = S.plan.items[i].exId; S.swapOuts[d] = (S.swapOuts[d] || 0) + 1;
        S.plan.items.splice(i, 1); if (!save()) return; render(); break;
      case 'start': startWorkout(S.plan.items); break;
      case 'empty': startWorkout([]); break;
      case 'profile': draft = null; profileSheet(); break;
      case 'pSex': readProfileInputs(); draft.sex = v; profileSheet(); break;
      case 'pExp': readProfileInputs(); draft.exp = v; profileSheet(); break;
      case 'pSave':
        readProfileInputs();
        if (!draft.sex || !draft.exp) { toast('Pick sex and experience'); break; }
        if (!(draft.bw >= 70 && draft.bw <= 500)) { toast('Body weight must be 70-500 lb'); break; }
        S.settings.lifter = draft; draft = null;
        if (S.plan) makePlan(1);
        if (!save()) return; closeSheet(); toast('Profile saved'); render(); break;
      case 'close': closeSheet(); break;
      case 'info': infoSheet(+v); break;
      case 'check':
        var s = it.sets[j];
        if (!s.done) {
          if (s.r == null || s.r < 1) { toast('Enter reps first'); break; }
          var e = BY[it.exId];
          if (e.gear.length && !(s.w > 0) && !s.warm) { if (!confirm('No weight entered. Save as 0 lb?')) break; s.w = 0; }
          s.done = true;
          // Unreported effort stays null. Only an explicit effort selection records RPE.
          if (!s.warm) checkPr(it, s);
          if (navigator.vibrate) navigator.vibrate(30);
          // Superset: go straight to the next lift; rest comes after the last one in the group.
          if (!LH.restAfter(S.active.items, i)) stopRest();
          else startRest(s.warm ? WARMUP_REST : it.rest);
          for (var k = j + 1; !Safety.held(S) && k < it.sets.length; k++) if (!it.sets[k].done && it.sets[k].w == null && !it.sets[k].warm && !s.warm) it.sets[k].w = s.w;
        } else s.done = false;
        if (!save()) return; render(); break;
      case 'eff': it.sets[j].rpe = LH.nextEffort(it.sets[j].rpe); if (!save()) return; render(); break;
      case 'fill':
        if (!allowPrescription()) break;
        var g = suggestion(it);
        it.sets.forEach(function (x) { if (!x.done && !x.warm && !(x.w > 0)) x.w = g; });
        if (!save()) return; render(); break;
      case 'warm':
        if (!allowPrescription()) break;
        var plan = warmupsAllowed(it);
        it.sets = plan.map(function (p) { return { w: p.w, r: p.r, rpe: null, done: false, warm: true }; }).concat(it.sets);
        if (!save()) return; render(); break;
      case 'addSet':
        var last = Safety.held(S) ? null : it.sets.filter(function (x) { return !x.warm; }).pop();
        it.sets.push({ w: last ? last.w : null, r: last ? last.r : null, rpe: null, done: false }); if (!save()) return; render(); break;
      case 'rmSet':
        for (var q = it.sets.length - 1; q >= 0; q--) if (!it.sets[q].done) { it.sets.splice(q, 1); break; }
        if (!save()) return; render(); break;
      case 'exMenu':
        sheet('<h2>' + esc(BY[it.exId].name) + '</h2><div class="list">' +
          '<button data-a="exUp" data-i="' + i + '">Move up</button><button data-a="exRm" data-i="' + i + '" class="danger">Remove from workout</button>' +
          '</div><button class="wide ghost" data-a="close">Cancel</button>'); break;
      case 'exUp': if (i > 0) { var tmp = S.active.items[i - 1]; S.active.items[i - 1] = it; S.active.items[i] = tmp; if (!save()) return; } closeSheet(); render(); break;
      case 'exRm': S.active.items.splice(i, 1); if (!save()) return; closeSheet(); render(); break;
      case 'addEx':
        var used = S.active.items.map(function (x) { return x.exId; });
        pickExercise('Add exercise', EX.filter(function (e) { return used.indexOf(e.id) < 0 && LH.isAvailable(e, avail()); })
          .concat(EX.filter(function (e) { return used.indexOf(e.id) < 0 && !LH.isAvailable(e, avail()); })), 'doAdd'); break;
      case 'doAdd': addExercise(+v); closeSheet(); render(); break;
      case 'finish':
        var cnt = 0; S.active.items.forEach(function (x) { cnt += x.sets.filter(function (s) { return s.done; }).length; });
        if (confirm('Finish and save ' + cnt + ' checked set' + (cnt === 1 ? '' : 's') + '?')) finishWorkout(); break;
      case 'discard': if (S.active && confirm('Discard this workout? Nothing is saved.')) discardWorkout(S.active.id); break;
      case 'ssToggle': toggleSuperset(i); if (!save()) return; render(); break;
      case 'noteEdit': noteSheet(+v); break;
      case 'noteSave': S.notes[+v] = ($('#noteIn').value || '').trim().slice(0, 120); if (!S.notes[+v]) delete S.notes[+v]; if (!save()) return; closeSheet(); render(); break;
      case 'noteClear': delete S.notes[+v]; if (!save()) return; closeSheet(); render(); break;
      case 'prClose': hidePr(); break;
      case 'tCancel': timer = null; render(); break;
      case 'tFmt': timer = newTimer(v); render(); break;
      case 'tStep':
        var lim = { minutes: [1, 60], work: [5, 600], rest: [0, 600], rounds: [1, 100] }[v];
        timer[v] = Math.max(lim[0], Math.min(lim[1], timer[v] + i)); render(); break;
      case 'tSwap':
        var tOpts = EX.filter(function (e) { return LH.timedSuitable(e, avail()) && timer.ex.indexOf(e.id) < 0; });
        pickExercise('Swap ' + BY[timer.ex[i]].name, tOpts, 'tSwapDo', i); break;
      case 'tSwapDo': timer.ex[i] = +v; closeSheet(); render(); break;
      case 'tAdd':
        pickExercise('Add to circuit', EX.filter(function (e) { return LH.timedSuitable(e, avail()) && timer.ex.indexOf(e.id) < 0; }), 'tAddDo'); break;
      case 'tAddDo': timer.ex.push(+v); closeSheet(); render(); break;
      case 'tRm': timer.ex.splice(i, 1); render(); break;
      case 'tShuffle': var keep = timer; timer = newTimer(keep.format, Date.now()); ['work', 'rest', 'rounds', 'minutes'].forEach(function (k) { timer[k] = keep[k]; }); render(); break;
      case 'tGo': tStart(); break;
      case 'tPause':
        if (timer.paused) { timer.pausedTotal += Date.now() - timer.paused; timer.paused = 0; } else timer.paused = Date.now();
        render(); break;
      case 'tRound': timer.amrap++; if (navigator.vibrate) navigator.vibrate(40); b.textContent = '+1 round (' + timer.amrap + ')'; break;
      case 'tEnd': if (confirm('End now and log what you did?')) { timer.end = Date.now(); tStop(true); } break;
      case 'tSave': tSave(); break;
      case 'tDiscard': if (confirm('Discard this timed workout?')) { timer = null; render(); } break;
      case 'progM': prog.metric = v; render(); break;
      case 'progR': prog.range = v; render(); break;
      case 'mKind': mKind = v; render(); break;
      case 'mSave':
        var mv = LH.parseInches($('#mIn').value);
        if (mv == null) { toast('Enter inches between 3 and 100'); break; }
        var dd = today();
        S.measures = S.measures.filter(function (m) { return !(m.day === dd && m.kind === mKind); });
        S.measures.push({ day: dd, kind: mKind, v: mv }); if (!save()) return; toast(mKind + ' saved'); render(); break;
      case 'closeSheet': closeSheet(); break;
      case 'achAll': achAll = !achAll; render(); break;
      case 'rankStyle': S.settings.rankStyle = v === 'fantasy' ? 'fantasy' : 'military'; if (!save()) return; render(); break;
      case 'bwSave':
        var bv = num($('#bwIn').value);
        if (!(bv >= 70 && bv <= 500)) { toast('Body weight must be 70-500 lb'); break; }
        var bd = today();
        S.weighIns = S.weighIns.filter(function (m) { return m.day !== bd; });
        S.weighIns.push({ day: bd, lb: bv }); S.settings.lifter.bw = bv; S.plan = null; if (!save()) return; toast('Body weight saved'); render(); break;
      case 'bwDel': S.weighIns = S.weighIns.filter(function (m) { return m.day !== v; }); if (!save()) return; render(); break;
      case 'mDel': S.measures = S.measures.filter(function (m) { return !(m.day === v && m.kind === mKind); }); if (!save()) return; render(); break;
      case 'restStop': stopRest(); break;
      case 'restAdd': restEnd = Math.max(Date.now() + 1000, restEnd + (+v) * 1000); S.restEnd = restEnd; if (!save()) return; drawRest(); break;
      case 'openW': openWorkout = +v; render(); window.scrollTo(0, 0); break;
      case 'back': openWorkout = null; render(); break;
      case 'delWorkout':
        if (confirm('Delete this workout for good?')) { S.workouts = S.workouts.filter(function (x) { return x.id !== +v; }); openWorkout = null; if (!save()) return; render(); } break;
      case 'sci': sciOpen = !sciOpen; render(); break;
      case 'block': S.settings.autoDeload = !S.settings.autoDeload; S.plan = null; if (!save()) return; render(); break;
      case 'blockRestart': if (confirm('Start a new 5-week block today (week 1)?')) { S.settings.cycleStart = Date.now(); S.plan = null; if (!save()) return; render(); } break;
      case 'preset': S.settings.gear = PRESETS[v].slice(); S.plan = null; if (!save()) return; render(); break;
      case 'bar': S.settings.bar = +v; if (!save()) return; render(); break;
      case 'export': exportBackup(); break;
      case 'import': $('#importFile').click(); break;
    }
  });

  document.addEventListener('input', function (ev) {
    var el = ev.target;
    if (el.id === 'exSearch') {
      var q = el.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      document.querySelectorAll('#exList button').forEach(function (b) { var e = BY[+b.dataset.v]; var hay = (b.textContent + ' ' + (e ? e.pattern + ' ' + e.secondary : '')).toLowerCase(); b.hidden = !q.every(function (term) { return hay.indexOf(term) >= 0; }); });
      return;
    }
    if (el.dataset.tr && timer) {
      var tr = timer.res[+el.dataset.v] = timer.res[+el.dataset.v] || {};
      tr[el.dataset.tr] = el.dataset.tr === 'r' ? (num(el.value) == null ? 0 : Math.max(0, Math.round(num(el.value)))) : num(el.value);
      var tb = $('#tbest'); if (tb) tb.innerHTML = tBestLine();
      return;
    }
    if (el.dataset.set) {
      var s = S.active.items[+el.dataset.i].sets[+el.dataset.j];
      s[el.dataset.set] = el.dataset.set === 'r' ? (num(el.value) == null ? null : Math.round(num(el.value))) : num(el.value);
      if (el.dataset.set === 'w') {
        var pe = document.getElementById('pl-' + el.dataset.i + '-' + el.dataset.j);
        var line = LH.plateLine(BY[S.active.items[+el.dataset.i].exId], s.w, S.settings.bar);
        if (pe) { pe.textContent = line || ''; pe.hidden = !line; }
      }
      save(); return;
    }
    if (el.dataset.in === 'minutes') { S.settings.minutes = +el.value; el.previousElementSibling.querySelector('b').textContent = el.value; save(); return; }
    if (el.id === 'rName' && rd) { rd.name = el.value; return; }
    if (el.dataset.in === 'name') { S.settings.name = el.value.slice(0, 30); if (!save()) return; header(); return; }
    if (el.dataset.in === 'dbMax' || el.dataset.in === 'kbMax') { S.settings[el.dataset.in] = Math.max(0, num(el.value) || 0); S.plan = null; save(); return; }
  });
  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el.dataset.in === 'minutes') { S.plan = null; if (!save()) return; render(); return; }
    if (el.dataset.gear) {
      var g = S.settings.gear, k = el.dataset.gear;
      if (el.checked && g.indexOf(k) < 0) g.push(k); else if (!el.checked) S.settings.gear = g.filter(function (x) { return x !== k; });
      S.plan = null; save(); return;
    }
    if (el.id === 'importFile' && el.files[0]) importBackup(el.files[0]);
    if (el.dataset.in === 'progEx') { prog.ex = +el.value; prog.metric = null; render(); return; }
  });
  $('#sheet').addEventListener('click', function (ev) { if (ev.target.id === 'sheet') closeSheet(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (S.active) render(); else drawRest(); } });

  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // A new version takes over in the background; reload once so the phone shows it right away (no second refresh needed).
    var hadSw = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadSw && !reloaded && !S.active && !window.LH_ACTIVITY_UI.hasPending()) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(function (r) { return r.update(); }).catch(function () { });
  }
  window.__LH = { state: function () { return S; }, render: render };
})();
