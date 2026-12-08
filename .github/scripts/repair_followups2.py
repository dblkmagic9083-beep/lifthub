from pathlib import Path
p=Path('app.js');s=p.read_text()
s=s.replace("if (typeof timer !== 'undefined') S.timerState = timer;", "if (typeof timer !== 'undefined') { S.timerState = timer; timerFingerprint = JSON.stringify(timer); }")
s=s.replace("  function render() {\n    save();\n    header();", "  function render() {\n    if (JSON.stringify(timer) !== timerFingerprint) save();\n    header();")
s=s.replace('  var timer = null, tTick = null, wakeLock = null;', '  var timer = null, tTick = null, wakeLock = null, timerFingerprint = null;')
s=s.replace('catch (e) { toast("Saved timer is invalid; workout history is unchanged."); }', 'catch (e) { toast("Saved timer is invalid; workout history is unchanged."); }\n  timerFingerprint = JSON.stringify(timer);') if '  timerFingerprint = JSON.stringify(timer);' not in s else s
s=s.replace("        if (S.plan) makePlan(1);", """        if (S.plan) {
          var current = S.plan, selected = current.items.map(function (x) { return BY[x.exId]; });
          var targets = current.items.map(function (x) { return x.target || null; });
          S.plan = LH.routinePlan(selected, records(), current.goal, avail(), Date.now(), lifter(), targets, blockWeek(), BY);
          S.plan.dayName = current.dayName; S.plan.splitDay = current.splitDay; S.plan.locked = current.locked;
        }""")
p.write_text(s)
p=Path('logic.js');s=p.read_text();old="    if (!loaded || lastW <= 0) {\n      return { sets: rep(null, days >= 21 ? range[0] : Math.max(range[0], maxR + 1)), note: 'Beat last time: ' + maxR + ' reps' };\n    }"
new="    if (!loaded || lastW <= 0) {\n      if (target && target.reps > 0) return { sets: rep(null, target.reps), note: 'Keep the fixed routine rep target.' };\n      return { sets: rep(null, days >= 21 ? range[0] : Math.max(range[0], maxR + 1)), note: 'Beat last time: ' + maxR + ' reps' };\n    }"
if old in s:s=s.replace(old,new)
p.write_text(s)
p=Path('test/feature-audit-browser.html');s=p.read_text()
anchor=" out.dataset.status='complete';out.textContent=JSON.stringify(rows);"
if 'Award ledger survives weight changes' not in s:
 extra=""" await test('Award ledger survives weight changes, reload and backup restore',async()=>{
  await boot();var b=ex('Barbell Bench Press');
  await boot({settings:{lifter:{sex:'MALE',exp:'NOVICE',bw:200,heightIn:72}},workouts:[work(101,[{w:180,r:5,done:true}],b.id)]});
  tab('records');assert(stored().earnedAchievements.includes('Bodyweight Bench'),'Initial qualifying badge not banked');
  input('#bwIn','220');action('bwSave');assert(stored().earnedAchievements.includes('Bodyweight Bench'),'Weight change revoked award');
  var backed=copy(stored());await boot(backed);tab('records');
  assert(D.querySelector('#view .ach').textContent.includes('Bodyweight Bench'),'Earned badge not shown after reload');
  await boot();await importData(backed);assert(stored().earnedAchievements.includes('Bodyweight Bench'),'Restore dropped award ledger');
 });
 await test('Paused AMRAP retains rounds and pause state on reload',async()=>{
  await boot();action('timer');action('tFmt','[data-v="AMRAP"]');action('tGo');action('tRound');action('tRound');action('tPause');
  var saved=copy(stored());assert(saved.timerState.amrap===2&&saved.timerState.paused>0,'Timer state not saved');
  await boot(saved);assert(D.querySelector('[data-a="tPause"]').textContent.includes('Resume'),'Pause lost on reload');
  assert(D.querySelector('[data-a="tRound"]').textContent.includes('(2)'),'Round count lost on reload');
 });
 await test('Restore storage failure preserves previous history',async()=>{
  await boot();var b=ex('Barbell Bench Press');await boot({workouts:[work(103,[{w:100,r:5,done:true}],b.id)]});
  var before=copy(stored()),candidate=copy(before);candidate.settings.name='Incoming backup';
  var method=W.Storage.prototype.setItem;
  W.Storage.prototype.setItem=function(k,v){if(k===KEY&&String(v).includes('Incoming backup'))throw new W.DOMException('Injected quota failure','QuotaExceededError');return method.call(this,k,v);};
  await importData(candidate);W.Storage.prototype.setItem=method;
  assert(stored().workouts[0].id===103&&stored().settings.name===before.settings.name,'Storage failure replaced original state');
 });
"""
 s=s.replace(anchor,extra+anchor)
p.write_text(s)
p=Path('test/integrity.test.js');s=p.read_text()
if 'fixed bodyweight routine' not in s:
 s+="""\ntest('fixed bodyweight routine does not add unrequested reps',()=>{
 const e=seed.exercises.find(e=>e.gear.length===0);const h=Array.from({length:3},()=>({exerciseId:e.id,workoutId:1,start:now-DAY,w:null,reps:10,rpe:8}));
 const p=LH.prescribe(e,h,'HYPERTROPHY',gym,now,null,{sets:3,reps:10});assert(p.sets.every(s=>s.r===10));
});\n"""
 p.write_text(s)
print('Persistence and fixed-target follow-ups applied')
