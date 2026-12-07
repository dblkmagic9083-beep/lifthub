// Lift Hub Hero: local RPG rules ported from Android CharacterEngine.kt.
// No workout writes, remote services, random rewards, or training prescriptions.
(function (root) {
  'use strict';
  var DAY = 86400000, CAP = 600;
  var MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'];
  var PARTS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];
  var STAGES = ['Recruit', 'Fighter', 'Warrior', 'Champion', 'Legend', 'Mythic'];
  var STAGE_LEVELS = [1, 5, 10, 20, 35, 50];
  var STAGE_GEAR = ['PT shirt and shorts', 'Uniform, boots, hand wraps', 'Plate carrier, patrol cap', 'Helmet with NODs, aura', 'Cape and radio', 'Gold-trimmed gear, glowing NODs'];
  var RANK_LEVELS = [1, 3, 6, 10, 15, 22, 30, 40, 50];
  var MILITARY = ['Recruit', 'Private', 'Specialist', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Sergeant First Class', 'Master Sergeant', 'Sergeant Major'];
  var FANTASY = ['Squire', 'Footman', 'Knight', 'Captain', 'Champion', 'Warlord', 'Legend', 'Mythic', 'Ascended'];
  var EXPLOSIVE = ['olympic', 'plyo', 'slam', 'thruster', 'burpee', 'rope', 'sled'];
  var CARDIO = ['cardio_row', 'cardio_bike', 'cardio_ski', 'cardio_rope', 'cardio_run', 'core_dyn', 'crawl'];
  var PREF_KEY = 'lifthub.hero.rankStyle';
  function array(x) { return Array.isArray(x) ? x : []; }
  function number(x) { return typeof x === 'number' && Number.isFinite(x); }
  function clamp(x, min, max) { return Math.max(min, Math.min(max, x)); }
  function weekStart(ms) {
    var d = new Date(ms); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime();
  }
  function partOf(m) {
    if (['Biceps', 'Triceps', 'Forearms'].indexOf(m) >= 0) return 'Arms';
    if (['Quads', 'Hamstrings', 'Glutes', 'Calves'].indexOf(m) >= 0) return 'Legs';
    return PARTS.indexOf(m) >= 0 ? m : null;
  }
  function xpForLevel(level) { return 100 + 140 * Math.max(0, level - 1); }
  function levelFrom(xp) {
    xp = number(xp) ? Math.max(0, Math.floor(xp)) : 0;
    // Cumulative XP for n completed levels = 70*n*n + 30*n.
    var n = Math.max(0, Math.floor((Math.sqrt(900 + 280 * xp) - 30) / 140));
    var spent = 70 * n * n + 30 * n;
    return { level: n + 1, into: xp - spent, need: xpForLevel(n + 1) };
  }
  function tier(level, levels) {
    var i = 0; levels.forEach(function (v, k) { if (level >= v) i = k; }); return i;
  }
  function rankFor(level, style) { return (style === 'fantasy' ? FANTASY : MILITARY)[tier(level, RANK_LEVELS)]; }
  function rankStyle() {
    try { return root.localStorage.getItem(PREF_KEY) === 'fantasy' ? 'fantasy' : 'military'; }
    catch (e) { return 'military'; }
  }
  function eligible(r, now) {
    return r && number(r.start) && r.start <= now && r.workoutId != null && r.exerciseId != null &&
      Number.isInteger(r.reps) && r.reps > 0 && (r.w == null || number(r.w) && r.w >= 0) &&
      !r.warm && !r.isWarmup && r.done !== false && r.completed !== false;
  }
  function validRecords(records, now) {
    return array(records).filter(function (r) { return eligible(r, now); }).slice().sort(function (a, b) {
      return a.start - b.start || String(a.workoutId).localeCompare(String(b.workoutId)) ||
        (a.order || 0) - (b.order || 0);
    });
  }
  function points(records, now) {
    now = number(now) ? now : Date.now();
    var rs = validRecords(records, now), buckets = new Map(), best = new Map(), sessions = new Map();
    var setXp = 0, prs = 0, prsThisWeek = 0, thisWeek = weekStart(now);
    rs.forEach(function (r) {
      var vol = (r.w || 0) * r.reps, key = weekStart(r.start) + '|' + r.muscle;
      var used = buckets.get(key) || 0;
      var gain = Math.min(10 + Math.floor(Math.min(40, vol / 50)), Math.max(0, CAP - used));
      buckets.set(key, used + gain); setXp += gain;
      var previous = best.get(r.exerciseId), w = r.w || 0;
      if (w > 0 && (previous == null || w > previous)) {
        if (previous != null) { prs++; if (r.start >= thisWeek) prsThisWeek++; }
        best.set(r.exerciseId, w);
      }
      if (!sessions.has(r.workoutId)) sessions.set(r.workoutId, r.start);
    });
    var weeks = new Map();
    sessions.forEach(function (start) { var w = weekStart(start); weeks.set(w, (weeks.get(w) || 0) + 1); });
    var wk = (weeks.get(thisWeek) || 0) >= 2 ? thisWeek : weekStart(thisWeek - 1), streak = 0;
    while ((weeks.get(wk) || 0) >= 2) { streak++; wk = weekStart(wk - 1); }
    var sessionXp = sessions.size * 50, prXp = prs * 100, streakXp = streak * 150;
    return { xp: setXp + sessionXp + prXp + streakXp, setXp: setXp, sessionXp: sessionXp,
      prXp: prXp, streakXp: streakXp, prs: prs, prsThisWeek: prsThisWeek,
      streak: streak, sessions: sessions, records: rs };
  }
  /** Read saved, finished workouts only. The active workout and warm-ups never earn XP. */
  function snapshot(state, exercises, now) {
    state = state || {}; now = number(now) ? now : Date.now();
    var byId = new Map(array(exercises).map(function (e) { return [String(e.id), e]; }));
    var records = [], workouts = [], seen = new Set();
    array(state.workouts).forEach(function (w) {
      if (!w || w.id == null || seen.has(String(w.id)) || !number(w.start) || w.start > now ||
          !number(w.end) || w.end < w.start) return;
      seen.add(String(w.id));
      var local = [], volume = 0, order = 0;
      array(w.items).forEach(function (it) {
        var e = it && byId.get(String(it.exId)); if (!e) return;
        array(it.sets).forEach(function (s) {
          if (!s || s.done !== true || s.warm) return;
          var r = { workoutId: w.id, start: w.start, exerciseId: e.id, name: e.name,
            muscle: e.muscle, secondary: e.secondary || '', pattern: e.pattern || '',
            w: s.w, reps: s.r, rpe: s.rpe, order: order++ };
          if (!eligible(r, now)) return;
          local.push(r); volume += (r.w || 0) * r.reps;
        });
      });
      if (local.length) { records.push.apply(records, local); workouts.push({ id: w.id, start: w.start, volume: volume }); }
    });
    return { records: records, workouts: workouts, settings: state.settings || {} };
  }
  function recovery(records, now) {
    var f = {}; MUSCLES.forEach(function (m) { f[m] = 0; });
    records.forEach(function (r) {
      var h = (now - r.start) / 3600000; if (h < 0 || h >= 72) return;
      var d = 1 - h / 72;
      if (Object.prototype.hasOwnProperty.call(f, r.muscle)) f[r.muscle] += 10 * d;
      String(r.secondary || '').split(',').map(function (s) { return s.trim(); }).forEach(function (m) {
        if (Object.prototype.hasOwnProperty.call(f, m)) f[m] += 5 * d;
      });
    });
    var out = {}; MUSCLES.forEach(function (m) { out[m] = Math.round(clamp(100 - f[m], 0, 100)); }); return out;
  }
  function strength(records, bw, now) {
    if (!number(bw) || bw <= 0) return { score: null, ratios: {} };
    // Same game benchmarks as TrainingEngine.strengthScore, not measured physical ability.
    var lifts = [
      ['Squat', ['Barbell Back Squat'], 2.75], ['Bench', ['Barbell Bench Press'], 2],
      ['Deadlift', ['Conventional Deadlift', 'Sumo Deadlift', 'Trap Bar Deadlift'], 3],
      ['Overhead press', ['Overhead Press'], 1.35]
    ];
    var values = [], ratios = {};
    lifts.forEach(function (l) {
      var best = 0;
      records.forEach(function (r) {
        if (now - r.start <= 90 * DAY && l[1].indexOf(r.name) >= 0 && r.w > 0 && r.reps <= 10)
          best = Math.max(best, r.w * (1 + r.reps / 30));
      });
      if (best > 0) { ratios[l[0]] = best / bw; values.push(Math.min(1, best / bw / l[2]) * 1000); }
    });
    return { ratios: ratios, score: values.length ? Math.round(values.reduce(function (s, x) { return s + x; }, 0) / values.length) : null };
  }
  function compute(state, exercises, now, style) {
    now = number(now) ? now : Date.now();
    var snap = snapshot(state, exercises, now), p = points(snap.records, now), rs = p.records, ws = snap.workouts;
    var lv = levelFrom(p.xp), stage = tier(lv.level, STAGE_LEVELS), rec = recovery(rs, now);
    var hp = Math.round(MUSCLES.reduce(function (s, m) { return s + rec[m]; }, 0) / MUSCLES.length);
    var recent = rs.filter(function (r) { return now - r.start <= 60 * DAY; });
    var score = strength(rs, (snap.settings.lifter || {}).bw, now), thisWeek = weekStart(now);
    var className = { STRENGTH: 'Juggernaut', HYPERTROPHY: 'Titan', CONDITIONING: 'Ranger', GENERAL: 'Operator' }[snap.settings.goal] || 'Titan';
    var workouts30 = ws.filter(function (w) { return now - w.start <= 30 * DAY; }).length;
    function stat(key, name, value, hint) { return { key: key, name: name, value: clamp(value, 1, 99), hint: hint }; }
    var attrs = [
      stat('STR', 'Strength', score.score == null ? Math.floor(recent.filter(function (r) { return r.reps <= 6 && r.w > 0; }).length / 2) : Math.floor(score.score / 10), 'Game score from big-lift estimates, or low-rep training when no benchmark is available.'),
      stat('END', 'Endurance', Math.floor(recent.filter(function (r) { return r.reps >= 12 || CARDIO.indexOf(r.pattern) >= 0; }).length / 2), 'High-rep sets and conditioning logged in the last 60 days.'),
      stat('PWR', 'Power', recent.filter(function (r) { return EXPLOSIVE.indexOf(r.pattern) >= 0; }).length, 'Explosive movement patterns logged in the last 60 days.'),
      stat('VIT', 'Vitality', Math.floor(hp / 2), 'Game recovery component only. Web has no dated weigh-in log.'),
      stat('WILL', 'Willpower', p.streak * 10 + workouts30 * 3, 'Current weekly streak and completed workouts in the last 30 days.')
    ];
    var counts = {}; rs.forEach(function (r) { var part = partOf(r.muscle); if (part) counts[part] = (counts[part] || 0) + 1; });
    var parts = PARTS.map(function (name) { var n = counts[name] || 0; return { name: name, sets: n, level: 1 + Math.floor(Math.sqrt(n)) }; });
    function achievement(id, title, detail, unlocked, available) {
      return { id: id, title: title, detail: detail, unlocked: !!unlocked, available: available !== false };
    }
    var maxVolume = ws.reduce(function (v, w) { return Math.max(v, w.volume); }, 0);
    var achievements = [
      achievement('first', 'First Blood', 'Finish your first workout', ws.length >= 1),
      achievement('regular', 'Regular', 'Finish 10 workouts', ws.length >= 10),
      achievement('veteran', 'Veteran', 'Finish 50 workouts', ws.length >= 50),
      achievement('centurion', 'Centurion', 'Finish 100 workouts', ws.length >= 100),
      achievement('record', 'Record Breaker', 'Beat a previous best weight', p.prs >= 1),
      achievement('pr-machine', 'PR Machine', 'Set 25 weight PRs', p.prs >= 25),
      achievement('volume', 'Ten Thousand', 'Log 10,000 lb volume in one workout', maxVolume >= 10000),
      achievement('streak', 'Iron Month', 'Current 4-week streak with 2+ workouts per week', p.streak >= 4),
      achievement('bench', 'Bodyweight Bench', 'Bench your body weight (estimated 1RM, recent 90 days)', (score.ratios.Bench || 0) >= 1),
      achievement('deadlift', 'Double Deadlift', 'Deadlift 2x body weight (estimated 1RM, recent 90 days)', (score.ratios.Deadlift || 0) >= 2),
      achievement('weigh-in', 'Weigh-In Discipline', 'Needs a dated weigh-in log. A profile weight is not history.', false, false),
      achievement('mythic', 'Mythic', 'Reach level 50', lv.level >= 50)
    ];
    var weekRs = rs.filter(function (r) { return r.start >= thisWeek; });
    var legDays = new Set(weekRs.filter(function (r) { return partOf(r.muscle) === 'Legs'; }).map(function (r) { return r.workoutId; })).size;
    function quest(id, title, progress, target) { return { id: id, title: title, progress: progress, target: target, done: progress >= target }; }
    return { name: String(snap.settings.name || 'Lifter'), heroClass: className, level: lv.level, xp: p.xp,
      xpIntoLevel: lv.into, xpForNext: lv.need, rank: rankFor(lv.level, style), stage: stage,
      stageName: STAGES[stage], gear: STAGE_GEAR[stage], nextStageLevel: STAGE_LEVELS[stage + 1] || null,
      hp: hp, weeklyStreak: p.streak, attributes: attrs, parts: parts, achievements: achievements,
      quests: [quest('train', 'Train 3 times this week', ws.filter(function (w) { return w.start >= thisWeek; }).length, 3),
        quest('legs', 'Hit legs twice this week', legDays, 2), quest('pr', 'Boss fight: set a new PR', p.prsThisWeek, 1)],
      breakdown: { sets: p.setXp, sessions: p.sessionXp, prs: p.prXp, streak: p.streakXp },
      workoutCount: ws.length, thisWeek: thisWeek, savedWorkoutIds: ws.map(function (w) { return w.id; }) };
  }
  function install(api) {
    if (!api) return;
    api.xpTotal = function (records) { return points(records, Date.now()).xp; };
    api.levelFrom = levelFrom;
    api.rankFor = function (level) { return rankFor(level, rankStyle()); };
  }
  var api = { compute: compute, snapshot: snapshot, points: points, levelFrom: levelFrom, xpForLevel: xpForLevel,
    rankFor: rankFor, rankStyle: rankStyle, partOf: partOf, weekStart: weekStart, install: install,
    STAGES: STAGES, STAGE_LEVELS: STAGE_LEVELS, STAGE_GEAR: STAGE_GEAR, PREF_KEY: PREF_KEY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.LHHero = api; install(root.LH); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
