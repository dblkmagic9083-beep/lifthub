'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const Session = require('../activity-session.js');
const Seed = require('../seed.js');
const fixture = () => require('./legacy-fixture.cjs')(Seed.exercises);
const ROOT = path.resolve(__dirname, '..');
const MAIN = 'b36f4262e0f83f95a8a718593508a030ddedc731';

function unchanged(actual, expected) {
  for (const key of Object.keys(expected)) assert.deepEqual(actual[key], expected[key], key);
}

test('reconciled branch includes the reviewed main commit', () => {
  execFileSync('git', ['merge-base', '--is-ancestor', MAIN, 'HEAD'], { cwd: ROOT });
});
test('main exercise-order fix and its regression remain byte-identical', () => {
  for (const file of ['logic.js', 'test/logic.test.js']) {
    const expected = execFileSync('git', ['show', MAIN + ':' + file], { cwd: ROOT });
    assert.deepEqual(fs.readFileSync(path.join(ROOT, file)), expected, file);
  }
});
test('legacy migration preserves all original fields and does not mutate input', () => {
  const old = fixture(), before = JSON.stringify(old);
  const upgraded = Session.normalize(old);
  unchanged(upgraded, old);
  assert.equal(JSON.stringify(old), before);
  assert.deepEqual(upgraded.activityLog.sessions, []);
  assert.equal(upgraded.activityDraft, null);
});
test('legacy version-1 full backup preserves records, fixed targets and unfinished lifting', () => {
  const old = fixture();
  unchanged(Session.restore(JSON.stringify({ app: 'lifthub-web', version: 1, data: old })), old);
});
test('new full backup round-trips legacy data without changing its meaning', () => {
  const old = fixture(), backup = Session.backup(old);
  assert.equal(JSON.parse(backup).version, 4);
  unchanged(Session.restore(backup), old);
});
test('migration writes are additive and retain the original storage key', () => {
  const old = fixture(); let raw = JSON.stringify(old);
  const keys = [];
  const storage = { getItem: key => { keys.push(key); return raw; }, setItem: (key, text) => { keys.push(key); raw = text; } };
  Session.persist(storage, 'lifthub.v1', raw, old);
  unchanged(JSON.parse(raw), old);
  assert.ok(keys.every(key => key === 'lifthub.v1'));
});
test('failed migration persistence leaves stored legacy data unchanged', () => {
  const old = fixture(), raw = JSON.stringify(old);
  const storage = { getItem: () => raw, setItem: () => { throw new Error('quota fixture'); } };
  assert.throws(() => Session.persist(storage, 'lifthub.v1', raw, old), /quota fixture/);
  assert.equal(storage.getItem('lifthub.v1'), raw);
});
test('concurrent old-tab writes are not overwritten during migration', () => {
  const old = fixture(), stale = JSON.stringify(old); let writes = 0;
  const changed = JSON.stringify({ ...old, lastBackup: old.lastBackup + 1 });
  const storage = { getItem: () => changed, setItem: () => { writes++; } };
  assert.throws(() => Session.persist(storage, 'lifthub.v1', stale, old), /another tab/);
  assert.equal(writes, 0);
});
test('unsupported backup and preview identities are refused', () => {
  assert.throws(() => Session.restore(JSON.stringify({ app: 'lifthub-web', version: 99, data: fixture() })));
  assert.throws(() => Session.restore(JSON.stringify({ app: 'lifthub-web-preview', version: 3, data: fixture() })));
  assert.throws(() => Session.restore('{broken'));
});
test('every HTML runtime script and stylesheet is present in the offline manifest', () => {
  const context = { self: { addEventListener() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), context);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const names = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
  names.push(...[...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)].map(m => m[1]));
  assert.ok(names.length >= 15, 'Expected the integrated activity/hybrid modules');
  for (const name of names) {
    assert.ok(context.FILES.includes(name), name + ' missing from cache');
    assert.ok(fs.existsSync(path.join(ROOT, name)), name + ' missing on disk');
  }
  for (const name of context.FILES) if (name !== './') assert.ok(fs.existsSync(path.join(ROOT, name)), name);
  assert.equal(context.VERSION, 'lifthub-2.11.5-programs-rc1');
});
