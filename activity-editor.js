/* Raw editor state is durable. Invalid in-progress text never becomes a recorded result. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./activities.js') : root.LH_ACTIVITIES);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LH_ACTIVITY_EDITOR = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A) {
  'use strict';
  const labels = Object.freeze({ RUN: 'Run / walk', RUCK: 'Ruck', ROW: 'Row', SKI: 'Ski erg', CARRY: 'Carry',
    SLED: 'Sled push / pull', BIKE: 'Air bike', HANG: 'Hang', STATION: 'Rep-based station' });
  const clone = x => JSON.parse(JSON.stringify(x));
  function assert(ok, message) { if (!ok) throw new Error(message); }
  function number(text, label) {
    assert(typeof text === 'string', label + ' must be text');
    if (!text.trim()) return null;
    assert(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text.trim()), label + ': enter a number using a decimal point');
    const n = Number(text); assert(Number.isFinite(n), label + ' must be finite'); return n;
  }
  function formStep(s) {
    return { key: s.key, name: s.name, kind: s.kind, target: s.target, primary: '', seconds: '', load: '',
      unit: 'METERS', checked: false, loadBasis: s.loadBasis, equipment: '', terrain: '', modification: '' };
  }
  function create(kind, id, startedAt) {
    assert(kind === 'DEKA' || Object.hasOwn(labels, kind), 'Unknown activity');
    const deka = kind === 'DEKA';
    return validate({ version: 1, id, startedAt, title: deka ? 'DEKA FIT practice' : labels[kind],
      templateId: deka ? A.DEKA_TEMPLATE_ID : null, elapsed: '', effort: '', notes: '',
      steps: (deka ? A.dekaFit() : [A.step('step-1', labels[kind], kind, null, kind === 'CARRY' ? 'PER_HAND' : 'TOTAL')]).map(formStep) });
  }
  function validate(f) {
    assert(f && f.version === 1, 'Unsupported activity draft version');
    function text(x, label, max, required) { assert(typeof x === 'string' && x.length <= max && (!required || x.trim()), 'Invalid ' + label); }
    text(f.id, 'draft ID', 100, true); text(f.title, 'title', 200); text(f.notes, 'notes', 4000);
    text(f.elapsed, 'elapsed time', 100); text(f.effort, 'effort', 100);
    assert(Number.isSafeInteger(f.startedAt) && f.startedAt > 0, 'Invalid draft start time');
    assert(f.templateId === null || f.templateId === A.DEKA_TEMPLATE_ID, 'Unknown draft template');
    assert(Array.isArray(f.steps) && f.steps.length > 0 && f.steps.length <= 200, 'A draft needs 1-200 segments');
    assert(new Set(f.steps.map(s => s.key)).size === f.steps.length, 'Duplicate draft segment keys');
    f.steps.forEach(s => {
      text(s.key, 'segment key', 100, true); text(s.name, 'segment name', 200);
      assert(Object.hasOwn(A.kinds, s.kind), 'Unknown segment kind');
      assert(['METERS', 'YARDS', 'MILES'].includes(s.unit), 'Unknown distance unit');
      assert(['TOTAL', 'PER_HAND'].includes(s.loadBasis), 'Unknown load basis');
      assert(typeof s.checked === 'boolean', 'Invalid checked state');
      assert(s.target === null || (typeof s.target === 'number' && Number.isFinite(s.target) && s.target > 0), 'Invalid target');
      if (A.kinds[s.kind] === 'REPS') assert(s.target === null || Number.isInteger(s.target), 'Repetition target must be a whole number');
      ['primary', 'seconds', 'load'].forEach(k => text(s[k], k, 100));
      text(s.equipment, 'equipment', 500); text(s.terrain, 'terrain', 500); text(s.modification, 'modification', 1000);
    });
    if (f.templateId) { const reference = A.dekaFit(); assert(f.steps.length === reference.length && f.steps.every((s, i) => s.key === reference[i].key), 'DEKA segment order must be preserved'); }
    return clone(f);
  }
  function typedStep(s, checked = s.checked) {
    const result = A.step(s.key, s.name, s.kind, s.target, s.loadBasis);
    Object.assign(result, { checked, equipment: s.equipment, terrain: s.terrain, modification: s.modification });
    if (!checked) return result;
    const value = number(s.primary, s.name + ' actual'), metric = A.kinds[s.kind];
    result.actual[A.fields[metric]] = value === null ? null : metric === 'DISTANCE' ? A.toMeters(value, s.unit) : value;
    if (metric !== 'TIME') result.actual.durationSeconds = number(s.seconds, s.name + ' seconds');
    result.actual.loadLb = number(s.load, s.name + ' load'); return A.validateStep(result);
  }
  function toDraft(form) {
    const f = validate(form);
    return { id: f.id, startedAt: f.startedAt, title: f.title, templateId: f.templateId, notes: f.notes,
      elapsedSeconds: number(f.elapsed, 'Session seconds'), sessionEffort: number(f.effort, 'Session effort'), steps: f.steps.map(s => typedStep(s)) };
  }
  function check(form, index) {
    const f = validate(form), s = f.steps[index]; assert(s, 'Missing segment');
    if (!s.checked) typedStep(s, true); s.checked = !s.checked; return f;
  }
  function changeUnit(form, index, unit) {
    const f = validate(form), s = f.steps[index];
    assert(s && A.kinds[s.kind] === 'DISTANCE', 'Not a distance segment');
    assert(['METERS', 'YARDS', 'MILES'].includes(unit), 'Unknown distance unit');
    const n = number(s.primary, 'Distance'); if (n !== null) s.primary = String(A.fromMeters(A.toMeters(n, s.unit), unit));
    s.unit = unit; return f;
  }
  function add(form, kind, key) {
    const f = validate(form); assert(!f.templateId && f.steps.length < 200, 'Cannot change this segment list');
    assert(Object.hasOwn(labels, kind), 'Unknown activity');
    f.steps.push(formStep(A.step(key, labels[kind], kind, null, kind === 'CARRY' ? 'PER_HAND' : 'TOTAL'))); return validate(f);
  }
  return Object.freeze({ labels, create, validate, typedStep, toDraft, check, changeUnit, add, number, finish: f => A.finish(toDraft(f)) });
});
