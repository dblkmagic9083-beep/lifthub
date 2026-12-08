"""Check applied follow-ups, align the candidate version, and add a profile regression."""
from pathlib import Path
import re

app = Path('app.js')
source = app.read_text()
required = ['timerFingerprint', 'var current = S.plan, selected =', 'var targets = current.items.map', '!S.active && !timer && !rd']
for fragment in required:
    if fragment not in source:
        raise SystemExit('Required web follow-up not applied: ' + fragment)
if 'if (S.plan) makePlan(1);' in source:
    raise SystemExit('Profile editing still discards routine targets.')
if 'Keep the fixed routine rep target.' not in Path('logic.js').read_text():
    raise SystemExit('Fixed bodyweight target repair is not applied.')
if 'Lift Hub web 2.8.1-rc1' not in source:
    source, count = re.subn(r'Lift Hub web 2\.8(?:\.1(?:-candidate)?)?(?= [\u00b7])', 'Lift Hub web 2.8.1-rc1', source)
    if count != 1:
        raise SystemExit('Unexpected displayed version; review rather than silently skip it.')
    app.write_text(source)
sw = Path('sw.js')
s, count = re.subn(r"var VERSION = '[^']+';", "var VERSION = 'lifthub-2.8.1-rc1';", sw.read_text())
if count != 1:
    raise SystemExit('Unexpected offline cache version declaration.')
sw.write_text(s)
harness = Path('test/feature-audit-browser.html')
s = harness.read_text()
name = 'Profile editing preserves a loaded fixed routine'
anchor = " out.dataset.status='complete';out.textContent=JSON.stringify(rows);"
if name not in s:
    if anchor not in s:
        raise SystemExit('Browser audit insertion point changed.')
    extra = """ await test('Profile editing preserves a loaded fixed routine',async()=>{
  await boot();var b=ex('Barbell Bench Press');
  await boot({settings:{lifter:{sex:'MALE',exp:'NOVICE',bw:200,heightIn:72}},routines:[routine(201,'Keep 5x5',b.id)]});
  action('rLoad');var previous=copy(state().plan);
  tab('settings');action('profile');input('#pBw','210');action('pSave');
  var next=state().plan;assert(next&&next.dayName===previous.dayName,'Profile edit replaced selected routine');
  assert(next.items.length===previous.items.length&&next.items[0].exId===b.id,'Profile edit changed exercise selection');
  assert(next.items[0].sets.length===5&&next.items[0].sets.every(x=>x.r===5),'Profile edit changed fixed targets');
 });
"""
    s = s.replace(anchor, extra + anchor)
    harness.write_text(s)
print('Web follow-ups are in source; candidate version/cache and regression checks are aligned.')
