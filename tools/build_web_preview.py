"""Package a standalone test preview without changing any production runtime files."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist'
NAME = 'LiftHub-v2.10.0-rc.1-preview.html'
KEY = 'lifthub.preview.v2_10_rc1'
APP_ID = 'lifthub-web-preview'


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('Preview build anchor changed: ' + old[:80])
    return text.replace(old, new, 1)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main():
    OUT.mkdir(exist_ok=True)
    html = (ROOT / 'index.html').read_text()
    inputs = {'index.html': digest(html.encode())}
    html = replace_once(html, '<title>Lift Hub</title>', '<title>Lift Hub 2.10 RC1 TEST PREVIEW</title>')
    html = re.sub(r'<link\s+rel="manifest"[^>]*>\s*', '', html)
    css = (ROOT / 'style.css').read_text()
    if '@import' in css or re.search(r'url\(\s*[\"\']?https?://', css):
        raise ValueError('Preview stylesheet contains an external dependency')
    inputs['style.css'] = digest(css.encode())
    html = replace_once(html, '<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')
    for icon in ('icons/icon-180.png', 'icons/icon-192.png'):
        data = (ROOT / icon).read_bytes()
        inputs[icon] = digest(data)
        html = html.replace('href="' + icon + '"', 'href="data:image/png;base64,' + base64.b64encode(data).decode() + '"')
    count = 0

    def inline(match):
        nonlocal count
        name = match.group(1)
        source = (ROOT / name).resolve()
        if source.parent != ROOT or source.suffix != '.js':
            raise ValueError('Unexpected script path: ' + name)
        text = source.read_text()
        inputs[name] = digest(text.encode())
        text = text.replace('lifthub.v1', KEY).replace('lifthub-web', APP_ID)
        if name == 'app.js':
            start = text.index("  if ('serviceWorker' in navigator && location.protocol !== 'file:') {")
            end = text.index('  window.__LH =', start)
            text = text[:start] + '  // Standalone test preview: no service-worker registration.\n' + text[end:]
        text = re.sub(r'</script', lambda _: '<\\/script', text, flags=re.I)
        count += 1
        return '<script>\n' + text + '\n</script>'

    html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
    if count != 16 or re.search(r'<script\s+src=', html):
        raise ValueError('Unexpected runtime module list')
    if 'lifthub.v1' in html or 'serviceWorker.register' in html:
        raise ValueError('Production storage or service worker leaked into preview')
    banner = '<aside id="release-preview-banner" role="note" style="padding:10px 16px;border-bottom:2px solid currentColor"><b>TEST PREVIEW: 2.10 RC1</b><br>Separate test data. No live-app update. Preview backups cannot be restored into the live app.</aside>'
    html = replace_once(html, '<body>', '<body>\n' + banner)
    (OUT / NAME).write_text(html)
    readme = (ROOT / 'WEB_TEST_RELEASE.md').read_text()
    (OUT / 'READ-ME-FIRST.md').write_text(readme)
    commit = os.environ.get('GITHUB_SHA') or subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    manifest = {'tag': 'web-v2.10.0-rc.1', 'sourceCommit': commit, 'file': NAME, 'sha256': digest(html.encode()),
                'storageKey': KEY, 'backupApplicationId': APP_ID, 'serviceWorker': 'disabled in standalone preview',
                'sourceFileSha256': inputs, 'physicalIPhoneTest': 'NOT_EXECUTED'}
    (OUT / 'preview-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    with zipfile.ZipFile(OUT / 'LiftHub-v2.10.0-rc.1-preview.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for name in (NAME, 'READ-ME-FIRST.md', 'preview-manifest.json'):
            z.write(OUT / name, name)
    names = (NAME, 'LiftHub-v2.10.0-rc.1-preview.zip', 'preview-manifest.json')
    (OUT / 'SHA256SUMS.txt').write_text(''.join(digest((OUT / n).read_bytes()) + '  ' + n + '\n' for n in names))

    # Exercise the exact distributable through existing real-browser tests, now under file://.
    # No runtime source or production tests are edited. Only generated test harnesses are changed.
    for kind in ('activity', 'hybrid'):
        test = (ROOT / 'test' / (kind + '-browser.cjs')).read_text()
        test = test.replace('lifthub.v1', KEY).replace('lifthub-web', APP_ID)
        test = replace_once(test, "const appUrl = 'http://127.0.0.1:' + server.address().port + '/';",
                            "const appUrl = require('node:url').pathToFileURL(path.join(root, 'dist', '" + NAME + "')).href;")
        ready = "  await until(() => evaluate('navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller)'), 'service worker ready');"
        test = replace_once(test, ready, "  await evaluate('localStorage.setItem(\"lifthub.v1\", \"production-sentinel\")');")
        checks = "  assert.equal(await evaluate('localStorage.getItem(\"lifthub.v1\")'), 'production-sentinel');\n"
        checks += "  assert.equal(await evaluate('JSON.parse(LH_ACTIVITY_SESSION.backup(window.__LH.state())).app'), 'lifthub-web-preview');\n"
        checks += "  console.log('PASS: preview cannot write the production key and exports preview-only backups');\n"
        pattern = r'assert\.equal\(failures\.length,\s*0,\s*JSON\.stringify\(failures\)\);'
        if len(re.findall(pattern, test)) != 1:
            raise ValueError('Browser exception assertion changed: ' + kind)
        test = re.sub(pattern, lambda m: '\n' + checks + m.group(0), test, count=1)
        (OUT / ('test-preview-' + kind + '.cjs')).write_text(test)
    print('Built standalone preview, isolated storage/backups, checksum manifest and distributable browser tests')


if __name__ == '__main__':
    main()
