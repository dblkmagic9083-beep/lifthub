/* Typed activity foundation. Never convert these measurements to lifting sets. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LH_ACTIVITIES = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FORMAT_VERSION = 1;
  const DEKA_TEMPLATE_ID = 'deka-fit-adult-20261118';
  const RULES_URL = 'https://dekafit.zendesk.com/hc/en-us/articles/360044766533-DEKA-Official-Rulebook';
  const kinds = Object.freeze({ RUN: 'DISTANCE', RUCK: 'DISTANCE', ROW: 'DISTANCE', SKI: 'DISTANCE',
    CARRY: 'DISTANCE', SLED: 'DISTANCE', BIKE: 'CALORIES', HANG: 'TIME', STATION: 'REPS' });
  const units = Object.freeze({ METERS: 1, YARDS: 0.9144, MILES: 1609.344 });
  const fields = Object.freeze({ DISTANCE: 'distanceMeters', TIME: 'durationSeconds', REPS: 'repetitions', CALORIES: 'machineCalories' });
  const clone = value => JSON.parse(JSON.stringify(value));
  function assert(ok, message) { if (!ok) throw new Error(message); }
  function finite(value) { return typeof value === 'number' && Number.isFinite(value); }
  function positive(value, label) { assert(value == null || (finite(value) && value > 0), label + ' must be a finite positive number'); }
  function text(value, label, max, required) {
    assert(typeof value === 'string' && value.length <= max && (!required || value.trim()), label + ' is invalid');
  }
  function convert(value, unit, fromMeters) {
    assert(Object.hasOwn(units, unit), 'Unknown distance unit');
    assert(finite(value) && value >= 0, 'Distance must be finite and non-negative');
    const result = fromMeters ? value / units[unit] : value * units[unit];
    assert(finite(result), 'Distance is too large');
    return result;
  }
  function step(key, name, kind, target = null, loadBasis = 'TOTAL') {
    return { key, name, kind, target, actual: {}, checked: false, loadBasis, equipment: '', terrain: '', modification: '' };
  }
  function primary(s) { return (s.actual || {})[fields[kinds[s.kind]]]; }
  function validateStep(s) {
    assert(s && Object.hasOwn(kinds, s.kind), 'Unknown activity kind');
    text(s.key, 'Step key', 100, true); text(s.name, 'Step name', 200, true);
    assert(typeof s.checked === 'boolean', 'Checked must be a boolean');
    assert(['TOTAL', 'PER_HAND'].includes(s.loadBasis), 'Unknown load basis');
    positive(s.target, 'Target');
    if (kinds[s.kind] === 'REPS') assert(s.target == null || Number.isInteger(s.target), 'Repetition targets must be whole numbers');
    const v = s.actual;
    assert(v && typeof v === 'object' && !Array.isArray(v), 'Actual measurements are required');
    positive(v.distanceMeters, 'Distance'); positive(v.durationSeconds, 'Duration'); positive(v.machineCalories, 'Machine calories');
    assert(v.repetitions == null || (Number.isSafeInteger(v.repetitions) && v.repetitions > 0 && v.repetitions <= 2147483647), 'Repetitions must be positive integers');
    assert(v.loadLb == null || (finite(v.loadLb) && v.loadLb >= 0), 'Load must be finite and non-negative');
    assert(v.distanceMeters == null || kinds[s.kind] === 'DISTANCE', 'Distance does not belong in this step');
    assert(v.repetitions == null || kinds[s.kind] === 'REPS', 'Repetitions do not belong in this step');
    assert(v.machineCalories == null || kinds[s.kind] === 'CALORIES', 'Machine calories do not belong in this step');
    assert(!s.checked || primary(s) != null, 'Enter the actual result before checking the step');
    text(s.equipment, 'Equipment', 500); text(s.terrain, 'Terrain', 500); text(s.modification, 'Modification', 1000);
    return s;
  }
  function dekaFit() {
    const zones = [
      step('zone-1', 'Weighted alternating reverse lunge', 'STATION', 30),
      step('zone-2', 'Row', 'ROW', 500),
      step('zone-3', 'Box step/jump over', 'STATION', 20),
      step('zone-4', 'Med-ball sit-up throw', 'STATION', 25),
      step('zone-5', 'Ski erg', 'SKI', 500),
      step('zone-6', "Farmer's carry", 'CARRY', 100, 'PER_HAND'),
      step('zone-7', 'Air bike', 'BIKE', 25),
      step('zone-8', 'Dead-ball over 4-foot structure', 'STATION', 20),
      step('zone-9', 'Magnetic-resistance sled push/pull', 'SLED', 100),
      step('zone-10', 'Weighted burpee', 'STATION', 20)
    ];
    return zones.flatMap((z, i) => [step('run-' + (i + 1), 'Run/walk before zone ' + (i + 1), 'RUN', 500), z]);
  }
  function finish(d) {
    assert(d && typeof d === 'object', 'Session is required');
    text(d.id, 'Session identity', 100, true); text(d.title, 'Session title', 200, true); text(d.notes, 'Session notes', 4000);
    assert(Number.isSafeInteger(d.startedAt) && d.startedAt > 0, 'Start time is required');
    assert(Array.isArray(d.steps) && d.steps.length > 0 && d.steps.length <= 200, 'A session needs 1-200 steps');
    assert(new Set(d.steps.map(s => s.key)).size === d.steps.length, 'Duplicate step keys');
    positive(d.elapsedSeconds, 'Elapsed time');
    assert(d.sessionEffort == null || (finite(d.sessionEffort) && d.sessionEffort >= 1 && d.sessionEffort <= 10), 'Session effort must be between 1 and 10');
    const checked = d.steps.filter(s => s.checked === true);
    assert(checked.length, 'Check at least one completed step');
    checked.forEach(validateStep);
    const seconds = checked.reduce((sum, s) => sum + (s.actual.durationSeconds || 0), 0);
    assert(d.elapsedSeconds == null || d.elapsedSeconds + 0.001 >= seconds, 'Elapsed time cannot be less than recorded segment time');
    const reference = d.templateId === DEKA_TEMPLATE_ID ? dekaFit() : null;
    assert(d.templateId == null || reference, 'Unknown template version');
    if (reference) assert(d.steps.length === reference.length && d.steps.every((s, i) => s.key === reference[i].key), 'DEKA steps must remain in reference order');
    const changed = reference && d.steps.some((s, i) => s.checked &&
      ['name', 'kind', 'target', 'loadBasis'].some(k => s[k] !== reference[i][k]));
    const scaled = checked.some(s => s.target != null && Math.abs(primary(s) - s.target) > 0.001);
    const modified = changed || scaled || checked.some(s => s.modification.trim());
    const metTargets = checked.every(s => s.target == null || primary(s) + 0.001 >= s.target);
    return { id: d.id, startedAt: d.startedAt, title: d.title, templateId: d.templateId || null,
      expectedSteps: d.steps.length, steps: clone(checked), complete: checked.length === d.steps.length && metTargets,
      classification: modified ? 'MODIFIED' : reference ? 'REFERENCE_UNVERIFIED' : 'TRAINING',
      elapsedSeconds: d.elapsedSeconds == null ? null : d.elapsedSeconds,
      sessionEffort: d.sessionEffort == null ? null : d.sessionEffort, notes: d.notes };
  }
  function validateResult(r) {
    assert(r && Number.isInteger(r.expectedSteps) && r.expectedSteps >= 1 && r.expectedSteps <= 200, 'Invalid expected steps');
    assert(Array.isArray(r.steps) && r.steps.length <= r.expectedSteps && r.steps.every(s => s.checked === true), 'Saved steps must be checked');
    let steps;
    if (r.templateId === DEKA_TEMPLATE_ID) {
      const ref = dekaFit();
      assert(r.expectedSteps === ref.length && r.steps.every(s => ref.some(x => x.key === s.key)), 'Unknown DEKA step');
      steps = ref.map(x => r.steps.find(s => s.key === x.key) || x);
    } else {
      steps = r.steps.concat(Array.from({ length: r.expectedSteps - r.steps.length }, (_, i) =>
        step('missing-' + (i + r.steps.length), 'Unrecorded step', 'STATION')));
    }
    const rebuilt = finish(Object.assign({}, r, { steps }));
    assert(rebuilt.complete === r.complete && rebuilt.classification === r.classification &&
      rebuilt.steps.length === r.steps.length && rebuilt.steps.every((s, i) => s.key === r.steps[i].key), 'Saved activity metadata or step order is inconsistent');
    return rebuilt;
  }
  function paceSeconds(v, overMeters = 1000) {
    assert(finite(overMeters) && overMeters > 0, 'Pace distance must be positive');
    if (!finite(v.distanceMeters) || v.distanceMeters <= 0 || !finite(v.durationSeconds) || v.durationSeconds <= 0) return null;
    const result = v.durationSeconds / v.distanceMeters * overMeters;
    return finite(result) ? result : null;
  }
  function sessionLoad(r) { return r.elapsedSeconds == null || r.sessionEffort == null ? null : r.elapsedSeconds / 60 * r.sessionEffort; }
  return Object.freeze({ FORMAT_VERSION, DEKA_TEMPLATE_ID, RULES_URL, kinds, fields, step, validateStep, validateResult, dekaFit, finish,
    toMeters: (v, u) => convert(v, u, false), fromMeters: (v, u) => convert(v, u, true), paceSeconds, sessionLoad });
});
