from pathlib import Path
import re

def edit(path, old, new, count=1):
    p=Path(path); s=p.read_text()
    if old not in s:
        if new in s: return
        raise RuntimeError(f'Missing repair anchor in {path}: {old[:100]!r}')
    if count and s.count(old)!=count: raise RuntimeError(f'Ambiguous anchor in {path}: {old[:80]}')
    p.write_text(s.replace(old,new))

def section(path,start,end,new):
    p=Path(path);s=p.read_text();a=s.index(start);b=s.index(end,a);p.write_text(s[:a]+new+s[b:])

edit('index.html','<script src="progression.js"></script>','<script src="progression.js"></script>\n<script src="integrity.js"></script>')
edit('sw.js',"'progression.js',","'progression.js', 'integrity.js',")
p=Path('sw.js');p.write_text(re.sub(r"var VERSION = '[^']+';","var VERSION = 'lifthub-2.8.1-audit-repair';",p.read_text()))
edit('app.js',"Lift Hub web 2.8 ","Lift Hub web 2.8.1 ")
edit('app.js','notes: {}, locks: {}, measures: [], routines: [], weighIns: []','notes: {}, locks: {}, measures: [], routines: [], weighIns: [], earnedAchievements: [], timerState: null')
edit('app.js','  function save() {\n    try {','  function save() {\n    if (typeof timer !== \'undefined\') S.timerState = timer;\n    try {')
edit('app.js','  function render() {\n    header();','  function render() {\n    save();\n    header();')
edit('app.js','  var timer = null, tTick = null, wakeLock = null;','  var timer = null, tTick = null, wakeLock = null;\n  try { timer = LHIntegrity.validateTimer(S.timerState, EX); } catch (e) { toast("Saved timer is invalid; workout history is unchanged."); }')
edit('app.js',"      var tb = $('#tbest'); if (tb) tb.innerHTML = tBestLine();\n      return;","      var tb = $('#tbest'); if (tb) tb.innerHTML = tBestLine();\n      save(); return;")
edit('app.js',"b.textContent = '+1 round (' + timer.amrap + ')'; break;","b.textContent = '+1 round (' + timer.amrap + ')'; save(); break;")
edit('app.js',"save(); timer = null; toast('Saved'); tab = 'history'; render(); xpReport(before);","timer = null; save(); toast('Saved'); tab = 'history'; render(); xpReport(before);")
edit('app.js',"if (hadSw && !reloaded && !S.active)","if (hadSw && !reloaded && !S.active && !timer && !rd)")
edit('app.js',"  render();\n  if ('serviceWorker'", "  if (timer && timer.stage === 'run') tTick = setInterval(tDraw, 250);\n  window.addEventListener('pagehide', save);\n  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });\n  render();\n  if ('serviceWorker'")
edit('app.js','function putRoutine(name, items, replaceId) {','function putRoutine(name, items, replaceId, replaceNamed) {')
edit('app.js','    if (!name || !items.length) return;\n    S.routines =','    if (!name || !items.length) return;\n    name = LHIntegrity.uniqueName(name, S.routines, replaceId, replaceNamed);\n    S.routines =')
edit('app.js','putRoutine(progRoutineName(t, d), items);','putRoutine(progRoutineName(t, d), items, null, true);')
section('app.js','  function replanItem(', '  function newSets(', '''  function replanItem(i, exId) {
    // Retain the original target and apply cycle and final limits exactly once.
    S.plan = LHIntegrity.replacePlan(LH, S.plan, i, BY[exId], records(), S.plan.goal,
      avail(), Date.now(), lifter(), BY);
  }

''')
edit('app.js',"if (!w.items.length) { S.active = null; stopRest(); save(); toast('No checked sets, nothing saved'); render(); return; }","if (!w.items.some(function (it) { return it.sets.some(function (s) { return s.done && !s.warm && s.r > 0; }); })) { S.active = null; stopRest(); save(); toast('No completed working sets, nothing saved'); render(); return; }")
# Count only eligible sessions, including when reading older warm-up-only history.
edit('app.js','    var ws = S.workouts.map(function (w) {','    var ws = S.workouts.filter(function (w) { return w.end != null && w.start <= Date.now() && w.items.some(function (it) { return it.sets.some(function (s) { return s.done && !s.warm && s.r > 0; }); }); }).map(function (w) {')
edit('app.js','    return LH.hero(records(), ws, wi.map(function (x) { return x.day; }), PATTERN,\n      { goal: S.settings.goal, rankStyle: S.settings.rankStyle, bw: bw, sex: S.settings.lifter.sex }, Date.now());', '''    var hero = LH.hero(records(), ws, wi.map(function (x) { return x.day; }), PATTERN,
      { goal: S.settings.goal, rankStyle: S.settings.rankStyle, bw: bw, sex: S.settings.lifter.sex,
        earnedAchievements: S.earnedAchievements }, Date.now());
    var earned = hero.achievements.filter(function (a) { return a.unlocked; }).map(function (a) { return a.title; });
    var union = Array.from(new Set(S.earnedAchievements.concat(earned)));
    if (union.length !== S.earnedAchievements.length) { S.earnedAchievements = union; save(); }
    return hero;''')
edit('app.js',"          if (!s.done || s.warm) return;","          if (!s.done || s.warm || !(s.r > 0) || !Number.isFinite(s.r) || w.end == null || w.start > Date.now()) return;")
edit('logic.js','    xp += streak * 150;','    // Bank each qualifying week permanently; current streak is display-only.\n    xp += Object.keys(perWeek).filter(function (k) { return perWeek[k] >= 2; }).length * 150;')
edit('logic.js','function add(t, d, u) { out.push({ title: t, detail: d, unlocked: !!u }); }','function add(t, d, u) { out.push({ title: t, detail: d, unlocked: !!u || (opts.earnedAchievements || []).indexOf(t) >= 0 }); }')
# Normal data restoration is validated before writes and keeps a durable local rollback copy.
section('app.js','  function importBackup(file) {','  // ---------- events ----------', '''  function importBackup(file) {
    if (file.size > 20 * 1024 * 1024) { toast('Backup exceeds the 20 MB limit. Nothing changed.'); return; }
    var r = new FileReader();
    r.onerror = function () { toast('Could not read the backup. Nothing changed.'); };
    r.onload = function () {
      var previous = S, previousTimer = timer, previousRest = restEnd, priorRaw;
      var committed = false;
      try {
        var candidate = LHIntegrity.backup(JSON.parse(r.result), defaults, EX);
        if (!confirm('Replace this browser data with ' + candidate.workouts.length + ' workouts? A local safety copy will be kept.')) return;
        priorRaw = localStorage.getItem(KEY);
        if (priorRaw !== null) localStorage.setItem('lifthub.restoreSafety.v1', priorRaw);
        localStorage.setItem(KEY, JSON.stringify(candidate));
        committed = true;
        S = candidate; timer = candidate.timerState; restEnd = 0;
        clearInterval(tTick); tTick = null;
        if (timer && timer.stage === 'run') tTick = setInterval(tDraw, 250);
        render(); toast('Restored ' + S.workouts.length + ' workouts.');
      } catch (e) {
        if (committed) {
          S = previous; timer = previousTimer; restEnd = previousRest;
          try { if (priorRaw === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, priorRaw); } catch (_) { }
          clearInterval(tTick); tTick = timer && timer.stage === 'run' ? setInterval(tDraw, 250) : null;
          try { render(); } catch (_) { }
        }
        toast('Restore rejected: ' + e.message + ' Existing history kept.');
      }
    };
    r.readAsText(file);
  }

''')
# Do not automatically replace the restored workout state on initial timer load or older cached plan.
# Existing audit assertions now exercise the installed guard, not the deliberately untouched base logic.
edit('test/feature-audit.js',"require('../progression.js').enhance(LH);","require('../progression.js').enhance(LH);\nrequire('../integrity.js').install(LH, seed.exercises);")
# Permanent awards are stored by the actual application; test the explicit pure-engine ledger contract.
edit('test/feature-audit.js',"const at=weight=>LH.hero(h,ws,[],{}, {goal:'HYPERTROPHY',rankStyle:'military',bw:weight,sex:'MALE'},now).achievements.find(a=>a.title==='Bodyweight Bench').unlocked;", "const earned = LH.hero(h,ws,[],{}, {goal:'HYPERTROPHY',bw:200,sex:'MALE'},now).achievements.filter(a=>a.unlocked).map(a=>a.title);\n  const at=weight=>LH.hero(h,ws,[],{}, {goal:'HYPERTROPHY',rankStyle:'military',bw:weight,sex:'MALE',earnedAchievements:earned},now).achievements.find(a=>a.title==='Bodyweight Bench').unlocked;")
Path('AUDIT_REPAIRS.md').write_text('''# Audit repairs (candidate; not deployed)

Application baseline: web 2.8, commit 2c797a4c1b9eb09dd0e485170f7acbdfd905e33c.

- Strict versioned backup validation before writes; a local pre-restore safety copy; rollback on commit/render errors.
- Saved routines use the same guarded progression as generated workouts.
- Targets survive plan swaps; cycle changes are applied once; fixed routines remain explicit overrides.
- Final auto plans enforce projected weekly/session fractional set credit and recalculate duration after cycle changes. Time budgets trim work, not the displayed estimate.
- Save-as-new and rename collisions choose a unique name. Only explicit template resets replace named routines.
- Completed working sets are required for session rewards; old warm-up-only history is not rewarded.
- Qualifying-week XP is banked; the current streak remains separate. Award titles are persisted in earnedAchievements and included in backups.
- Timer setup, clock, pause state, round counts and results survive reload. Updates never force reload during a timer or routine edit.

No runtime dependency or storage wipe. Existing valid version-1 backups normalize optional older fields. Physical iPhone/Safari verification remains separate.
''')
p=Path('CLAUDE.md');p.write_text(p.read_text()+'\n## Audit repair candidate\nSee AUDIT_REPAIRS.md and the fix/audit-integrity-2026-12-07 PR for current test results. Not deployed until merged.\n')
print('Web application repair applied.')
