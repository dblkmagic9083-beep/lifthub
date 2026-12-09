from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def change(path,old,new,count=1):
 p=ROOT/path;s=p.read_text();assert s.count(old)==count,(path,old[:90],s.count(old));p.write_text(s.replace(old,new))
if 'LH_HYBRID_UI.connect' not in (ROOT/'app.js').read_text():
 change('app.js',"  if (!S.settings.cycleStart) {",'''  window.LH_HYBRID_UI.connect({
    read: function () { return S; }, commit: persistState, records: records, exercises: EX, avail: avail, lifter: lifter,
    render: render,
    back: function () { screen = null; tab = 'today'; render(); },
    activities: function () { screen = 'activities'; tab = 'today'; render(); },
    startLifting: function (plan) {
      if (S.active) throw new Error('Finish or discard the existing lifting session first');
      if (!plan.items.length || plan.splitDay !== -1) throw new Error('Invalid hybrid plan');
      var now = Date.now();
      var next = Object.assign({}, S, { active: { id: now, start: now, note: plan.dayName,
        items: plan.items.map(function (it) { return { exId: it.exId, rest: it.rest, note: it.note, sets: newSets(it) }; }) } });
      persistState(next);
      screen = null; tab = 'today'; render();
    }
  });
  if (!S.settings.cycleStart) {''')
 change('app.js','  function viewToday() {','  function viewToday() {\n    if (screen === \'hybrid\') return window.LH_HYBRID_UI.view();')
 change('app.js',"    var h = '<div class=\"card\"><button class=\"wide\" data-a=\"activities\">'", "    var h = '<div class=\"card\"><button class=\"wide\" data-a=\"hybrid\">Hybrid physique planner</button></div>' + '<div class=\"card\"><button class=\"wide\" data-a=\"activities\">'")
 change('app.js',"      case 'goal':", "      case 'hybrid': screen = 'hybrid'; tab = 'today'; render(); window.scrollTo(0, 0); break;\n      case 'goal':")
 change('app.js','Lift Hub web 2.9','Lift Hub web 2.10')
 change('index.html','<script src="activity-session.js"></script>','<script src="hybrid.js"></script>\n<script src="hybrid-templates.js"></script>\n<script src="hybrid-training.js"></script>\n<script src="activity-session.js"></script>')
 change('index.html','<script src="app.js"></script>','<script src="hybrid-ui.js"></script>\n<script src="app.js"></script>')
 change('sw.js',"'lifthub-2.9.0'","'lifthub-2.10.0'")
 change('sw.js',"'app.js',","'hybrid.js', 'hybrid-templates.js', 'hybrid-training.js', 'hybrid-ui.js', 'app.js',")
 change('activity-session.js',"common ? require('./activity-editor.js') : root.LH_ACTIVITY_EDITOR);","common ? require('./activity-editor.js') : root.LH_ACTIVITY_EDITOR,\n    common ? require('./hybrid.js') : root.LH_HYBRID);")
 change('activity-session.js','function (Store, Editor) {','function (Store, Editor, Hybrid) {')
 change('activity-session.js','    const draft = next.activityDraft', '    if (next.settings.hybridProfile != null) Hybrid.validate(next.settings.hybridProfile);\n    const draft = next.activityDraft')
 change('activity-session.js',"app: 'lifthub-web', version: 2", "app: 'lifthub-web', version: 3")
 change('activity-session.js','![1, 2].includes(o.version)','![1, 2, 3].includes(o.version)')
source=(ROOT/'test/activity-browser.cjs').read_text()
prefix=source.split('  const original = await snapshot();',1)[0]
suffix=source.split('\nmain().catch',1)[1]
checks=(ROOT/'test/hybrid-browser-checks.txt').read_text()
(ROOT/'test/hybrid-browser.cjs').write_text(prefix+checks+'\n}\nmain().catch'+suffix)
print('Integrated opt-in hybrid UI, durable settings, backup validation and cached runtime modules')
