from pathlib import Path
p=Path('tools/apply_safety_patch.py');s=p.read_text()
s=s.replace("'    Safety.validate(state);\\n    const next = Store.migrateState(state);',2)","'    Safety.validate(state);\\n    const next = Store.migrateState(state);',1)")
s=s.replace("end=app.find('\\n  function ',start+4)","end=app.index('\\n  // ---------- events ----------',start) if name=='importBackup' else app.find('\\n  function ',start+4)")
s=s.replace("if(p.readiness==='PAIN')next=root.LH_SAFETY.update(next,{hold:true})", "if(p.readiness==='PAIN'||root.LH_SAFETY.held(s))next=root.LH_SAFETY.update(next,{hold:true})")
s=s.replace("const api=factory();if(typeof module", "const api=factory(typeof module==='object'&&module.exports?require('./seed.js'):root.LH_SEED);if(typeof module")
s=s.replace(")(globalThis,function(){\n'use strict';", ")(globalThis,function(seed){\n'use strict';\nconst knownExercises=new Set(seed.exercises.map(e=>e.id));")
s=s.replace("id(i.exId,'exercise ID');", "id(i.exId,'exercise ID');check(knownExercises.has(i.exId),'unknown exercise ID');")
anchor="p.write_text(app)\n# Shared hold"
if anchor in s:
    addition='''replace("        var miss = useProgram(pt);", "        var miss = useProgram(pt); if (miss == null) return;")
replace("toast('Backup saved')", "toast('Backup shared. Verify the saved file.')")
replace("toast('Backup downloaded')", "toast('Backup download requested. Verify the file.')")
p.write_text(app)
# Shared hold'''
    s=s.replace(anchor,addition)
p.write_text(s)
# Earlier tests used intentionally abbreviated sentinel objects, not actual app-schema records.
# Replace the fixture with realistic legacy data while retaining every preservation assertion.
p=Path('test/activity-editor.test.js');t=p.read_text()
old="const state = () => ({ v: 1, settings: { name: 'Tester' }, workouts: [{ id: 'legacy', items: [] }], routines: [{ name: 'Existing', targets: [3, 8] }] });"
if old in t:t=t.replace(old,"const state = () => require('./legacy-fixture.cjs')(require('../seed.js').exercises);")
p.write_text(t)
for p in Path('test').glob('*.cjs'):
    t=p.read_text().replace('Lift Hub web 2.10','Lift Hub web 2.11 candidate');p.write_text(t)
# Preserve full failing-test context in the next diagnostic, not only a successful tail.
p=Path('.github/workflows/safety-candidate.yml');t=p.read_text();t=t.replace('tail -n 180 safety-evidence/tests.txt','cat safety-evidence/tests.txt');p.write_text(t)
