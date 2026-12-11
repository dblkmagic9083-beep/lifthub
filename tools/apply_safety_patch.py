"""Apply the bounded safety audit fixes once, with exact source anchors. No dependencies."""
from pathlib import Path
import hashlib

R = Path(__file__).resolve().parents[1]
MARK = R / 'docs/SAFETY_IMPLEMENTATION.md'
if MARK.exists():
    print('Safety patch already applied; validate the existing source.')
    raise SystemExit(0)
assert hashlib.sha1(b'blob ' + str(len((R/'app.js').read_bytes())).encode() + b'\0' + (R/'app.js').read_bytes()).hexdigest() == 'dd2621a5412f4b6d02309ce26d2ee53365380fd5', 'Review changed app.js before applying'

def edit(path, before, after, count=1):
    p=R/path; text=p.read_text(); assert text.count(before)==count, (path, before[:100], text.count(before)); p.write_text(text.replace(before,after))

def write(path, text):
    p=R/path; p.parent.mkdir(parents=True,exist_ok=True); p.write_text(text)

write('safety.js', r'''/* Versioned safety preferences and pre-write legacy backup validation. No diagnosis. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./seed.js'):root.LH_SEED);if(typeof module==='object'&&module.exports)module.exports=api;else root.LH_SAFETY=api;})(globalThis,function(seed){
'use strict';
const knownExercises=new Set(seed.exercises.map(e=>e.id));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function check(ok,label){if(!ok)throw new Error('Invalid backup/state: '+label);}
function obj(x,p){check(x&&typeof x==='object'&&!Array.isArray(x),p+' must be an object');}
function arr(x,p){check(Array.isArray(x)&&x.length<=100000,p+' must be an array');}
function num(x,p,min=0,max=Number.MAX_SAFE_INTEGER,integer=false){check(typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max&&(!integer||Number.isSafeInteger(x)),p+' must be a finite '+(integer?'whole ':'')+'number');}
function str(x,p){check(typeof x==='string'&&x.length<=100000,p+' must be text');}
function opt(o,k,f){if(own(o,k)&&o[k]!=null)f(o[k],k);}
function bool(x,p){check(typeof x==='boolean',p+' must be boolean');}
function id(x,p){num(x,p,1,Number.MAX_SAFE_INTEGER,true);}
function unique(xs,f,p){check(new Set(xs.map(f)).size===xs.length,'duplicate '+p);}
function date(x,p){str(x,p);check(/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x,p+' must be YYYY-MM-DD');}
function enumeration(xs){return (v,p)=>check(xs.includes(v),p+' is unsupported');}
function set(s){obj(s,'set');opt(s,'w',num);opt(s,'r',(v,p)=>num(v,p,0,1000000,true));opt(s,'rpe',(v,p)=>num(v,p,1,10));opt(s,'done',bool);opt(s,'warm',bool);}
function item(i,planned=false){obj(i,'workout item');id(i.exId,'exercise ID');check(knownExercises.has(i.exId),'unknown exercise ID');arr(i.sets,'sets');if(planned)check(i.sets.length>0,'plan item has no sets');i.sets.forEach(set);opt(i,'rest',num);opt(i,'note',str);opt(i,'ss',(v,p)=>num(v,p,0,100000,true));}
function workout(w){obj(w,'workout');id(w.id,'workout ID');num(w.start,'workout start',1);opt(w,'end',(v,p)=>num(v,p,w.start));opt(w,'note',str);arr(w.items,'workout items');w.items.forEach(i=>item(i));}
function policy(s){const p=s.settings.safety;if(p==null)return {version:1,hold:s.settings.hybridProfile?.readiness==='PAIN',estimates:false};obj(p,'safety');check(p.version===1,'unsupported safety version');bool(p.hold,'safety hold');bool(p.estimates,'load estimate preference');return p;}
function held(s){return policy(s).hold||s.settings.hybridProfile?.readiness==='PAIN';}
function update(s,changes){const next=Object.assign({},s,{settings:Object.assign({},s.settings,{safety:Object.assign({},policy(s),changes)})});policy(next);return next;}
function validate(s){
 obj(s,'state');obj(s.settings,'settings');arr(s.workouts,'workouts');s.workouts.forEach(workout);unique(s.workouts,w=>w.id,'workout IDs');
 opt(s,'v',(v,p)=>check(v===1,p+' is unsupported'));
 if(s.active!=null){workout(s.active);check(!s.workouts.some(w=>w.id===s.active.id),'active workout already saved');}
 if(s.plan!=null){obj(s.plan,'plan');arr(s.plan.items,'plan items');s.plan.items.forEach(i=>item(i,true));opt(s.plan,'minutes',num);opt(s.plan,'dayName',str);opt(s.plan,'locked',bool);opt(s.plan,'splitDay',(v,p)=>num(v,p,-1,100000,true));opt(s.plan,'goal',enumeration(['STRENGTH','HYPERTROPHY','GENERAL','CONDITIONING']));}
 const st=s.settings;
 opt(st,'goal',enumeration(['STRENGTH','HYPERTROPHY','GENERAL','CONDITIONING']));opt(st,'split',enumeration(['AUTO','FULL_BODY','UPPER_LOWER','PPL']));
 for(const k of ['minutes','dbMax','kbMax','bar','cycleStart','splitDay'])opt(st,k,num);
 for(const k of ['name','rankStyle'])opt(st,k,str);opt(st,'autoDeload',bool);
 if(own(st,'gear')){arr(st.gear,'gear');st.gear.forEach(g=>str(g,'gear item'));}
 if(own(st,'lifter')){obj(st.lifter,'lifter');opt(st.lifter,'sex',enumeration(['MALE','FEMALE']));opt(st.lifter,'exp',enumeration(['BEGINNER','NOVICE','INTERMEDIATE','ADVANCED']));opt(st.lifter,'bw',(v,p)=>num(v,p,70,500));opt(st.lifter,'heightIn',num);}
 policy(s);
 for(const key of ['routines','measures','weighIns'])if(own(s,key))arr(s[key],key);
 (s.routines||[]).forEach(r=>{obj(r,'routine');id(r.id,'routine ID');str(r.name,'routine name');arr(r.items,'routine items');r.items.forEach(i=>{obj(i,'routine item');id(i.exId,'exercise ID');check(knownExercises.has(i.exId),'unknown exercise ID');opt(i,'sets',(v,p)=>num(v,p,0,1000,true));opt(i,'reps',(v,p)=>num(v,p,0,1000000,true));opt(i,'note',str);});});
 unique(s.routines||[],r=>r.id,'routine IDs');
 (s.measures||[]).forEach(m=>{obj(m,'measurement');date(m.day,'measurement day');str(m.kind,'measurement kind');num(m.v,'measurement value',0);});
 (s.weighIns||[]).forEach(w=>{obj(w,'weigh-in');date(w.day,'weigh-in day');num(w.lb,'body weight',0);});
 for(const key of ['notes','locks','swapOuts'])if(own(s,key)){obj(s[key],key);Object.entries(s[key]).forEach(([k,v])=>{check(!['__proto__','constructor','prototype'].includes(k),'unsafe map key');if(key==='notes')str(v,'setup note');if(key==='swapOuts')num(v,'skip count',0,Number.MAX_SAFE_INTEGER,true);if(key==='locks'){arr(v,'locked exercises');v.forEach(x=>id(x,'locked exercise ID'));}});}
 opt(s,'lastBackup',num);opt(s,'restEnd',num);return s;
}
return Object.freeze({validate,policy,held,update});
});
''')
# Load safety before storage normalization, in both browser and Node.
edit('index.html','<script src="activity-session.js"></script>','<script src="safety.js"></script>\n  <script src="activity-session.js"></script>')
edit('sw.js',"'activity-session.js'","'safety.js', 'activity-session.js'")
edit('activity-session.js',"common ? require('./hybrid.js') : root.LH_HYBRID);","common ? require('./hybrid.js') : root.LH_HYBRID,\n    common ? require('./safety.js') : root.LH_SAFETY);")
edit('activity-session.js','function (Store, Editor, Hybrid) {','function (Store, Editor, Hybrid, Safety) {')
edit('activity-session.js','    const next = Store.migrateState(state);','    Safety.validate(state);\n    const next = Store.migrateState(state);',1)
# New version refuses silent import by older clients that do not understand the safety preference.
edit('activity-session.js',"app: 'lifthub-web', version: 3","app: 'lifthub-web', version: 4")
edit('activity-session.js','![1, 2, 3].includes(o.version)','![1, 2, 3, 4].includes(o.version)')

p=R/'app.js'; app=p.read_text()
def replace(before,after,count=1):
 global app
 assert app.count(before)==count,(before[:100],app.count(before));app=app.replace(before,after)
def function(name, new):
 global app
 start=app.index('  function '+name+'('); end=app.index('\n  // ---------- events ----------',start) if name=='importBackup' else app.find('\n  function ',start+4)
 # Functions are at the same indentation; comments between them are kept when provided.
 assert end>start,name
 app=app[:start]+new.rstrip()+'\n'+app[end:]

replace('  var WARMUP_REST = 45;','  var WARMUP_REST = 45;\n  var Safety = window.LH_SAFETY, retrySave = null, saveError = "";')
replace('    S = normalized;','    S = normalized;\n    clearSaveFailure();')
replace("catch (e) { toast('Not saved: ' + e.message); return false; }","catch (e) { saveFailure(e, function () { if (save()) render(); }); return false; }")
# Abort every legacy success/close action when its write fails; keep drafts in memory.
# The initial cycle timestamp is not essential to app boot, so a failed write must not abort boot.
replace('save();','if (!save()) return;',app.count('save();'))
replace('if (!S.settings.cycleStart) { S.settings.cycleStart = Date.now(); if (!save()) return; }','if (!S.settings.cycleStart) { S.settings.cycleStart = Date.now(); save(); }')
replace("function lifter() { return LH.lifterComplete(S.settings.lifter) ? S.settings.lifter : null; }","function lifter() { return Safety.policy(S).estimates && LH.lifterComplete(S.settings.lifter) ? S.settings.lifter : null; }")
# A profile alone is not demonstrated capacity; estimates require explicit opt-in.
replace('    if (lifter()) return \x27\x27;',"    if (LH.lifterComplete(S.settings.lifter)) return '';" )
replace('Then new lifts start with a suggested weight instead of a blank box.','Optional estimates are off until enabled in Safety / estimates. They are not tested strength.')
replace('  function makePlan(seed) {','  function makePlan(seed) {\n    if (!allowPrescription()) return;')
replace('  function loadRoutine(r) {','  function loadRoutine(r) {\n    if (!allowPrescription()) return;')
replace('  function tStart() {','  function tStart() {\n    if (!allowPrescription()) return;')
replace('    startLifting: function (plan) {','    startLifting: function (plan) {\n      if (!allowPrescription()) throw new Error("Safety hold is active");')
replace('          if (!s.warm && s.rpe == null) s.rpe = 8;','          // Unreported effort stays null. Only an explicit effort selection records RPE.')

function('startWorkout',r'''  function startWorkout(items) {
    if (items.length && !allowPrescription()) return;
    if (S.active) { toast('Finish the existing workout first.'); return; }
    var next = JSON.parse(JSON.stringify(S));
    if (S.plan && items === S.plan.items && S.plan.splitDay >= 0) {
      next.settings.splitDay = (S.plan.splitDay + 1) % (LH.SPLITS[S.settings.split].days.length || 1);
    }
    next.active = { id: Date.now(), start: Date.now(), items: items.map(function (it) {
      return { exId: it.exId, rest: it.rest, note: it.note, sets: newSets(it) };
    }) };
    try { persistState(next); } catch (e) { saveFailure(e, function () { startWorkout(items); }); return; }
    tab = 'today'; render();
  }''')
function('finishWorkout',r'''  function finishWorkout() {
    if (!S.active) return;
    var next = JSON.parse(JSON.stringify(S)), w = next.active;
    w.items.forEach(function (it) { it.sets = it.sets.filter(function (s) { return s.done; }); });
    w.items = w.items.filter(function (it) { return it.sets.length; }); w.end = Date.now();
    var before = heroNow();
    if (w.items.length) next.workouts.push(w);
    next.active = null; next.plan = null; next.restEnd = 0;
    try { persistState(next); } catch (e) { saveFailure(e, finishWorkout); return; }
    restEnd = 0; drawRest();
    if (!w.items.length) { toast('No checked sets, nothing saved'); render(); return; }
    var vol = 0; w.items.forEach(function (it) { vol += LH.volume(it.sets); });
    toast('Saved. Volume ' + Math.round(vol).toLocaleString() + ' lb');
    tab = 'history'; render(); xpReport(before);
  }

  // ---------- timed workouts (Tabata, EMOM, AMRAP, intervals) ----------
  var timer = null, tTick = null, wakeLock = null;''')
# Replacement above includes the original timer declaration between functions.
function('tSave',r'''  function tSave() {
    if (!timer) return;
    var T = timer;
    var items = T.ex.filter(function (id) { return (T.res[id] || {}).r > 0; }).map(function (id) {
      var r = T.res[id]; return { exId: id, rest: 0, note: '', sets: [{ w: r.w > 0 ? r.w : null, r: r.r, rpe: null, done: true }] };
    });
    if (!items.length) { toast('Enter reps for at least one exercise'); return; }
    var note = LH.timerSummary(tSettings(), T.ex.length, T.ph) + (T.format === 'AMRAP' && T.amrap > 0 ? ', ' + T.amrap + ' rounds' : '');
    var before = heroNow(), next = JSON.parse(JSON.stringify(S));
    next.workouts.push({ id: Date.now(), start: T.start, end: Math.max(T.end || Date.now(), T.start + 60000), note: note, items: items });
    try { persistState(next); } catch (e) { saveFailure(e, tSave); return; }
    timer = null; toast('Saved'); tab = 'history'; render(); xpReport(before);
  }

  // ---------- PR alerts ----------
  var prTimer = null;''')
# Preserve successful import vs UI refresh distinction. Preflight all legacy nested data before replacement.
function('importBackup',r'''  function importBackup(file) {
    var r = new FileReader();
    r.onerror = function () { saveFailure(new Error('Backup could not be read. Nothing replaced.'), null); };
    r.onload = function () {
      var committed = false;
      try {
        var d = window.LH_ACTIVITY_SESSION.restore(r.result);
        // An older backup cannot silently dismiss a currently active concern.
        if (Safety.held(S)) d = Safety.update(d, { hold: true });
        if (!confirm('Replace lifting history, activity history and unfinished drafts with this backup (' + d.workouts.length + ' workouts)?')) return;
        persistState(d); committed = true; load(); window.LH_ACTIVITY_UI.reset(); restEnd = 0;
        toast('Restored ' + S.workouts.length + ' workouts and ' + S.activityLog.sessions.length + ' activities'); render();
      } catch (e) {
        saveFailure(new Error((committed ? 'Data was restored, but the screen could not refresh. Reload without clearing storage. ' : 'Restore refused; stored records were not replaced. ') + e.message), null);
      }
    };
    r.readAsText(file);
  }

  // ---------- events ----------''')
# Persistent failures sit outside the routed view, so navigating does not hide them.
helpers=r'''
  function clearSaveFailure() {
    retrySave = null; saveError = '';
    var el = document.getElementById('saveFailure'); if (el) el.remove();
  }
  function saveFailure(error, retry) {
    saveError = error.message || String(error); retrySave = retry;
    var el = document.getElementById('saveFailure');
    if (!el) { el = document.createElement('section'); el.id = 'saveFailure'; el.className = 'card'; el.setAttribute('role','alert'); document.getElementById('view').before(el); }
    el.replaceChildren();
    var text = document.createElement('p'); text.textContent = 'NOT SAVED: ' + saveError + ' Keep this window open. Your entries have not been discarded.'; el.appendChild(text);
    if (retry) { var b = document.createElement('button'); b.textContent = 'Retry last save'; b.id = 'retryLastSave'; b.onclick = function () { var run = retrySave; if (run) run(); }; el.appendChild(b); }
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
'''
replace('  function render() {',helpers+'\n  function render() {')
replace("    $('#view').innerHTML = v;","    $('#view').innerHTML = ((Safety.held(S) || tab === 'settings') ? safetyCard() : '') + v;")
replace("      case 'activities':",r'''      case 'safetyHold':
        try { persistState(Safety.update(S, {hold:true})); S.plan=null; render(); } catch(e) { saveFailure(e,null); } break;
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
      case 'activities':''')
# A failed hold write is still respected during the open session, without claiming persistence.
replace('try { persistState(Safety.update(S, {hold:true})); S.plan=null; render(); } catch(e) { saveFailure(e,null); } break;',"S=Safety.update(S,{hold:true});S.plan=null;if(save())render();else render();break;")
replace('<h2>Recovery</h2>','<h2>Lifting-fatigue estimate</h2><p class="dim">From logged lifting sets and a fixed 72-hour decay only. Excludes running, rucking, sleep and symptoms. No logs means unknown, not fully recovered.</p>')
replace("rec[m] + '%'","(records().some(function(r){return r.muscle===m||(r.secondary||'').split(',').map(function(x){return x.trim();}).includes(m);}) ? rec[m] + '% estimated' : 'Unknown')") if "rec[m] + '%'" in app else None
replace("'Target ' + SC.SETS_MIN", "'General guide, not a requirement: ' + SC.SETS_MIN") if "'Target ' + SC.SETS_MIN" in app else None
replace("' + rec[m] + '%</span>","' + (records().some(function(r){return r.muscle===m||(r.secondary||'').includes(m);}) ? rec[m] + '% estimate' : 'Unknown') + '</span>") if "' + rec[m] + '%</span>" in app else None
replace('Lift Hub web 2.10','Lift Hub web 2.11 candidate')
replace("        var miss = useProgram(pt);", "        var miss = useProgram(pt); if (miss == null) return;")
replace("toast('Backup saved')", "toast('Backup shared. Verify the saved file.')")
replace("toast('Backup downloaded')", "toast('Backup download requested. Verify the file.')")
p.write_text(app)
# Shared hold survives a normal readiness update, disabling hybrid mode, and midnight.
edit('hybrid-ui.js',"host.commit(Object.assign({},s,{settings:Object.assign({},s.settings,{hybridProfile:p})}));", "let next=Object.assign({},s,{settings:Object.assign({},s.settings,{hybridProfile:p})});if(p.readiness==='PAIN'||root.LH_SAFETY.held(s))next=root.LH_SAFETY.update(next,{hold:true});host.commit(next);")
edit('hybrid-ui.js','days=H.plan(p,today,now,events);return',"days=H.plan(p,today,now,events);if(root.LH_SAFETY.held(s))days.forEach(d=>{d.code='REST';d.reasons=['Safety hold active across modes. Review it in Settings; the hold does not expire at midnight.'];});return")
# Informational labels: keep the old numerical policy but never imply direct physiological measurement.
# Only newly saved effort remains unknown. Historical default-8 ratings cannot be identified reliably.
# Version the candidate cache; old published preview files are not rebuilt.
edit('sw.js','lifthub-2.10.1','lifthub-2.11.0')
for f in (R/'test').glob('*'):
 if f.suffix not in ('.js','.cjs'):continue
 t=f.read_text().replace('lifthub-2.10.1','lifthub-2.11.0')
 t=t.replace('assert.equal(backup.version, 3)','assert.equal(backup.version, 4)').replace('assert.equal(JSON.parse(backup).version, 3)','assert.equal(JSON.parse(backup).version, 4)')
 f.write_text(t)
write('docs/SAFETY_IMPLEMENTATION.md','''# Safety/reliability candidate (not deployed)

Implements the first three audit priorities, not the later conditioning/UI redesign.
- Failed legacy saves stop success messages and retain entries; finish/timer writes use a candidate copy, with a persistent retry/recovery panel.
- Full backups validate nested lifting records, routines, numeric values and settings before persistence. Full format 4 accepts 1-4; versioned safety preferences are explicit. Old records are not reinterpreted.
- Pain check-ins latch a shared hold. Normal check-ins, midnight, changing modes or restoring an older backup do not silently clear it. Explicit review clears the hold. Manual records and existing workout saves remain available; this is not medical clearance.
- Unreported new effort remains null. Starting-load estimates require opt-in. The old recovery display is labeled an estimate; unknown input is not measured recovery.
- No new dependencies, personal records, accounts, server, Android signing changes, or destructive migration.

Verification: see the actual branch workflow result and test logs. Physical phones, release publication and deployment are not established by code generation.
Deferred: per-movement restrictions, old timer measurement redesign, activity-purpose/intensity classification, curated demonstrations, new race blocks and full UI redesign. Legacy guessed RPE values are not silently rewritten. Timer recovery exports preserve raw input but are not an automatic timer restore facility.
''')
# Add a brief current entry without removing historical handoff evidence.
for f in ['CLAUDE.md','HANDOFF.md']:
 p=R/f;p.write_text('# Safety/reliability candidate\n\nThis branch is not a production release. Read docs/SAFETY_IMPLEMENTATION.md first.\nWeb candidate 2.11 / cache lifthub-2.11.0; full backup format 4.\nDo not deploy or clear storage to test it. Existing histories and targets must survive.\n\n'+p.read_text())
print('Applied safety candidate to source. Run all tests before committing generated files.')
