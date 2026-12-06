// Lift Hub web app: UI + storage. All data lives in this browser (localStorage). No server, no accounts.
(function () {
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

  function defaults() {
    return {
      v: 1,
      settings: { name: '', goal: 'HYPERTROPHY', minutes: 60, gear: PRESETS.Gym.slice(), dbMax: 0, kbMax: 0, bar: 45,
        lifter: { sex: null, exp: null, heightIn: null, bw: null } },
      workouts: [], active: null, plan: null, swapOuts: {}, lastBackup: 0
    };
  }
  var S;
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)) || defaults(); } catch (e) { S = defaults(); }
    var d = defaults();
    Object.keys(d).forEach(function (k) { if (S[k] === undefined) S[k] = d[k]; });
    Object.keys(d.settings).forEach(function (k) { if (S.settings[k] === undefined) S.settings[k] = d.settings[k]; });
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Could not save: storage full or blocked'); }
  }
  load();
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
  function lifter() { return LH.lifterComplete(S.settings.lifter) ? S.settings.lifter : null; }

  /** Every saved working set as a flat record, oldest first (what the engine reads). */
  function records() {
    var out = [];
    S.workouts.forEach(function (w) {
      w.items.forEach(function (it) {
        var e = BY[it.exId]; if (!e) return;
        it.sets.forEach(function (s) {
          if (!s.done || s.warm) return;
          out.push({ workoutId: w.id, start: w.start, exerciseId: e.id, muscle: e.muscle, secondary: e.secondary, w: s.w, reps: s.r, rpe: s.rpe });
        });
      });
    });
    return out.sort(function (a, b) { return a.start - b.start; });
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
    S.restEnd = restEnd; save(); drawRest();
  }
  function stopRest() { restEnd = 0; S.restEnd = 0; save(); drawRest(); }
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
    S.plan = LH.generate(EX, records(), S.settings.goal, S.settings.minutes, avail(), Date.now(), seed == null ? Date.now() : seed, S.swapOuts, lifter());
    save();
  }
  function replanItem(i, exId) {
    var e = BY[exId], recs = records().filter(function (r) { return r.exerciseId === exId; });
    S.plan.items[i] = LH.planned(e, recs, S.settings.goal, avail(), Date.now(), lifter());
  }

  function newSets(item) {
    return item.sets.map(function (s) { return { w: s.w, r: s.r, rpe: null, done: false }; });
  }
  function startWorkout(items) {
    S.active = { id: Date.now(), start: Date.now(), items: items.map(function (it) { return { exId: it.exId, rest: it.rest, note: it.note, sets: newSets(it) }; }) };
    save(); tab = 'today'; render();
  }
  function addExercise(exId) {
    var recs = records().filter(function (r) { return r.exerciseId === exId; });
    var p = LH.planned(BY[exId], recs, S.settings.goal, avail(), Date.now(), lifter());
    S.active.items.push({ exId: exId, rest: p.rest, note: p.note, sets: newSets(p) });
    save();
  }
  function suggestion(it) {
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
    if (it.sets.some(function (s) { return s.warm; })) return [];
    if (it.sets.some(function (s) { return !s.warm && s.done; })) return [];
    return LH.warmupsFor(BY[it.exId], workingTop(it), S.settings.bar);
  }
  function finishWorkout() {
    var w = S.active;
    w.items.forEach(function (it) { it.sets = it.sets.filter(function (s) { return s.done; }); });
    w.items = w.items.filter(function (it) { return it.sets.length; });
    w.end = Date.now();
    if (!w.items.length) { S.active = null; stopRest(); save(); toast('No checked sets, nothing saved'); render(); return; }
    S.workouts.push(w); S.active = null; S.plan = null; stopRest(); save();
    var vol = 0; w.items.forEach(function (it) { vol += LH.volume(it.sets); });
    toast('Saved. Volume ' + Math.round(vol).toLocaleString() + ' lb');
    tab = 'history'; render();
  }

  // ---------- views ----------
  var tab = 'today', openWorkout = null;

  function header() {
    var recs = records(), xp = LH.xpTotal(recs), lv = LH.levelFrom(xp);
    var name = S.settings.name ? esc(S.settings.name) : 'Lifter';
    $('#top').innerHTML = '<h1>LIFT <b>HUB</b></h1><div class="sub">' + name + ' · Lv ' + lv.level + ' ' + LH.rankFor(lv.level) +
      ' · ' + lv.into + '/' + lv.need + ' XP</div><div class="bar" style="margin-top:6px"><i style="width:' + Math.round(100 * lv.into / lv.need) + '%"></i></div>';
  }

  function goalSeg() {
    return '<div class="seg">' + GOAL_KEYS.map(function (g) {
      return '<button class="' + (S.settings.goal === g ? 'on' : '') + '" data-a="goal" data-v="' + g + '">' + LH.GOALS[g] + '</button>';
    }).join('') + '</div>';
  }

  function profileCard() {
    if (lifter()) return '';
    return '<div class="card"><h2>Get suggested weights</h2><div class="dim">Set sex, experience and body weight once. ' +
      'Then new lifts start with a suggested weight instead of a blank box.</div><div style="margin-top:10px"><button class="pri" data-a="profile">Set lifter profile</button></div></div>';
  }

  function viewToday() {
    if (S.active) return viewLogger();
    var h = profileCard();
    var rec = LH.recovery(records(), Date.now());
    h += '<div class="card"><h2>Today\'s plan</h2>' + goalSeg() +
      '<label class="f">Minutes: <b class="acc">' + S.settings.minutes + '</b></label>' +
      '<input type="range" min="20" max="120" step="5" value="' + S.settings.minutes + '" data-in="minutes">';
    if (!S.plan) {
      h += '<div style="margin-top:12px"><button class="pri wide" data-a="gen">Build my workout</button></div>';
    } else if (!S.plan.items.length) {
      h += '<p class="dim">Nothing fits. Add gear in Settings or allow more minutes.</p><button class="pri wide" data-a="gen">Try again</button>';
    } else {
      h += '<div class="dim" style="margin:8px 0">About ' + S.plan.minutes + ' min · ' + LH.GOALS[S.plan.goal] + '</div>';
      S.plan.items.forEach(function (it, i) {
        var e = BY[it.exId], s = it.sets[0];
        var load = s.w ? fmt(s.w) + ' lb' + (LH.perHand(e) ? ' each' : '') : (e.gear.length ? 'pick weight' : 'bodyweight');
        h += '<div class="card" style="margin:8px 0"><div class="row sp"><div><h3>' + esc(e.name) + '</h3><div class="dim">' +
          it.sets.length + ' x ' + s.r + ' · ' + load + ' · rest ' + it.rest + 's</div><div class="dim">' + esc(it.note) + '</div></div></div>' +
          '<div class="row" style="margin-top:8px"><button class="small" data-a="swap" data-i="' + i + '">Swap</button>' +
          '<button class="small ghost" data-a="info" data-v="' + e.id + '">ⓘ Form</button>' +
          '<button class="small ghost" data-a="drop" data-i="' + i + '">Remove</button></div></div>';
      });
      h += '<div class="row"><button class="pri" style="flex:2" data-a="start">Start workout</button><button style="flex:1" data-a="gen">Reshuffle</button></div>';
    }
    h += '</div><div class="row"><button class="ghost wide" data-a="empty">Start empty workout</button></div>';
    h += '<div class="card"><h2>Recovery</h2><div class="muscles">' + LH.MUSCLES.map(function (m) {
      return '<div><div class="row sp"><span>' + m + '</span><span class="dim">' + rec[m] + '%</span></div><div class="bar"><i style="width:' + rec[m] + '%;background:' + (rec[m] >= 80 ? 'var(--ok)' : rec[m] >= 50 ? 'var(--acc)' : 'var(--bad)') + '"></i></div></div>';
    }).join('') + '</div></div>';
    return h;
  }

  function viewLogger() {
    var w = S.active, mins = Math.round((Date.now() - w.start) / 60000);
    var vol = 0; w.items.forEach(function (it) { vol += LH.volume(it.sets); });
    var h = '<div class="card"><div class="row sp"><h2>Workout</h2><span class="dim">' + mins + ' min · ' + Math.round(vol).toLocaleString() + ' lb</span></div>' +
      '<div class="dim">Check a set when done. Only checked sets are saved.</div></div>';
    w.items.forEach(function (it, i) {
      var e = BY[it.exId], sug = suggestion(it), wu = warmupsAllowed(it), n = 0;
      var empty = it.sets.some(function (s) { return !s.done && !s.warm && !(s.w > 0); });
      h += '<div class="card"><div class="row sp"><h3>' + esc(e.name) + '</h3><div class="row"><button class="small ghost" data-a="info" data-v="' + e.id + '">ⓘ Form</button><button class="small ghost" data-a="exMenu" data-i="' + i + '">⋯</button></div></div>' +
        '<div class="dim">' + esc(it.note || '') + '</div>';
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
        '<button class="small ghost" data-a="rmSet" data-i="' + i + '">- Set</button><span class="dim" style="margin-left:auto">rest ' + it.rest + 's</span></div></div>';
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
        Math.round(((w.end || w.start) - w.start) / 60000) + ' min</div></div>';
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
        '<div class="dim">' + w.items.map(function (it) { return esc(BY[it.exId] ? BY[it.exId].name : '?'); }).join(', ') + '</div>' +
        '<div class="dim">' + Math.round(vol).toLocaleString() + ' lb volume</div></div>';
    }).join('');
  }

  function viewRecords() {
    var prs = LH.personalRecords(records(), BY);
    var h = '<div class="card"><h2>Personal records</h2>';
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
      '<button style="margin-top:8px" data-a="profile">Edit lifter profile</button></div>';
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
    h += '<div class="card"><div class="dim">Lift Hub web 1.0 · ' + EX.length + ' exercises · ' + S.workouts.length + ' workouts saved</div></div>';
    return h;
  }

  function render() {
    header();
    var v = tab === 'today' ? viewToday() : tab === 'history' ? viewHistory() : tab === 'records' ? viewRecords() : viewSettings();
    $('#view').innerHTML = v;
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
      '<div style="margin-top:8px;color:var(--bad)"><b>Avoid:</b> ' + esc(c.mistake) + '</div></div>';
    h += '<a class="btn pri" style="display:block;text-align:center;text-decoration:none;margin:10px 0;color:#111;font-weight:700" href="' + demoUrl(e.name) + '" target="_blank" rel="noopener">▶ Watch demo videos</a>' +
      '<div class="dim">Opens YouTube. Not medical advice; sharp pain means stop.</div><button class="wide ghost" style="margin-top:10px" data-a="close">Close</button>';
    sheet(h);
  }

  // ---------- backup ----------
  function exportBackup() {
    var data = JSON.stringify({ app: 'lifthub-web', version: 1, exported: new Date().toISOString(), data: S }, null, 1);
    var name = 'LiftHub-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    var file;
    try { file = new File([data], name, { type: 'application/json' }); } catch (e) { file = null; }
    function done() { S.lastBackup = Date.now(); save(); render(); }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).then(function () { done(); toast('Backup saved'); }).catch(function () { });
    } else {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); done(); toast('Backup downloaded');
    }
  }
  function importBackup(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var o = JSON.parse(r.result), d = o && o.app === 'lifthub-web' ? o.data : null;
        if (!d || !Array.isArray(d.workouts) || !d.settings) throw new Error('bad');
        if (!confirm('Replace everything on this phone with this backup (' + d.workouts.length + ' workouts)?')) return;
        S = d; save(); load(); restEnd = 0; toast('Restored ' + S.workouts.length + ' workouts'); render();
      } catch (e) { toast('That file is not a Lift Hub web backup'); }
    };
    r.readAsText(file);
  }

  // ---------- events ----------
  document.addEventListener('click', function (ev) {
    unlockAudio();
    var b = ev.target.closest('[data-a],[data-tab]'); if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; openWorkout = null; render(); window.scrollTo(0, 0); return; }
    var a = b.dataset.a, i = +b.dataset.i, j = +b.dataset.j, v = b.dataset.v;
    var it = S.active && !isNaN(i) ? S.active.items[i] : null;
    switch (a) {
      case 'goal': S.settings.goal = v; S.plan = null; save(); render(); break;
      case 'gen': makePlan(); render(); break;
      case 'swap':
        var opts = LH.swapOptions(S.plan, i, EX, avail());
        if (!opts.length) { toast('No other exercise for that muscle with your gear'); break; }
        pickExercise('Swap ' + BY[S.plan.items[i].exId].name, opts, 'doSwap', i); break;
      case 'doSwap':
        var old = S.plan.items[i].exId; S.swapOuts[old] = (S.swapOuts[old] || 0) + 1;
        replanItem(i, +v); save(); closeSheet(); render(); break;
      case 'drop':
        var d = S.plan.items[i].exId; S.swapOuts[d] = (S.swapOuts[d] || 0) + 1;
        S.plan.items.splice(i, 1); save(); render(); break;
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
        save(); closeSheet(); toast('Profile saved'); render(); break;
      case 'close': closeSheet(); break;
      case 'info': infoSheet(+v); break;
      case 'check':
        var s = it.sets[j];
        if (!s.done) {
          if (s.r == null || s.r < 1) { toast('Enter reps first'); break; }
          var e = BY[it.exId];
          if (e.gear.length && !(s.w > 0) && !s.warm) { if (!confirm('No weight entered. Save as 0 lb?')) break; s.w = 0; }
          s.done = true;
          if (!s.warm && s.rpe == null) s.rpe = 8;
          startRest(s.warm ? WARMUP_REST : it.rest);
          for (var k = j + 1; k < it.sets.length; k++) if (!it.sets[k].done && it.sets[k].w == null && !it.sets[k].warm && !s.warm) it.sets[k].w = s.w;
        } else s.done = false;
        save(); render(); break;
      case 'eff': it.sets[j].rpe = LH.nextEffort(it.sets[j].rpe); save(); render(); break;
      case 'fill':
        var g = suggestion(it);
        it.sets.forEach(function (x) { if (!x.done && !x.warm && !(x.w > 0)) x.w = g; });
        save(); render(); break;
      case 'warm':
        var plan = warmupsAllowed(it);
        it.sets = plan.map(function (p) { return { w: p.w, r: p.r, rpe: null, done: false, warm: true }; }).concat(it.sets);
        save(); render(); break;
      case 'addSet':
        var last = it.sets.filter(function (x) { return !x.warm; }).pop();
        it.sets.push({ w: last ? last.w : null, r: last ? last.r : null, rpe: null, done: false }); save(); render(); break;
      case 'rmSet':
        for (var q = it.sets.length - 1; q >= 0; q--) if (!it.sets[q].done) { it.sets.splice(q, 1); break; }
        save(); render(); break;
      case 'exMenu':
        sheet('<h2>' + esc(BY[it.exId].name) + '</h2><div class="list">' +
          '<button data-a="exUp" data-i="' + i + '">Move up</button><button data-a="exRm" data-i="' + i + '" class="danger">Remove from workout</button>' +
          '</div><button class="wide ghost" data-a="close">Cancel</button>'); break;
      case 'exUp': if (i > 0) { var tmp = S.active.items[i - 1]; S.active.items[i - 1] = it; S.active.items[i] = tmp; save(); } closeSheet(); render(); break;
      case 'exRm': S.active.items.splice(i, 1); save(); closeSheet(); render(); break;
      case 'addEx':
        var used = S.active.items.map(function (x) { return x.exId; });
        pickExercise('Add exercise', EX.filter(function (e) { return used.indexOf(e.id) < 0 && LH.isAvailable(e, avail()); })
          .concat(EX.filter(function (e) { return used.indexOf(e.id) < 0 && !LH.isAvailable(e, avail()); })), 'doAdd'); break;
      case 'doAdd': addExercise(+v); closeSheet(); render(); break;
      case 'finish':
        var cnt = 0; S.active.items.forEach(function (x) { cnt += x.sets.filter(function (s) { return s.done; }).length; });
        if (confirm('Finish and save ' + cnt + ' checked set' + (cnt === 1 ? '' : 's') + '?')) finishWorkout(); break;
      case 'discard': if (confirm('Discard this workout? Nothing is saved.')) { S.active = null; stopRest(); save(); render(); } break;
      case 'restStop': stopRest(); break;
      case 'restAdd': restEnd = Math.max(Date.now() + 1000, restEnd + (+v) * 1000); S.restEnd = restEnd; save(); drawRest(); break;
      case 'openW': openWorkout = +v; render(); window.scrollTo(0, 0); break;
      case 'back': openWorkout = null; render(); break;
      case 'delWorkout':
        if (confirm('Delete this workout for good?')) { S.workouts = S.workouts.filter(function (x) { return x.id !== +v; }); openWorkout = null; save(); render(); } break;
      case 'preset': S.settings.gear = PRESETS[v].slice(); S.plan = null; save(); render(); break;
      case 'bar': S.settings.bar = +v; save(); render(); break;
      case 'export': exportBackup(); break;
      case 'import': $('#importFile').click(); break;
    }
  });

  document.addEventListener('input', function (ev) {
    var el = ev.target;
    if (el.id === 'exSearch') {
      var q = el.value.toLowerCase();
      document.querySelectorAll('#exList button').forEach(function (b) { b.hidden = b.dataset.name.indexOf(q) < 0; });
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
    if (el.dataset.in === 'name') { S.settings.name = el.value.slice(0, 30); save(); header(); return; }
    if (el.dataset.in === 'dbMax' || el.dataset.in === 'kbMax') { S.settings[el.dataset.in] = Math.max(0, num(el.value) || 0); S.plan = null; save(); return; }
  });
  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el.dataset.in === 'minutes') { S.plan = null; save(); render(); return; }
    if (el.dataset.gear) {
      var g = S.settings.gear, k = el.dataset.gear;
      if (el.checked && g.indexOf(k) < 0) g.push(k); else if (!el.checked) S.settings.gear = g.filter(function (x) { return x !== k; });
      S.plan = null; save(); return;
    }
    if (el.id === 'importFile' && el.files[0]) importBackup(el.files[0]);
  });
  $('#sheet').addEventListener('click', function (ev) { if (ev.target.id === 'sheet') closeSheet(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (S.active) render(); else drawRest(); } });

  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () { });
  window.__LH = { state: function () { return S; }, render: render };
})();
