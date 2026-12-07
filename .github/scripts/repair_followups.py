from pathlib import Path
p=Path('app.js');s=p.read_text()
s=s.replace("  window.addEventListener('pagehide', save);\n",'').replace("  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });\n",'')
old="S.plan.items.splice(i, 1); save(); render(); break;"
new="S.plan.items.splice(i, 1); if (S.plan._baseItems) S.plan._baseItems = S.plan._baseItems.filter(function (x) { return x.exId !== d; }); LHIntegrity.finish(S.plan, BY); save(); render(); break;"
if old in s:s=s.replace(old,new)
p.write_text(s)
# Actual saved session identities and state are already written on every meaningful timer action.
# Unload handlers must not overwrite a newer restore or another tab's storage.
print('Follow-up repairs applied')
