from pathlib import Path
p=Path('tools/apply_safety_patch.py');s=p.read_text()
s=s.replace("'    Safety.validate(state);\\n    const next = Store.migrateState(state);',2)","'    Safety.validate(state);\\n    const next = Store.migrateState(state);',1)")
s=s.replace("end=app.find('\\n  function ',start+4)","end=app.index('\\n  // ---------- events ----------',start) if name=='importBackup' else app.find('\\n  function ',start+4)")
s=s.replace("if(p.readiness==='PAIN')next=root.LH_SAFETY.update(next,{hold:true})", "if(p.readiness==='PAIN'||root.LH_SAFETY.held(s))next=root.LH_SAFETY.update(next,{hold:true})")
p.write_text(s)
