"""One-time exact-anchor maintenance patch for the reviewed safety candidate."""
from pathlib import Path
import re

def edit(path, before, after, count=1):
    p=Path(path); text=p.read_text()
    if text.count(before)!=count: raise RuntimeError(f'{path}: changed anchor: {before[:90]!r}')
    p.write_text(text.replace(before,after))
def block(path,start,end,replacement):
    p=Path(path);text=p.read_text()
    if text.count(start)!=1 or text.count(end)!=1: raise RuntimeError(f'{path}: changed block anchors')
    a=text.index(start);b=text.index(end,a);p.write_text(text[:a]+replacement+text[b:])

app='app.js'
edit(app,'var Safety = window.LH_SAFETY, retrySave = null, saveError = "";','var Safety = window.LH_SAFETY, saveFailures = new Map();')
edit(app,'function persistState(next) {','function persistState(next, operation) {')
edit(app,'    clearSaveFailure();',"    clearSaveFailure('state');\n    if (operation) clearSaveFailure(operation);")
edit(app,'return Safety.policy(S).estimates && LH.lifterComplete(S.settings.lifter)','return !Safety.held(S) && Safety.policy(S).estimates && LH.lifterComplete(S.settings.lifter)')
edit(app,'  function suggestion(it) {\n','  function suggestion(it) {\n    if (Safety.held(S)) return null;\n')
edit(app,'  function warmupsAllowed(it) {\n','  function warmupsAllowed(it) {\n    if (Safety.held(S)) return [];\n')
edit(app,"      case 'fill':\n","      case 'fill':\n        if (!allowPrescription()) break;\n")
edit(app,"      case 'warm':\n","      case 'warm':\n        if (!allowPrescription()) break;\n")
edit(app,'for (var k = j + 1; k < it.sets.length; k++)','for (var k = j + 1; !Safety.held(S) && k < it.sets.length; k++)')
edit(app,"var last = it.sets.filter(function (x) { return !x.warm; }).pop();","var last = Safety.held(S) ? null : it.sets.filter(function (x) { return !x.warm; }).pop();")
# Retain main's rollback behavior with an isolated candidate and a current-editor retry.
edit(app,'function putRoutine(name, items, replaceId) {','function putRoutine(name, items, replaceId, state) {\n    state = state || S;')
p=Path(app);text=p.read_text();a=text.index('  function putRoutine(');b=text.index('  function useProgram(',a)
p.write_text(text[:a]+text[a:b].replace('S.routines','state.routines')+text[b:])
block(app,"      case 'rSave':","      case 'planSave':","""      case 'rSave': commitRoutineDraft(); break;
      case 'rSaveNew':
        var nn = prompt('Name for the new routine', rd.name + ' (mine)');
        if (nn && nn.trim()) commitRoutineDraft(nn.trim());
        break;
""")
extra="""  function commitRoutineDraft(newName) {
    if (!rd || !rd.items.length) return;
    var editor = rd, next = JSON.parse(JSON.stringify(S));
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

"""
edit(app,'  function newSets(item) {',extra+'  function newSets(item) {')
edit(app,'try { persistState(next); } catch (e) { saveFailure(e, function () { startWorkout(items); }); return; }',"try { persistState(next, 'start'); } catch (e) { saveFailure(e, function () { startWorkout(items); }, false, 'start'); return; }")
edit(app,'  function finishWorkout() {\n    if (!S.active) return;',"  function finishWorkout(expectedId) {\n    if (!S.active || (expectedId != null && S.active.id !== expectedId)) {\n      saveFailure(new Error('The active workout changed. No other session was finished.'), null, false, 'finish'); return;\n    }\n    expectedId = S.active.id;")
edit(app,'try { persistState(next); } catch (e) { saveFailure(e, finishWorkout); return; }',"try { persistState(next, 'finish'); } catch (e) { saveFailure(e, function () { finishWorkout(expectedId); }, false, 'finish'); return; }")
edit(app,'try { persistState(next); } catch (e) { saveFailure(e, tSave); return; }',"try { persistState(next, 'timer'); } catch (e) { saveFailure(e, tSave, false, 'timer'); return; }")
edit(app,"case 'discard': if (confirm('Discard this workout? Nothing is saved.')) { S.active = null; stopRest(); if (!save()) return; render(); } break;","case 'discard': if (S.active && confirm('Discard this workout? Nothing is saved.')) discardWorkout(S.active.id); break;")
block(app,'  function clearSaveFailure() {','  function allowPrescription() {',"""  function clearSaveFailure(operation) {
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
""")
edit(app,"persistState(d); committed = true;","persistState(d, 'restore'); committed = true;")
edit(app,'null, committed);',"null, committed, 'restore');")
for file in ['sw.js','test/reconciliation.test.js','test/service-worker-upgrade-browser.cjs','test/live-site-browser.cjs']:
    p=Path(file)
    if p.exists():p.write_text(p.read_text().replace('lifthub-2.11.0','lifthub-2.11.1'))
p=Path('test/reconciliation.test.js');text,n=re.subn(r"const MAIN = '[a-f0-9]{40}';","const MAIN = '811b646a9f89c08ad6fa63c930077b20580f6b87';",p.read_text());assert n==1;p.write_text(text)
edit('.github/workflows/safety-candidate.yml','            node test/safety-browser.cjs','            node test/safety-browser.cjs\n            node test/review-regression-browser.cjs')
Path('test/review-regression-browser.cjs').write_text(r'''
'use strict';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const source=fs.readFileSync(path.join(__dirname,'activity-browser.cjs'),'utf8');
const begin='  const original = await snapshot();',end='\n}\nmain().catch';
if(source.split(begin).length!==2||source.split(end).length!==2)throw new Error('Browser harness changed');
const checks=String.raw`
  const fixture=require('./legacy-fixture.cjs')(require('../seed.js').exercises);fixture.active=null;
  await evaluate('localStorage.setItem("lifthub.v1",'+JSON.stringify(JSON.stringify(fixture))+')');await reload();
  assert.ok(require('../programs.js').some(p=>p.name==='Glute Focus Full Body (3d)'));
  await click('[data-a="timer"]');await click('[data-a="tGo"]');await click('[data-a="tEnd"]');await fill('[data-tr="r"]','12');
  const original=await snapshot();
  await evaluate('window.__write=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error("Synthetic disk full")};');
  await click('[data-a="tSave"]');await evaluate('Storage.prototype.setItem=window.__write;');
  await click('[data-tab="settings"]');await fill('[data-in="name"]','Unrelated successful write');
  assert.equal((await snapshot()).workouts.length,original.workouts.length);
  assert.equal(await evaluate('!!document.querySelector("[data-retry-operation=timer]")'),true,'unrelated writes must retain the failed timer retry');
  await click('[data-retry-operation="timer"]');assert.equal((await snapshot()).workouts.length,original.workouts.length+1);
  await reload();assert.equal((await snapshot()).workouts.length,original.workouts.length+1);
  console.log('PASS: timer retry survives unrelated successful writes; result saved exactly once');
  await click('[data-tab="today"]');await click('[data-a="rEdit"]');await fill('#rName','Review draft');
  const routineBefore=await evaluate('localStorage.getItem("lifthub.v1")');const routines=(await snapshot()).routines;
  await evaluate('Storage.prototype.setItem=function(){throw new Error("Synthetic disk full")};');await click('[data-a="rSave"]');
  assert.equal(await evaluate('localStorage.getItem("lifthub.v1")'),routineBefore);assert.deepEqual(await evaluate('window.__LH.state().routines'),routines);
  await fill('#rName','Review latest draft');await evaluate('Storage.prototype.setItem=window.__write;');await click('[data-retry-operation="routine"]');
  const updated=(await snapshot()).routines;assert.equal(updated.length,routines.length);assert.equal(updated.find(r=>r.id===routines[0].id)?.name,'Review latest draft');
  assert.deepEqual(updated.find(r=>r.name==='Review latest draft').items,routines[0].items);
  console.log('PASS: failed routine save changes neither persisted nor in-memory routines; retry uses latest draft');
  await click('[data-tab="today"]');await click('[data-a="empty"]');await click('[data-a="addEx"]');await click('[data-a="doAdd"]');
  const activeBefore=await evaluate('localStorage.getItem("lifthub.v1")');const active=(await snapshot()).active;
  await evaluate('Storage.prototype.setItem=function(){throw new Error("Synthetic disk full")};');await click('[data-a="discard"]');
  assert.equal(await evaluate('localStorage.getItem("lifthub.v1")'),activeBefore);assert.deepEqual(await evaluate('window.__LH.state().active'),active);
  await evaluate('Storage.prototype.setItem=window.__write;');await click('[data-retry-operation="discard"]');assert.equal((await snapshot()).active,null);
  console.log('PASS: failed discard retains the complete session; explicit retry discards only that session');
  const held=await snapshot();held.settings.safety={version:1,hold:true,estimates:true};held.settings.lifter={sex:'MALE',exp:'NOVICE',bw:180,heightIn:70};
  await evaluate('localStorage.setItem("lifthub.v1",'+JSON.stringify(JSON.stringify(held))+')');await reload();
  await click('[data-a="empty"]');await click('[data-a="addEx"]');
  const ex=require('../seed.js').exercises.find(e=>e.name==='Dumbbell Shoulder Press');assert.ok(ex);await click('[data-a="doAdd"][data-v="'+ex.id+'"]');
  assert.equal(await evaluate('!!document.querySelector("[data-a=fill]")'),false);assert.equal(await evaluate('!!document.querySelector("[data-a=warm]")'),false);
  let item=(await snapshot()).active.items[0];assert.equal(item.sets[0].w,null);assert.equal(item.sets[0].r,null);
  await fill('[data-set="w"][data-j="0"]','25');await fill('[data-set="r"][data-j="0"]','6');await click('[data-a="addSet"]');
  item=(await snapshot()).active.items[0];assert.equal(item.sets[1].w,null);assert.equal(item.sets[1].r,null);
  await click('[data-a="check"][data-j="0"]');item=(await snapshot()).active.items[0];assert.equal(item.sets[1].w,null);assert.equal(item.sets[0].rpe,null);
  assert.equal(await evaluate('LH_SAFETY.held(window.__LH.state())'),true);
  console.log('PASS: a hold overrides opted-in estimates, warm-up suggestions and automatic set copying');
  assert.equal(failures.length,0,JSON.stringify(failures));
`;
const filename=path.join(__dirname,'.review-regression-runtime.cjs'),runner=new Module(filename,module);
runner.filename=filename;runner.paths=Module._nodeModulePaths(__dirname);
runner._compile(source.slice(0,source.indexOf(begin))+checks+source.slice(source.indexOf(end)),filename);
''')
print('Applied focused web review fixes. Run all model/browser/upgrade tests before publication.')
