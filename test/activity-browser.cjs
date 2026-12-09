'use strict';
// End-to-end checks through Chromium's built-in DevTools protocol. No npm dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const root = process.cwd();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const chrome = [process.env.CHROME_BIN, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean).find(p => fs.existsSync(p));
if (!chrome) throw new Error('Chromium is required for the browser integration checks');
let child, server, devPort, socket;
const profile = fs.mkdtempSync('/tmp/lifthub-browser-');
const mime = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const failures = [];
async function until(check, label, timeout = 15000) {
  const end = Date.now() + timeout; let last;
  while (Date.now() < end) {
    try { const result = await check(); if (result) return result; } catch (error) { last = error; }
    await sleep(100);
  }
  throw new Error('Timed out: ' + label + (last ? ': ' + last.message : ''));
}
function connection(url) {
  const ws = new WebSocket(url), pending = new Map(); let serial = 0;
  const ready = new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id); if (!task) return;
      pending.delete(message.id); clearTimeout(task.timeout);
      if (message.error) task.reject(new Error(JSON.stringify(message.error))); else task.resolve(message.result);
    } else if (message.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    else if (message.method === 'Runtime.exceptionThrown') failures.push(message.params.exceptionDetails);
  });
  async function send(method, params = {}) {
    await ready;
    return new Promise((resolve, reject) => {
      const id = ++serial;
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 20000);
      pending.set(id, { resolve, reject, timeout }); ws.send(JSON.stringify({ id, method, params }));
    });
  }
  return { send, close: () => ws.close() };
}
async function evaluate(expression) {
  const result = await socket.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function click(selector) {
  await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('Missing control: ' + ${JSON.stringify(selector)}); el.click(); })()`);
}
async function fill(selector, value) {
  await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('Missing field: ' + ${JSON.stringify(selector)}); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', {bubbles:true})); })()`);
}
async function reload() {
  const token = 'old-' + Date.now(); await evaluate('window.__oldPage=' + JSON.stringify(token));
  await socket.send('Page.reload');
  await until(() => evaluate('window.__oldPage !== ' + JSON.stringify(token) + ' && !!window.__LH'), 'app reload');
}
async function openActivities() { await click('[data-tab="today"]'); await click('[data-a="activities"]'); }
async function snapshot() { return evaluate('JSON.parse(localStorage.getItem("lifthub.v1"))'); }
async function main() {
  server = http.createServer((request, response) => {
    let name;
    try { name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); } catch { response.writeHead(400).end(); return; }
    const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
    if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    fs.readFile(file, (error, data) => {
      if (error) { response.writeHead(404).end(); return; }
      response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); response.end(data);
    });
  }).listen(0, '127.0.0.1');
  await once(server, 'listening'); const appUrl = 'http://127.0.0.1:' + server.address().port + '/';
  child = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  child.stderr.on('data', () => {});
  await until(() => fs.existsSync(path.join(profile, 'DevToolsActivePort')), 'Chromium startup');
  devPort = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
  const tab = await (await fetch('http://127.0.0.1:' + devPort + '/json/new?' + encodeURIComponent(appUrl), { method: 'PUT' })).json();
  socket = connection(tab.webSocketDebuggerUrl);
  await socket.send('Runtime.enable'); await socket.send('Page.enable'); await socket.send('Network.enable');
  await until(() => evaluate('!!window.__LH'), 'initial app startup');
  await until(() => evaluate('navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller)'), 'service worker ready');
  const original = await snapshot();
  await openActivities(); await click('[data-activity="new"][data-kind="ROW"]');
  await fill('#af-0-primary', '500'); await fill('#af-0-seconds', '120'); await fill('#af-session-elapsed', '120');
  await reload(); assert.equal((await snapshot()).activityDraft.steps[0].primary, '500');
  console.log('PASS: typed row draft survives a complete page reload');
  await openActivities(); await click('[data-activity="check"][data-index="0"]');
  await click('[data-activity="add"][data-kind="RUN"]'); await fill('#af-1-primary', '-');
  await click('[data-activity="finish"]');
  let saved = await snapshot(), result = saved.activityLog.sessions[0];
  assert.equal(result.steps.length, 1); assert.equal(result.expectedSteps, 2); assert.equal(result.complete, false);
  assert.equal(result.steps[0].actual.distanceMeters, 500); assert.equal(result.steps[0].actual.repetitions, undefined);
  assert.equal(saved.activityDraft, null); assert.deepEqual(saved.workouts, original.workouts);
  console.log('PASS: checked-only partial result, distinct meters and unchanged lifting history');
  await click('[data-activity="historyBack"]'); await click('[data-activity="new"][data-kind="RUCK"]');
  const beforeQuota = await evaluate('localStorage.getItem("lifthub.v1")');
  await evaluate('window.__setItem=Storage.prototype.setItem; Storage.prototype.setItem=function(){throw new Error("Test quota reached")};');
  await fill('#af-0-primary', '1234');
  assert.equal(await evaluate('localStorage.getItem("lifthub.v1")'), beforeQuota);
  assert.equal(await evaluate('LH_ACTIVITY_UI.hasPending()'), true);
  assert.ok((await evaluate('document.querySelector("#activity-status").textContent')).includes('NOT SAVED'));
  await evaluate('Storage.prototype.setItem=window.__setItem'); await click('[data-activity="retry"]');
  assert.equal((await snapshot()).activityDraft.steps[0].primary, '1234');
  console.log('PASS: storage failure retains edits and retry saves them');
  await click('[data-activity="back"]'); await click('[data-tab="settings"]');
  await evaluate('window.__backupText=null; window.__anchorClick=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){if(this.download && this.href.startsWith("blob:")){fetch(this.href).then(r=>r.text()).then(t=>window.__backupText=t);}else window.__anchorClick.call(this);};');
  await click('[data-a="export"]');
  const backup = await until(() => evaluate('window.__backupText'), 'full backup export');
  assert.equal(JSON.parse(backup).data.activityDraft.steps[0].primary, '1234');
  await openActivities(); await fill('#af-0-primary', '999'); await click('[data-activity="back"]'); await click('[data-tab="settings"]');
  await evaluate(`(() => { const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(backup)}], 'backup.json', {type:'application/json'})); const input = document.querySelector('#importFile'); input.files=dt.files; input.dispatchEvent(new Event('change',{bubbles:true})); })()`);
  await until(async () => (await snapshot()).activityDraft?.steps[0].primary === '1234', 'backup restore');
  console.log('PASS: Settings export/restore includes results and unfinished draft');
  const second = await (await fetch('http://127.0.0.1:' + devPort + '/json/new?' + encodeURIComponent(appUrl), { method: 'PUT' })).json();
  const secondSocket = connection(second.webSocketDebuggerUrl);
  await until(async () => { const r = await secondSocket.send('Runtime.evaluate', {expression:'!!document.querySelector("#bootReason") && !window.__LH', returnByValue:true}); return r.result.value; }, 'second-tab protection');
  secondSocket.close(); await fetch('http://127.0.0.1:' + devPort + '/json/close/' + second.id);
  console.log('PASS: second tab cannot become a concurrent writer');
  await socket.send('Network.emulateNetworkConditions', { offline:true, latency:0, downloadThroughput:0, uploadThroughput:0 });
  await reload(); await openActivities();
  assert.equal(await evaluate('document.querySelector("#af-0-primary").value'), '1234');
  console.log('PASS: offline reload loads the activity editor and resumes saved input');
  await click('[data-activity="discard"]'); await click('[data-activity="new"][data-kind="DEKA"]');
  const deka = (await snapshot()).activityDraft;
  assert.equal(deka.steps.length, 20); assert.ok(deka.steps.every(s => !s.checked && s.primary === ''));
  console.log('PASS: DEKA starts twenty ordered blank segments without inventing results');
  assert.equal(failures.length, 0, JSON.stringify(failures));
  console.log('PASS: no uncaught browser JavaScript exceptions');
}
main().catch(error => { console.error(error.stack); if (failures.length) console.error(JSON.stringify(failures)); process.exitCode = 1; }).finally(async () => {
  if (socket) socket.close(); if (child) child.kill('SIGTERM'); if (server) server.close();
  await sleep(200); fs.rmSync(profile, { recursive:true, force:true });
});
