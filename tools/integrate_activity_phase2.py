"""One-time exact-anchor wiring; fails rather than replacing unknown upstream code."""
from pathlib import Path

def replace(path, old, new):
    p = Path(path); text = p.read_text()
    if new in text:
        return
    assert text.count(old) == 1, f'Expected one integration anchor in {path}: {old[:80]}'
    p.write_text(text.replace(old, new, 1))

p = 'app.js'
replace(p, '(function () {', '(async function () {')
replace(p, '''  var S;
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)) || defaults(); } catch (e) { S = defaults(); }
    var d = defaults();
    Object.keys(d).forEach(function (k) { if (S[k] === undefined) S[k] = d[k]; });
    Object.keys(d.settings).forEach(function (k) { if (S.settings[k] === undefined) S.settings[k] = d.settings[k]; });
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Could not save: storage full or blocked'); }
  }
  load();''', '''  var S, expectedRaw = null, writesBlocked = false;
  function bootError(message) {
    var view = document.getElementById('view');
    view.innerHTML = '<div class="card"><h2>Data protected</h2><p id="bootReason"></p><button id="rawBackup">Export stored data</button><button id="bootRetry">Reload</button></div>';
    document.getElementById('bootReason').textContent = message;
    document.getElementById('bootRetry').onclick = function () { location.reload(); };
    document.getElementById('rawBackup').onclick = function () {
      try {
        var raw = localStorage.getItem(KEY);
        if (raw === null) { alert('No stored data was found.'); return; }
        var url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
        var link = document.createElement('a'); link.href = url; link.download = 'LiftHub-raw-recovery.json';
        document.body.appendChild(link); link.click(); link.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
      } catch (e) { alert('Storage is unavailable: ' + e.message); }
    };
  }
  function load() {
    expectedRaw = localStorage.getItem(KEY);
    S = window.LH_ACTIVITY_SESSION.normalize(expectedRaw === null ? defaults() : JSON.parse(expectedRaw));
    var d = defaults();
    Object.keys(d).forEach(function (k) { if (S[k] === undefined) S[k] = d[k]; });
    Object.keys(d.settings).forEach(function (k) { if (S.settings[k] === undefined) S.settings[k] = d.settings[k]; });
  }
  function persistState(next) {
    if (writesBlocked) throw new Error('Another tab changed the stored data. Close other tabs and reload before saving.');
    var normalized = window.LH_ACTIVITY_SESSION.normalize(next);
    expectedRaw = window.LH_ACTIVITY_SESSION.persist(localStorage, KEY, expectedRaw, normalized);
    S = normalized;
  }
  function save() {
    try { persistState(S); return true; }
    catch (e) { toast('Not saved: ' + e.message); return false; }
  }
  try {
    if (!await window.LH_ACTIVITY_SESSION.acquireWriter(navigator, window)) {
      bootError('Close another Lift Hub tab or installed window, then reload. This browser must support Web Locks over HTTPS to safely edit data.');
      return;
    }
    load();
  } catch (e) { bootError('Could not open saved data. Nothing was reset. ' + e.message); return; }
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && e.newValue !== expectedRaw) { writesBlocked = true; toast('Another tab changed your data. Export a recovery backup, close other tabs and reload.'); }
  });
  window.LH_ACTIVITY_UI.connect({ read: function () { return S; }, commit: persistState, render: function () { render(); },
    back: function () { screen = null; tab = 'today'; render(); } });''')
replace(p, '    var h = weeklyCard() + blockCard() + profileCard();', '''    var h = '<div class="card"><button class="wide" data-a="activities">' + (S.activityDraft ? 'Resume activity / DEKA / Ruck' : 'Activities / DEKA / Ruck') + '</button></div>' + weeklyCard() + blockCard() + profileCard();''')
replace(p, "    var v = tab === 'today' ? viewToday()", "    var v = screen === 'activities' ? window.LH_ACTIVITY_UI.view(S) : tab === 'today' ? viewToday()")
replace(p, "    if (b.dataset.tab) { tab = b.dataset.tab; openWorkout = null;", "    if (b.dataset.tab) { tab = b.dataset.tab; screen = null; openWorkout = null;")
replace(p, "      case 'goal': S.settings.goal = v;", "      case 'activities': screen = 'activities'; tab = 'today'; render(); window.scrollTo(0, 0); break;\n      case 'goal': S.settings.goal = v;")
replace(p, "    var data = JSON.stringify({ app: 'lifthub-web', version: 1, exported: new Date().toISOString(), data: S }, null, 1);", "    var data = window.LH_ACTIVITY_SESSION.backup(window.LH_ACTIVITY_UI.snapshot(S));")
replace(p, '''        var o = JSON.parse(r.result), d = o && o.app === 'lifthub-web' ? o.data : null;
        if (!d || !Array.isArray(d.workouts) || !d.settings) throw new Error('bad');
        if (!confirm('Replace everything on this phone with this backup (' + d.workouts.length + ' workouts)?')) return;
        S = d; save(); load(); restEnd = 0; toast('Restored ' + S.workouts.length + ' workouts'); render();
      } catch (e) { toast('That file is not a Lift Hub web backup'); }''', '''        var d = window.LH_ACTIVITY_SESSION.restore(r.result);
        if (!confirm('Replace lifting history, activity history and unfinished drafts with this backup (' + d.workouts.length + ' workouts)?')) return;
        persistState(d); load(); window.LH_ACTIVITY_UI.reset(); restEnd = 0;
        toast('Restored ' + S.workouts.length + ' workouts and ' + S.activityLog.sessions.length + ' activities'); render();
      } catch (e) { toast('Restore failed; nothing replaced: ' + e.message); }''')
replace(p, 'Lift Hub web 2.8', 'Lift Hub web 2.9')
replace(p, 'hadSw && !reloaded && !S.active', 'hadSw && !reloaded && !S.active && !window.LH_ACTIVITY_UI.hasPending()')
replace('index.html', '<script src="app.js"></script>', '''<script src="activities.js"></script>
<script src="activity-storage.js"></script>
<script src="activity-editor.js"></script>
<script src="activity-session.js"></script>
<script src="activity-ui.js"></script>
<script src="app.js"></script>''')
replace('sw.js', 'lifthub-2.8.0', 'lifthub-2.9.0')
replace('sw.js', "'avatar.js', 'app.js'", "'avatar.js', 'activities.js', 'activity-storage.js', 'activity-editor.js', 'activity-session.js', 'activity-ui.js', 'app.js'")
p = Path('style.css'); text = p.read_text()
if '[data-activity-select]' not in text:
    p.write_text(text + '\n/* Activity editor */\n[data-activity-select]{width:100%;min-height:44px;padding:10px;border-radius:10px;background:var(--card,#1b1b1f);color:inherit;font:inherit;border:1px solid currentColor}\n#activity-error{color:var(--bad)}\n')
p = Path('.github/workflows/activities.yml'); text = p.read_text()
if 'activity-editor.test.js' not in text:
    text = text.replace('      - run: node --test test/activities.test.js', '      - run: node --test test/activities.test.js test/activity-editor.test.js\n      - run: node --check activity-ui.js && node --check activity-editor.js && node --check activity-session.js && node --check app.js')
p.write_text(text)
print('Integrated activity navigation, drafts/full backups, writer lock and offline runtime files.')
