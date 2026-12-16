'use strict';
// Reuse the existing dependency-free Chromium harness without duplicating its CDP implementation.
// This tests legacy populated-state migration in the candidate, not physical Safari or a live deployment.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const root = path.resolve(__dirname, '..');
const harness = fs.readFileSync(path.join(__dirname, 'activity-browser.cjs'), 'utf8');
const begin = '  const original = await snapshot();';
const end = '\n}\nmain().catch';
if (harness.split(begin).length !== 2 || harness.split(end).length !== 2) {
  throw new Error('Browser harness changed: review the legacy upgrade test insertion points');
}
const checks = String.raw`
  const fixture = require('./legacy-fixture.cjs')(require('../seed.js').exercises);
  const before = JSON.stringify(fixture);
  await evaluate('localStorage.setItem("lifthub.v1", ' + JSON.stringify(before) + ')');
  await reload();
  const migrated = await evaluate('window.__LH.state()');
  for (const key of Object.keys(fixture)) assert.deepEqual(migrated[key], fixture[key], key);
  assert.equal(await evaluate('!!document.querySelector("[data-a=finish]")'), true);
  console.log('PASS: populated legacy records, fixed routines, settings and active lifting survive reload/migration');

  await click('[data-a="finish"]');
  await until(async () => (await snapshot()).workouts.length === 2, 'finish legacy lifting');
  let saved = await snapshot();
  assert.deepEqual(saved.workouts[0], fixture.workouts[0]);
  assert.equal(saved.active, null);
  assert.equal(saved.workouts[1].items[0].sets.length, 2);
  assert.ok(saved.workouts[1].items[0].sets.every(s => s.done));
  assert.equal(saved.workouts[1].items[0].sets[0].warm, true);
  const volume = await evaluate('LH.volume(window.__LH.state().workouts[1].items[0].sets)');
  assert.equal(volume, 600, 'Warmup excluded from volume');
  assert.deepEqual(saved.routines, fixture.routines);
  assert.deepEqual(saved.settings, fixture.settings);
  console.log('PASS: resumed lifting saves checked sets only, preserves old records and excludes warmup volume');

  await click('[data-tab="settings"]');
  await evaluate('window.__backupText=null;window.__anchorClick=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download&&this.href.startsWith("blob:")){fetch(this.href).then(r=>r.text()).then(t=>window.__backupText=t)}else window.__anchorClick.call(this)};');
  await click('[data-a="export"]');
  const exported = await until(() => evaluate('window.__backupText'), 'populated full backup export');
  const backup = JSON.parse(exported);
  assert.equal(backup.app, 'lifthub-web'); assert.equal(backup.version, 4);
  assert.equal(backup.data.workouts.length, 2);
  assert.deepEqual(backup.data.routines, fixture.routines);

  async function importText(text) {
    await evaluate('(() => { const dt=new DataTransfer(); dt.items.add(new File([' + JSON.stringify(text) + '], "fixture.json", {type:"application/json"})); const el=document.querySelector("#importFile"); el.files=dt.files; el.dispatchEvent(new Event("change", {bubbles:true})); })()');
  }
  const beforeBad = await evaluate('localStorage.getItem("lifthub.v1")');
  await importText(JSON.stringify({ app: 'lifthub-web', version: 99, data: fixture }));
  await until(() => evaluate('Array.from(document.querySelectorAll(".toast, #saveFailure")).some(e=>/unsupported|couldn.t|invalid|restore|import/i.test(e.textContent))'), 'rejected future backup feedback');
  assert.equal(await evaluate('localStorage.getItem("lifthub.v1")'), beforeBad);
  console.log('PASS: future-format import refuses to replace populated state');

  const legacy = JSON.stringify({ app: 'lifthub-web', version: 1, data: fixture });
  await importText(legacy);
  await until(async () => (await snapshot()).active?.id === fixture.active.id, 'legacy backup UI restore');
  saved = await snapshot();
  for (const key of Object.keys(fixture)) assert.deepEqual(saved[key], fixture[key], key);
  await click('[data-tab="settings"]');
  await importText(exported);
  await until(async () => (await snapshot()).workouts.length === 2 && !(await snapshot()).active, 'new full backup UI restore');
  console.log('PASS: both old and new full backups restore through the real Settings controls');

  await socket.send('Network.emulateNetworkConditions', { offline:true, latency:0, downloadThroughput:0, uploadThroughput:0 });
  await reload();
  saved = await snapshot();
  assert.equal(saved.workouts.length, 2); assert.deepEqual(saved.routines, fixture.routines);
  await click('[data-a="hybrid"]');
  assert.ok((await evaluate('document.querySelector("#view").textContent')).includes('Hybrid mode off'));
  await click('[data-hybrid="back"]'); await openActivities();
  assert.equal(await evaluate('!!document.querySelector("[data-activity=new][data-kind=ROW]")'), true);
  const cacheFiles = await evaluate('caches.open("lifthub-2.11.5-programs-rc1").then(c=>c.keys()).then(rs=>rs.map(r=>new URL(r.url).pathname))');
  for (const file of ['hybrid.js','hybrid-training.js','hybrid-ui.js','activity-session.js','activity-ui.js']) {
    assert.ok(cacheFiles.some(p=>p.endsWith('/'+file)), file);
  }
  console.log('PASS: offline reload preserves migrated history and loads activity/hybrid runtime modules');

  await evaluate('localStorage.setItem("lifthub.v1", "{corrupt-fixture")');
  const token = 'before-protected-' + Date.now();
  await evaluate('window.__oldPage=' + JSON.stringify(token)); await socket.send('Page.reload');
  await until(() => evaluate('window.__oldPage !== ' + JSON.stringify(token) + ' && !!document.querySelector("#bootReason")'), 'corrupt storage protection');
  assert.equal(await evaluate('localStorage.getItem("lifthub.v1")'), '{corrupt-fixture');
  assert.equal(await evaluate('!!window.__LH'), false);
  assert.ok((await evaluate('document.querySelector("#bootReason").textContent')).includes('Nothing was reset'));
  console.log('PASS: corrupt legacy storage is protected instead of silently reset');
  assert.equal(failures.length, 0, JSON.stringify(failures));
  console.log('PASS: no uncaught JavaScript errors in legacy migration/browser checks');
`;
const filename = path.join(__dirname, '.legacy-upgrade-runtime.cjs');
const runner = new Module(filename, module);
runner.filename = filename;
runner.paths = Module._nodeModulePaths(__dirname);
runner._compile(harness.slice(0, harness.indexOf(begin)) + checks + harness.slice(harness.indexOf(end)), filename);
