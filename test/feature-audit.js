'use strict';
// Audit assertions against unchanged production code. Failures are findings, not fixes.
const fs = require('fs'), assert = require('assert/strict');
const LH = require('../logic.js'), seed = require('../seed.js');
require('../progression.js').enhance(LH);
require('../integrity.js').install(LH, seed.exercises);
const DAY = 86400000, now = new Date(2026, 11, 11, 12).getTime();
const gym = { gear: seed.gear.map(g => g.key), dbMax: 0, kbMax: 0 };
const lifter = { sex: 'MALE', exp: 'NOVICE', bw: 200 };
const byId = Object.fromEntries(seed.exercises.map(e => [e.id, e]));
const bench = seed.exercises.find(e => e.name === 'Barbell Bench Press');
const curl = seed.exercises.find(e => e.gear.includes('dumbbells') && !e.compound && e.pattern === 'curl');
const rows = [];
function check(name, fn) { try { const detail = fn(); rows.push({name, status:'PASS', detail:detail || ''}); } catch(e) { rows.push({name, status:'FAIL', detail:e.message}); } }
function history(e, weight, reps, n, start=now-2*DAY) { return Array.from({length:n},(_,i)=>({workoutId:1,start,exerciseId:e.id,name:e.name,muscle:e.muscle,secondary:e.secondary,w:weight,reps,rpe:8,setNumber:i+1})); }
check('All routine/program paths use smart progression', () => {
  const h = history(curl,10,15,3), target=[{sets:3,reps:15}];
  const direct = LH.fromExercises([curl],h,'HYPERTROPHY',gym,now,lifter,target);
  const routine = LH.routinePlan([curl],h,'HYPERTROPHY',gym,now,lifter,target,1,byId);
  assert.equal(routine.items[0].sets[0].w,direct.items[0].sets[0].w,'Saved routine proposes '+routine.items[0].sets[0].w+' lb; guarded path proposes '+direct.items[0].sets[0].w+' lb from 10 lb');
});
check('Direct small-load progression blocks a 50 percent increase', () => {
  const p=LH.prescribe(curl,history(curl,10,15,3),'HYPERTROPHY',gym,now,lifter);
  assert.equal(p.sets[0].w,10); return JSON.stringify(p.sets[0]);
});
check('Fixed program retains five sets of five in every cycle week', () => {
  for(let week=1;week<=5;week++) {
    const p=LH.routinePlan([bench],[],'HYPERTROPHY',gym,now,lifter,[{sets:5,reps:5}],week,byId);
    assert.equal(p.items[0].sets.length,5); assert(p.items[0].sets.every(s=>s.r===5));
  }
});
check('Planner does not exceed its weekly 20-set ceiling', () => {
  const h=history(bench,100,8,19,LH.weekStart(now)+3600000);
  const p=LH.generate([bench],h,'HYPERTROPHY',45,gym,now,7,{},lifter);
  const added=p.items.reduce((n,i)=>n+i.sets.length,0);
  assert(19+added<=20,'19 existing Chest sets + '+added+' prescribed = '+(19+added));
});
check('Final split plans obey primary-muscle session caps', () => {
  const failures=[];
  for(const key of ['AUTO','FULL_BODY','UPPER_LOWER','PPL']) {
    const days=LH.SPLITS[key].days.length || 1;
    for(let di=0;di<days;di++) for(let week=1;week<=5;week++) for(let seedNo=1;seedNo<=12;seedNo++) {
      const day=LH.splitDay(key,di), cap=!day||day.muscles.length>=7?5:8;
      const p=LH.generate(seed.exercises,[],'HYPERTROPHY',90,gym,now,seedNo,{},lifter,day,di);
      LH.applyCycle(p,week,byId);
      const sets={}; p.items.forEach(i=>{const m=byId[i.exId].muscle;sets[m]=(sets[m]||0)+i.sets.length;});
      for(const [m,n] of Object.entries(sets)) if(n>cap) failures.push({split:key,day:di,week,seed:seedNo,muscle:m,sets:n,cap});
    }
  }
  assert(!failures.length,failures.length+' cap violations; example '+JSON.stringify(failures[0]));
});
check('Displayed duration reflects peak-week added sets', () => {
  const p=LH.generate(seed.exercises,[],'HYPERTROPHY',60,gym,now,1,{},lifter);
  LH.applyCycle(p,3,byId);
  const actual=p.items.reduce((s,i)=>s+i.sets.length*(40+i.rest)/60,0);
  assert(Math.abs(actual-p.minutes)<=1,'Display '+p.minutes+' min versus '+actual.toFixed(1)+' min using the same set/rest formula');
});
check('Routine edit helper retains fixed targets during plan swaps', () => {
  const src=fs.readFileSync('app.js','utf8');
  const body=src.split('function replanItem(')[1].split('\n  function newSets')[0];
  assert(/target|\.sets\s*=|\.reps|\.sets\[/.test(body),'replanItem discards fixed routine targets and calls LH.planned without a target');
});
check('All eight templates reference valid exercises', () => {
  const ps=require('../programs.js'); assert.equal(ps.length,8);
  const names=new Set(seed.exercises.map(e=>e.name));
  for(const p of ps) for(const d of p.days) for(const x of d.items) assert(names.has(x.ex),x.ex);
});
check('161 exercises all have form guidance', () => {
  assert.equal(seed.exercises.length,161);const cues=require('../cues.js');
  for(const e of seed.exercises) assert(cues[e.name],e.name);
});
check('Completed working-set volume excludes warm-ups and unchecked sets', () => {
  assert.equal(LH.volume([{w:45,r:10,done:true,warm:true},{w:100,r:5,done:true},{w:200,r:5,done:false}]),500);
});
check('Generated workouts respect equipment across goals and splits', () => {
  let count=0;
  for(const goal of ['STRENGTH','HYPERTROPHY','GENERAL','CONDITIONING']) for(const key of ['AUTO','FULL_BODY','UPPER_LOWER','PPL']) {
    const a={gear:['dumbbells','flat_bench'],dbMax:40,kbMax:0};
    const p=LH.generate(seed.exercises,[],goal,45,a,now,42,{},lifter,LH.splitDay(key,0),0);
    for(const i of p.items){ assert(byId[i.exId].gear.every(g=>a.gear.includes(g)));for(const s of i.sets)if(s.w!=null)assert(s.w<=40);count++; }
  } return count+' exercise prescriptions checked';
});
check('All four timer formats yield finite positive phases', () => {
  for(const format of ['TABATA','EMOM','AMRAP','INTERVALS']) {
    const ph=LH.phases({format,minutes:12,work:40,rest:20,rounds:10},['A','B']);
    assert(ph.every(p=>Number.isFinite(p.sec)&&p.sec>0));assert.equal(LH.phaseAt(ph,LH.totalSeconds(ph)),null);
  }
});
check('Superset labels and rest-after-last logic', () => {
  const items=[{ss:1},{ss:1},{}];assert.equal(LH.restAfter(items,0),false);assert.equal(LH.restAfter(items,1),true);
  assert.deepEqual(LH.supersetLabels(items),{0:'A1',1:'A2'});
});
check('Hero has 46 tiered achievements and six stages', () => {
  const h=LH.hero([],[],[],{}, {goal:'HYPERTROPHY',rankStyle:'military',bw:200},now);
  assert.equal(h.achievements.length,46);assert.equal(h.level,1);assert.equal(h.xp,0);
  assert.equal(LH.STAGES.length,6);
});
check('Lifetime strength badge stays unlocked after body-weight changes', () => {
  const h=history(bench,180,5,1), ws=[{start:now-2*DAY,vol:900}];
  const earned = LH.hero(h,ws,[],{}, {goal:'HYPERTROPHY',bw:200,sex:'MALE'},now).achievements.filter(a=>a.unlocked).map(a=>a.title);
  const at=weight=>LH.hero(h,ws,[],{}, {goal:'HYPERTROPHY',rankStyle:'military',bw:weight,sex:'MALE',earnedAchievements:earned},now).achievements.find(a=>a.title==='Bodyweight Bench').unlocked;
  assert(at(200),'Fixture should qualify at 200 lb');assert(at(220),'Previously qualifying 210 lb estimated bench re-locks when current body weight becomes 220 lb');
});
check('Stable XP cannot remove earned levels after a training break', () => {
  const mon=LH.weekStart(now), hs=[],ws=[];
  for(let k=1;k<=4;k++) for(let d=1;d<=2;d++){const start=mon-k*7*DAY+d*DAY;const id=k*10+d;hs.push({...history(bench,10,1,1,start)[0],workoutId:id});ws.push({start,vol:10});}
  const a=LH.hero(hs,ws,[],{}, {goal:'HYPERTROPHY',bw:200},now),b=LH.hero(hs,ws,[],{}, {goal:'HYPERTROPHY',bw:200},now+14*DAY);
  assert(b.level>=a.level,'Unchanged workout history falls from level '+a.level+' / '+a.xp+' XP to level '+b.level+' / '+b.xp+' XP when streak ends (existing design)');
});
check('Offline cache includes every runtime script and stylesheet', () => {
  const html=fs.readFileSync('index.html','utf8'), sw=fs.readFileSync('sw.js','utf8');
  const files=[...html.matchAll(/(?:src|href)="([^"?#]+\.(?:js|css))"/g)].map(m=>m[1]);
  for(const f of files){assert(fs.existsSync(f),f);assert(sw.includes("'"+f+"'"),f+' missing from cache');}return files.join(', ');
});
fs.writeFileSync('feature-audit-results.json',JSON.stringify(rows,null,2));
for(const r of rows){const text=r.name+': '+r.status+(r.detail?' | '+r.detail:'');console.log('::notice title=Feature audit::'+text.replace(/%/g,'%25').replace(/\n/g,'%0A').replace(/\r/g,'%0D'));}
console.log(JSON.stringify({passed:rows.filter(r=>r.status==='PASS').length,failed:rows.filter(r=>r.status==='FAIL').length}));
if(rows.some(r=>r.status==='FAIL'))process.exitCode=1;
