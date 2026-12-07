'use strict';
// Uses the Chrome already provided by the GitHub Ubuntu runner. No npm dependency.
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lifthub-hero-'));
const server = spawn('python3', ['-m', 'http.server', '8765', '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
(async () => {
  try {
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch('http://127.0.0.1:8765/index.html'); if (r.ok) { ready = true; break; } } catch (_) {}
      await new Promise(r => setTimeout(r, 100));
    }
    if (!ready) throw new Error('Local test server did not start');
    const chrome = process.env.CHROME_BIN || ['google-chrome', 'chromium', 'chromium-browser'].find(c => spawnSync('which', [c]).status === 0);
    if (!chrome) throw new Error('Chrome is required for the real-browser check; no browser test was run');
    const r = spawnSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      '--user-data-dir=' + path.join(temp, 'profile'), '--dump-dom', '--virtual-time-budget=15000',
      'http://127.0.0.1:8765/test/hero-browser.html'], { encoding: 'utf8', timeout: 60000, maxBuffer: 5 * 1024 * 1024 });
    const dom = r.stdout || '', match = dom.match(/<pre id="result"[^>]*>([\s\S]*?)<\/pre>/);
    console.log(match ? match[1].replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&') : dom.slice(-3000));
    if (r.status !== 0 || !dom.includes('data-status="passed"')) throw new Error('Browser integration failed: ' + (r.error ? r.error.message : 'see output above'));
  } catch (e) { console.error('::error::' + e.message); process.exitCode = 1; }
  finally { server.kill(); fs.rmSync(temp, { recursive: true, force: true }); }
})();
