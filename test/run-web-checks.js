'use strict';
// Run from the repository root. Browser checks use synthetic localhost data only.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
process.chdir(root);
const output = path.join(root, '.web-checks');
fs.mkdirSync(output, { recursive: true });
const results = [];
function run(name, args, timezone) {
  const r = spawnSync(process.execPath, args, {
    cwd: root, encoding: 'utf8', timeout: 180000, maxBuffer: 12 * 1024 * 1024,
    env: { ...process.env, ...(timezone ? { TZ: timezone } : {}) }
  });
  const log = (r.stdout || '') + (r.stderr || '') + (r.error ? '\n' + r.error.message : '');
  fs.writeFileSync(path.join(output, name + '.log'), log);
  console.log('\n=== ' + name + ' ===\n' + log);
  const result = { name, status: r.status === 0 && !r.error ? 'PASS' : 'FAIL', exitCode: r.status };
  if (r.error) result.error = r.error.message;
  if (name.startsWith('integrity-')) {
    const total = /# tests\s+(\d+)/.exec(log);
    result.tests = total ? +total[1] : 0;
    if (result.tests < 15) { result.status = 'FAIL'; result.error = 'Expected at least 15 integrity tests.'; }
  }
  results.push(result);
  return result;
}
function evidence(file, label, minimum) {
  try {
    const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(rows) || rows.length < minimum || rows.some(r => r.status !== 'PASS'))
      throw new Error('Missing, incomplete, or failing test results.');
    fs.writeFileSync(path.join(output, label + '.json'), JSON.stringify(rows, null, 2));
    results.push({ name: label + '-evidence', status: 'PASS', tests: rows.length });
  } catch (error) {
    results.push({ name: label + '-evidence', status: 'FAIL', error: error.message });
  }
}
const runtime = ['app.js', 'logic.js', 'progression.js', 'integrity.js', 'avatar.js', 'seed.js', 'cues.js', 'programs.js', 'sw.js'];
for (const file of runtime) run('syntax-' + file, ['--check', file]);
run('existing-logic', ['test/logic.test.js']);
run('existing-progression', ['test/progression.test.js']);
for (const timezone of ['UTC', 'America/New_York']) {
  const suffix = timezone.replace(/\//g, '-');
  fs.rmSync('feature-audit-results.json', { force: true });
  run('audit-' + suffix, ['test/feature-audit.js'], timezone);
  evidence('feature-audit-results.json', 'audit-' + suffix, 17);
  run('integrity-' + suffix, ['--test', 'test/integrity.test.js'], timezone);
}
fs.rmSync('feature-audit-browser-results.json', { force: true });
run('browser', ['test/feature-audit-browser.js'], 'America/New_York');
evidence('feature-audit-browser-results.json', 'browser', 21);
const allPassed = results.length > 0 && results.every(r => r.status === 'PASS');
fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify({ allPassed, results }, null, 2));
console.log('\nWEB CHECKS: ' + (allPassed ? 'PASS' : 'FAIL'));
process.exitCode = allPassed ? 0 : 1;
