/* Manual activity logger. No GPS, automatic times, inferred loads or official race-score claims. */
(function (root) {
  'use strict';
  const E = root.LH_ACTIVITY_EDITOR, A = root.LH_ACTIVITIES, Session = root.LH_ACTIVITY_SESSION;
  let bridge, pending = null, detail = null, error = '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = x => JSON.parse(JSON.stringify(x));
  const fmt = n => n == null ? 'Not recorded' : Number(n).toLocaleString(undefined, { maximumFractionDigits: 4 });
  const shortUnit = { METERS: 'm', YARDS: 'yd', MILES: 'mi' };
  function id() { return root.crypto.randomUUID(); }
  function form() { return pending || bridge.read().activityDraft; }
  function commitForm(f, redraw) {
    pending = f;
    try { bridge.commit(Object.assign({}, bridge.read(), { activityDraft: E.validate(f) })); pending = null; error = ''; }
    catch (e) { error = e.message; }
    if (redraw) bridge.render(); else status();
  }
  function status() {
    const s = document.getElementById('activity-status'), err = document.getElementById('activity-error');
    if (s) s.textContent = pending ? 'NOT SAVED. Keep this page open and retry or export your draft.' : 'Draft saved on this device.';
    if (err) { err.textContent = error; err.hidden = !error; }
  }
  function field(label, name, value, index, max, numeric) {
    const key = 'af-' + (index == null ? 'session' : index) + '-' + name;
    return '<label class="f" for="' + key + '">' + esc(label) + '</label><input id="' + key + '" data-activity-field="' + name + '"' +
      (index == null ? '' : ' data-index="' + index + '"') + ' maxlength="' + max + '" value="' + esc(value) + '"' +
      (numeric ? ' inputmode="decimal"' : '') + ' autocomplete="off">';
  }
  function pick(label, name, current, entries, index) {
    return '<label class="f" for="as-' + index + '-' + name + '">' + label + '</label><select id="as-' + index + '-' + name +
      '" data-activity-select="' + name + '" data-index="' + index + '">' + entries.map(([v, l]) =>
      '<option value="' + v + '"' + (v === current ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
  }
  function buttons(action) { return Object.entries(E.labels).map(([kind, label]) => '<button data-activity="' + action + '" data-kind="' + kind + '">' + esc(label) + '</button>').join(''); }
  function primaryLabel(s) {
    return A.kinds[s.kind] === 'DISTANCE' ? 'Actual distance (' + shortUnit[s.unit] + ')' :
      A.kinds[s.kind] === 'TIME' ? 'Actual duration (seconds)' : A.kinds[s.kind] === 'CALORIES' ? 'Actual machine calories' : 'Actual repetitions';
  }
  function metricUnit(s) { return { DISTANCE: 'm', TIME: 's', CALORIES: 'machine cal', REPS: 'reps' }[A.kinds[s.kind]]; }
  function target(s) { return s.target == null ? 'No preset target. Enter what you actually completed.' : 'Target: ' + fmt(s.target) + ' ' + metricUnit(s); }
  function summary(s) {
    const metric = A.kinds[s.kind], actual = s.actual;
    let text = fmt(actual[A.fields[metric]]) + ' ' + metricUnit(s);
    if (metric !== 'TIME' && actual.durationSeconds != null) text += ' in ' + fmt(actual.durationSeconds) + ' s';
    if (actual.loadLb != null) text += ' | ' + fmt(actual.loadLb) + ' lb ' + (s.loadBasis === 'PER_HAND' ? 'per hand' : 'total');
    if (metric === 'DISTANCE' && actual.durationSeconds != null) {
      const over = ['ROW', 'SKI'].includes(s.kind) ? 500 : 1609.344;
      text += ' | ' + fmt(A.paceSeconds(actual, over)) + ' s/' + (over === 500 ? '500 m' : 'mile');
    }
    return text;
  }
  function resultView(r) {
    let h = '<div class="card"><button data-activity="historyBack">Back to activities</button><h2>' + esc(r.title) + '</h2>' +
      '<p>' + esc(r.complete ? 'Complete' : 'Partial / targets not all met') + ': ' + r.steps.length + '/' + r.expectedSteps + ' segments</p>' +
      '<p>' + esc(r.classification) + '</p><div class="dim">Manual practice record. Not an official race result.</div>' +
      '<p>Total seconds: ' + fmt(r.elapsedSeconds) + ' | Effort: ' + fmt(r.sessionEffort) + '/10</p><p>' + esc(r.notes) + '</p></div>';
    r.steps.forEach(s => { h += '<div class="card"><h3>' + esc(s.name) + '</h3><p>' + esc(summary(s)) + '</p><div class="dim">' +
      esc(target(s)) + '</div><p>' + esc([s.equipment, s.terrain, s.modification].filter(Boolean).join(' | ')) + '</p></div>'; });
    return h;
  }
  function view(state) {
    const f = pending || state.activityDraft;
    if (detail) { const r = state.activityLog.sessions.find(s => s.id === detail); if (r) return resultView(r); detail = null; }
    let h = '<div class="card"><div class="row sp"><h2>Activities</h2><button data-activity="back">Back</button></div>' +
      '<div class="dim">Run, ruck, carry and DEKA practice. Manual measurements, separate from lifting records.</div></div>' +
      '<div id="activity-error" role="alert" class="card"' + (error ? '' : ' hidden') + '>' + esc(error) + '</div>';
    if (!f) {
      h += '<div class="card"><h3>Start an activity</h3><div class="row wrap">' + buttons('new') + '</div>' +
        '<button class="pri wide" style="margin-top:12px" data-activity="new" data-kind="DEKA">DEKA FIT practice: 20 segments</button>' +
        '<p class="dim">Adult reference workload only. Verify your division, loads, equipment and movement standards. No automatic load selection.</p>' +
        '<a target="_blank" rel="noopener noreferrer" href="' + A.RULES_URL + '">Official DEKA rulebook</a></div>';
    } else {
      h += '<div class="card"><p id="activity-status" role="status">' + (pending ? 'NOT SAVED. Retry or export your draft.' : 'Draft saved on this device.') + '</p>' +
        '<div class="row wrap"><button data-activity="retry">Save draft</button><button data-activity="exportDraft">Export draft recovery</button><button data-activity="discard">Discard draft</button></div>' +
        field('Session title', 'title', f.title, null, 200) + field('Total elapsed seconds (optional, include rest)', 'elapsed', f.elapsed, null, 100, true) +
        field('Overall effort, 1-10 (optional)', 'effort', f.effort, null, 100, true) + field('Session notes', 'notes', f.notes, null, 4000) + '</div>';
      if (f.templateId) h += '<div class="card dim">Reference targets are not completed work. Enter actual results and check each segment. Record equipment substitutions below. Loads are unverified; this is never an official score.</div>';
      f.steps.forEach((s, i) => {
        h += '<section class="card"><h3>' + (i + 1) + '. ' + esc(s.name) + '</h3><div class="dim">' + esc(target(s)) + '</div>';
        if (!f.templateId) h += field('Segment name', 'name', s.name, i, 200);
        if (A.kinds[s.kind] === 'DISTANCE') h += pick('Distance unit', 'unit', s.unit, [['METERS', 'Meters'], ['YARDS', 'Yards'], ['MILES', 'Miles']], i);
        h += field(primaryLabel(s), 'primary', s.primary, i, 100, true);
        if (A.kinds[s.kind] !== 'TIME') h += field('Segment seconds (optional)', 'seconds', s.seconds, i, 100, true);
        h += field(s.kind === 'RUCK' ? 'Pack weight (lb, optional)' : 'External load (lb, optional)', 'load', s.load, i, 100, true);
        if (s.kind === 'CARRY') h += pick('Load is', 'loadBasis', s.loadBasis, [['PER_HAND', 'Pounds per hand'], ['TOTAL', 'Total pounds']], i);
        h += '<details style="margin-top:10px"><summary>Equipment, terrain and substitutions</summary>' +
          field('Equipment / machine / resistance setting', 'equipment', s.equipment, i, 500) + field('Terrain / route', 'terrain', s.terrain, i, 500) +
          field('Modification or substitution', 'modification', s.modification, i, 1000) + '</details>' +
          '<button class="wide' + (s.checked ? ' pri' : '') + '" style="margin-top:12px" data-activity="check" data-index="' + i +
          '" aria-pressed="' + s.checked + '">' + (s.checked ? 'Completed (tap to uncheck)' : 'Mark completed') + '</button>';
        if (!f.templateId && f.steps.length > 1) h += '<button data-activity="remove" data-index="' + i + '">Remove segment</button>';
        h += '</section>';
      });
      if (!f.templateId) h += '<div class="card"><h3>Add a segment</h3><div class="row wrap">' + buttons('add') + '</div></div>';
      h += '<button class="pri wide big" data-activity="finish">Review and save checked work</button><p class="dim">Unchecked entries remain draft inputs and will not be saved as results.</p>';
    }
    h += '<div class="card"><h3>Activity history</h3>';
    const history = state.activityLog.sessions.slice().sort((a, b) => b.startedAt - a.startedAt);
    h += history.length ? history.map(r => '<button class="wide" data-activity="detail" data-id="' + esc(r.id) + '">' + esc(r.title) +
      '<div class="dim">' + esc(new Date(r.startedAt).toLocaleDateString()) + ' | ' + (r.complete ? 'Complete' : 'Partial') +
      ' | ' + r.steps.length + '/' + r.expectedSteps + ' | ' + esc(r.classification) + '</div></button>').join('') : '<p class="dim">No activities saved yet.</p>';
    return h + '</div>';
  }
  function fail(e) { error = e.message || String(e); bridge.render(); }
  function download(text, name) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function connect(b) {
    bridge = b;
    document.addEventListener('input', event => {
      const el = event.target.closest('[data-activity-field]'); if (!el || !form()) return;
      const f = clone(form()), key = el.dataset.activityField;
      if (el.dataset.index === undefined) f[key] = el.value;
      else {
        const i = Number(el.dataset.index); f.steps[i][key] = el.value; f.steps[i].checked = false;
        const button = document.querySelector('[data-activity="check"][data-index="' + i + '"]');
        if (button) { button.textContent = 'Mark completed'; button.classList.remove('pri'); button.setAttribute('aria-pressed', 'false'); }
      }
      commitForm(f, false);
    });
    document.addEventListener('change', event => {
      const el = event.target.closest('[data-activity-select]'); if (!el || !form()) return;
      try {
        const i = Number(el.dataset.index), key = el.dataset.activitySelect;
        const f = key === 'unit' ? E.changeUnit(form(), i, el.value) : clone(form());
        if (key !== 'unit') { f.steps[i][key] = el.value; f.steps[i].checked = false; }
        commitForm(f, true);
      } catch (e) { fail(e); }
    });
    document.addEventListener('click', event => {
      const b = event.target.closest('[data-activity]'); if (!b) return;
      try {
        const action = b.dataset.activity, index = Number(b.dataset.index);
        if (action === 'back') { bridge.back(); return; }
        if (action === 'new') { if (form()) throw new Error('Resume or discard the existing draft first.'); commitForm(E.create(b.dataset.kind, id(), Date.now()), true); }
        if (action === 'retry') commitForm(form(), true);
        if (action === 'check') commitForm(E.check(form(), index), true);
        if (action === 'add') commitForm(E.add(form(), b.dataset.kind, id()), true);
        if (action === 'remove' && confirm('Remove this segment and its draft inputs?')) {
          const f = clone(form()); if (f.templateId) throw new Error('DEKA order is fixed'); f.steps.splice(index, 1); commitForm(f, true);
        }
        if (action === 'discard' && confirm('Discard this unfinished activity? Saved history stays unchanged.')) {
          bridge.commit(Object.assign({}, bridge.read(), { activityDraft: null })); pending = null; error = ''; bridge.render();
        }
        if (action === 'finish') {
          const f = form(), r = E.finish(f);
          if (!confirm('Save ' + r.steps.length + '/' + r.expectedSteps + ' checked segments as ' + (r.complete ? 'complete' : 'partial') +
            '? Unchecked inputs are not results. Classification: ' + r.classification)) return;
          bridge.commit(Session.finish(bridge.read(), f)); pending = null; error = ''; detail = r.id; bridge.render();
        }
        if (action === 'detail') { detail = b.dataset.id; bridge.render(); }
        if (action === 'historyBack') { detail = null; bridge.render(); }
        if (action === 'exportDraft') download(Session.backup(Object.assign({}, bridge.read(), { activityDraft: form() })), 'LiftHub-draft-recovery.json');
      } catch (e) { fail(e); }
    });
    root.addEventListener('beforeunload', event => { if (pending) { event.preventDefault(); event.returnValue = ''; } });
  }
  root.LH_ACTIVITY_UI = Object.freeze({ view, connect, hasPending: () => pending !== null,
    snapshot: state => pending ? Object.assign({}, state, { activityDraft: pending }) : state,
    reset: () => { pending = null; detail = null; error = ''; } });
})(window);
