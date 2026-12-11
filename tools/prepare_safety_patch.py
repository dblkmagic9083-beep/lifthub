from pathlib import Path
p=Path('tools/apply_safety_patch.py');s=p.read_text()
s=s.replace("'    Safety.validate(state);\\n    const next = Store.migrateState(state);',2)","'    Safety.validate(state);\\n    const next = Store.migrateState(state);',1)")
s=s.replace("end=app.find('\\n  function ',start+4)","end=app.index('\\n  // ---------- events ----------',start) if name=='importBackup' else app.find('\\n  function ',start+4)")
s=s.replace("if(p.readiness==='PAIN')next=root.LH_SAFETY.update(next,{hold:true})", "if(p.readiness==='PAIN'||root.LH_SAFETY.held(s))next=root.LH_SAFETY.update(next,{hold:true})")
s=s.replace("const api=factory();if(typeof module", "const api=factory(typeof module==='object'&&module.exports?require('./seed.js'):root.LH_SEED);if(typeof module")
s=s.replace(")(globalThis,function(){\n'use strict';", ")(globalThis,function(seed){\n'use strict';\nconst knownExercises=new Set(seed.exercises.map(e=>e.id));")
s=s.replace("id(i.exId,'exercise ID');", "id(i.exId,'exercise ID');check(knownExercises.has(i.exId),'unknown exercise ID');")
s=s.replace("arr(i.sets,'sets');i.sets.forEach(set);", "arr(i.sets,'sets');if(planned)check(i.sets.length>0,'plan item has no sets');i.sets.forEach(set);")
s=s.replace("if(st.gear!=null)","if(own(st,'gear'))").replace("if(st.lifter!=null)","if(own(st,'lifter'))")
anchor="p.write_text(app)\n# Shared hold"
if anchor in s:
    addition='''replace("        var miss = useProgram(pt);", "        var miss = useProgram(pt); if (miss == null) return;")
replace("toast('Backup saved')", "toast('Backup shared. Verify the saved file.')")
replace("toast('Backup downloaded')", "toast('Backup download requested. Verify the file.')")
p.write_text(app)
# Shared hold'''
    s=s.replace(anchor,addition)
p.write_text(s)
# Keep legacy-preservation assertions but use actual exported record shapes.
p=Path('test/activity-editor.test.js');t=p.read_text()
old="const state = () => ({ v: 1, settings: { name: 'Tester' }, workouts: [{ id: 'legacy', items: [] }], routines: [{ name: 'Existing', targets: [3, 8] }] });"
t=t.replace(old,"const state = () => require('./legacy-fixture.cjs')(require('../seed.js').exercises);")
p.write_text(t)
p=Path('test/hybrid.test.js');t=p.read_text().replace("routines:[{name:'Do not change',items:[]}]","routines:[{id:10001,name:'Do not change',items:[]}]");p.write_text(t)
for p in Path('test').glob('*.cjs'):
    t=p.read_text().replace('Lift Hub web 2.10','Lift Hub web 2.11 candidate');p.write_text(t)
# Normal readiness must no longer clear a previous pain report.
p=Path('test/hybrid-browser.cjs');t=p.read_text()
a="  const storedBeforeFailure=await evaluate('localStorage.getItem(\"lifthub.v1\")');"
b='''  assert.equal(await evaluate('!!document.querySelector("[data-hybrid=start]")'),false,'Normal readiness must not dismiss the hold');
  await click('[data-a="safetyClear"]');
  assert.equal(await evaluate('LH_SAFETY.held(window.__LH.state())'),false);
  console.log('PASS: normal check-in retains pain hold until explicit review and clearance');
'''+a
if 'Normal readiness must not dismiss' not in t:
    assert t.count(a)==1;t=t.replace(a,b)
p.write_text(t)
# Restore refusal is now a persistent alert instead of only a disappearing toast.
p=Path('test/legacy-upgrade-browser.cjs');t=p.read_text().replace('document.querySelectorAll(".toast")','document.querySelectorAll(".toast, #saveFailure")');p.write_text(t)
