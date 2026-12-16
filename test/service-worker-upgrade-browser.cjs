'use strict';
// Exercise the real old and new workers on one /lifthub/ origin with a mobile-size Chromium viewport.
// Synthetic records only. This is not a physical iPhone/Safari test.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
let harness = fs.readFileSync(path.join(__dirname, 'activity-browser.cjs'), 'utf8');
function replaceOnce(from, to) {
  if (harness.split(from).length !== 2) throw new Error('Review changed browser harness anchor: ' + from);
  harness = harness.replace(from, to);
}
replaceOnce('const root = process.cwd();', String.raw`
const root = process.cwd();
const { execFileSync } = require('node:child_process');
const oldRoot = fs.mkdtempSync('/tmp/lifthub-old-release-');
const baseline = '0c22e99b3c5df114218d69ffe9103df1945bd556';
execFileSync('tar', ['-xf', '-', '-C', oldRoot], { input: execFileSync('git', ['archive', baseline], { maxBuffer: 20 * 1024 * 1024 }) });
process.on('exit', () => fs.rmSync(oldRoot, { recursive:true, force:true }));
let serving = oldRoot, missingModule = false, missingHits = 0, denyRuntime = false;
`);
replaceOnce("const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));", String.raw`
    if (!name.startsWith('/lifthub/')) { response.writeHead(404).end(); return; }
    name = name.slice('/lifthub/'.length);
    if ((missingModule && name === 'hybrid-ui.js') || denyRuntime) {
      missingHits++; response.writeHead(503, {'Cache-Control':'no-store'}).end('Synthetic interrupted deployment'); return;
    }
    const file = path.resolve(serving, name || 'index.html');
`);
replaceOnce("if (!file.startsWith(root + path.sep))", "if (!file.startsWith(serving + path.sep))");
replaceOnce("const appUrl = 'http://127.0.0.1:' + server.address().port + '/';", "const appUrl = 'http://127.0.0.1:' + server.address().port + '/lifthub/';");
const begin = '  const original = await snapshot();', end = '\n}\nmain().catch';
if (harness.split(begin).length !== 2 || harness.split(end).length !== 2) throw new Error('Review browser test insertion points');
const checks = String.raw`
  await socket.send('Emulation.setDeviceMetricsOverride', { width:390, height:844, deviceScaleFactor:1, mobile:true });
  const fixture = require('./legacy-fixture.cjs')(require('../seed.js').exercises);
  await evaluate('localStorage.setItem("lifthub.v1", ' + JSON.stringify(JSON.stringify(fixture)) + ')');
  await reload();
  assert.equal(await evaluate('typeof window.LH_ACTIVITY_SESSION'), 'undefined');
  assert.equal((await snapshot()).active.id, fixture.active.id);
  await evaluate('window.__upgradeSentinel="workout-in-progress"; caches.open("unrelated-site-cache").then(c=>c.put("/other-data",new Response("keep")))');
  const before = await snapshot();
  serving = root; missingModule = true;
  await evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
  await until(() => missingHits > 0, 'interrupted new-worker install');
  await until(() => evaluate('navigator.serviceWorker.getRegistration().then(r=>!r.installing&&!r.waiting)'), 'failed install leaves old worker');
  assert.equal(await evaluate('window.__upgradeSentinel'), 'workout-in-progress');
  assert.deepEqual(await snapshot(), before);
  console.log('PASS: an interrupted deployment leaves the old active workout and stored records unchanged');

  missingModule = false;
  await evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
  await until(() => evaluate('navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)'), 'complete update waits for old clients');
  assert.equal(await evaluate('window.__upgradeSentinel'), 'workout-in-progress');
  assert.deepEqual(await snapshot(), before);
  await click('[data-a="finish"]');
  await until(async () => (await snapshot()).workouts.length === 2, 'old workout completes during pending update');
  const finished = await snapshot();
  assert.ok(finished.workouts[1].items[0].sets.every(s=>s.done));
  assert.equal(await evaluate('LH.volume(window.__LH.state().workouts[1].items[0].sets)'),600);
  assert.deepEqual(finished.routines, fixture.routines);
  console.log('PASS: complete update waits; old UI can finish checked-only lifting without losing routines');

  await socket.send('Page.navigate', { url:'about:blank' });
  await until(() => evaluate('location.href==="about:blank"'), 'old client closes');
  await sleep(300);
  await socket.send('Page.navigate', { url:appUrl });
  await until(() => evaluate('!!window.__LH && !!window.LH_ACTIVITY_SESSION'), 'new integrated app opens');
  await until(() => evaluate('navigator.serviceWorker.getRegistration().then(r=>r.active&&!r.waiting&&!!navigator.serviceWorker.controller)'), 'new worker active');
  const upgraded = await snapshot();
  for (const key of Object.keys(finished)) assert.deepEqual(upgraded[key], finished[key], key);
  assert.equal(await evaluate('caches.has("unrelated-site-cache")'), true);
  assert.equal(await evaluate('caches.has("lifthub-2.9.0")'), false);
  assert.ok(await evaluate('caches.has("lifthub-2.11.5-programs-rc1")'));
  console.log('PASS: same-origin worker upgrade preserves populated history and leaves unrelated caches alone');

  await click('[data-a="hybrid"]');
  assert.ok((await evaluate('document.querySelector("#view").textContent')).includes('Hybrid mode off'));
  assert.ok(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'));
  fs.mkdirSync('release-evidence', { recursive:true });
  let image = await socket.send('Page.captureScreenshot', {format:'png'});
  fs.writeFileSync('release-evidence/hybrid-mobile-chromium.png', Buffer.from(image.data,'base64'));
  await click('[data-hybrid="back"]'); await openActivities();
  await click('[data-activity="new"][data-kind="ROW"]');
  await fill('#af-0-primary','500'); await fill('#af-0-seconds','120');
  const draftState = await snapshot();
  image = await socket.send('Page.captureScreenshot', {format:'png'});
  fs.writeFileSync('release-evidence/activity-mobile-chromium.png',Buffer.from(image.data,'base64'));
  denyRuntime = true;
  await reload();
  assert.deepEqual(await snapshot(), draftState);
  console.log('PASS: server errors cannot replace cached runtime modules or erase an activity draft');
  await socket.send('Network.emulateNetworkConditions', {offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await reload(); await openActivities();
  assert.equal((await snapshot()).activityDraft.steps[0].primary,'500');
  assert.deepEqual((await snapshot()).workouts,finished.workouts);
  assert.equal(failures.length,0,JSON.stringify(failures));
  console.log('PASS: upgraded app and raw activity draft reopen offline with no page JavaScript exceptions');
`;
const filename = path.join(__dirname, '.service-worker-upgrade-runtime.cjs');
const runner = new Module(filename, module);
runner.filename = filename; runner.paths = Module._nodeModulePaths(__dirname);
runner._compile(harness.slice(0,harness.indexOf(begin)) + checks + harness.slice(harness.indexOf(end)),filename);
