"""Final bounded safety review; idempotent and followed by the full regression/browser suite."""
from pathlib import Path
R=Path(__file__).resolve().parents[1]
p=R/'app.js';s=p.read_text()
if 'function saveFailure(error, retry, committed)' not in s:
    s=s.replace('function saveFailure(error, retry) {','function saveFailure(error, retry, committed) {')
    old="text.textContent = 'NOT SAVED: ' + saveError + ' Keep this window open. Your entries have not been discarded.';"
    new="text.textContent = (committed ? 'DATA RESTORED; SCREEN ERROR: ' : 'NOT SAVED: ') + saveError + (committed ? ' Do not import again; reload without clearing storage.' : ' Keep this window open. Your entries have not been discarded.');"
    assert s.count(old)==1;s=s.replace(old,new)
    old="+ e.message), null);\n      }\n    };\n    r.readAsText(file);"
    new="+ e.message), null, committed);\n      }\n    };\n    r.readAsText(file);"
    assert s.count(old)==1;s=s.replace(old,new)
    s=s.replace('Safety.policy(S).estimates && LH.lifterComplete', '!Safety.held(S) && Safety.policy(S).estimates && LH.lifterComplete')
    old='    var p = LH.planned(BY[exId], recs, S.settings.goal, avail(), Date.now(), lifter());'
    new="    var p = Safety.held(S) ? { sets: [{w:null,r:null}], rest:60, note:'Manual record only. Safety hold remains active.' } : LH.planned(BY[exId], recs, S.settings.goal, avail(), Date.now(), lifter());"
    assert s.count(old)==1;s=s.replace(old,new)
    s=s.replace('  // ---------- events ----------\n\n  // ---------- events ----------','  // ---------- events ----------')
    s=s.replace('S=Safety.update(S,{hold:true});S.plan=null;if(save())render();else render();break;','S=Safety.update(S,{hold:true});S.plan=null;save();render();break;')
    s=s.replace('if (!save()) return; return;','save(); return;')
    p.write_text(s)
# Add edge-case backup coverage without relaxing existing assertions.
p=R/'test/safety.test.js';s=p.read_text()
if 'rejects references absent from the exercise library' not in s:
    s+='''\ntest('rejects references absent from the exercise library',()=>{const s=fixture();s.workouts[0].items[0].exId=987654321;assert.throws(()=>Session.restore(Session.backup(s)));});
test('rejects null required settings objects before replacing data',()=>{for(const key of ['gear','lifter']){const s=fixture();s.settings[key]=null;assert.throws(()=>Session.backup(s));}});
test('rejects unrenderable empty planned-set lists',()=>{const s=fixture();s.plan={items:[{exId:Seed.exercises[0].id,sets:[]}]};assert.throws(()=>Session.backup(s));});
'''
    p.write_text(s)
p=R/'test/safety-browser.cjs';s=p.read_text()
if 'saved restore is never mislabeled' not in s:
    anchor="  await click('[data-tab=\"settings\"]');assert.equal"
    extra=r'''  await click('[data-tab="settings"]');
  const restoreText=await evaluate('LH_ACTIVITY_SESSION.backup(window.__LH.state())');
  const restoreBefore=await snapshot();
  await evaluate('window.__originalAvatar=LH_AVATAR.svg;LH_AVATAR.svg=function(){throw new Error("Synthetic render failure")};');
  await evaluate('(()=>{const dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(restoreText)+'],"backup.json",{type:"application/json"}));const e=document.querySelector("#importFile");e.files=dt.files;e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await until(()=>evaluate('document.querySelector("#saveFailure")?.textContent.includes("DATA RESTORED")'),'honest post-restore failure');
  assert.deepEqual((await snapshot()).workouts,restoreBefore.workouts);
  assert.equal(await evaluate('document.querySelector("#saveFailure").textContent.startsWith("NOT SAVED")'),false);
  assert.equal(await evaluate('!!document.querySelector("#retryLastSave")'),false);
  await evaluate('LH_AVATAR.svg=window.__originalAvatar;window.__LH.render();');
  console.log('PASS: a saved restore is never mislabeled as not saved when screen refresh fails');
'''
    assert s.count(anchor)==1;s=s.replace(anchor,extra+anchor)
    anchor="  console.log('PASS: a hold still permits manual recording, without clearing the hold');"
    extra='''  await click('[data-a="addEx"]');await click('[data-a="doAdd"]');
  const manual=(await snapshot()).active.items[0];
  assert.equal(manual.sets[0].w,null);assert.equal(manual.sets[0].r,null);
  assert.equal(await evaluate('LH_SAFETY.held(window.__LH.state())'),true);
'''
    assert s.count(anchor)==1;s=s.replace(anchor,extra+anchor);p.write_text(s)
p=R/'docs/SAFETY_IMPLEMENTATION.md';s=p.read_text()
if 'Final review' not in s:
    p.write_text(s+'\n## Final review\nA successful restore followed by a rendering error is labeled as restored, never NOT SAVED; no duplicate-import retry is offered. Manual activity entry during a hold does not generate new load/repetition prescriptions. Additional tests cover missing exercise references, null required settings and unrenderable empty planned sets. Fresh checks are required for these changes.\n')
print('Final web safety edge cases applied; complete tests still required.')
