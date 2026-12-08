'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const seed = require('../seed.js'), LH = require('../logic.js'), I = require('../integrity.js');
require('../progression.js').enhance(LH); I.install(LH, seed.exercises);
const DAY = 86400000, now = new Date(2026, 11, 11, 12).getTime();
const bench = seed.exercises.find(e => e.name === 'Barbell Bench Press');
const by = Object.fromEntries(seed.exercises.map(e => [e.id, e]));
const gym = {gear: seed.gear.map(g => g.key), dbMax: 0, kbMax: 0};
function defaults() { return {v:1,settings:{name:'Test',goal:'HYPERTROPHY',minutes:60,gear:[],dbMax:0,kbMax:0,bar:45,autoDeload:true,cycleStart:now,lifter:{sex:null,exp:null,heightIn:null,bw:null},split:'AUTO',splitDay:0,rankStyle:'military'},workouts:[],routines:[],active:null,plan:null,notes:{},locks:{},swapOuts:{},measures:[],weighIns:[],earnedAchievements:[],timerState:null}; }
function envelope() { return {app:'lifthub-web',version:1,data:defaults()}; }
function validWorkout() { return {id:1,start:now-DAY,end:now-DAY+60000,items:[{exId:bench.id,rest:90,sets:[{w:100,r:5,done:true}]}]}; }
function restore(e) { return I.backup(e,defaults,seed.exercises); }
test('old version-1 optional fields normalize without touching history',()=>{
 const e=envelope();e.data.workouts=[validWorkout()];delete e.data.routines;delete e.data.measures;delete e.data.weighIns;delete e.data.earnedAchievements;
 const d=restore(e);assert.equal(d.workouts.length,1);assert.deepEqual(d.earnedAchievements,[]);
});
test('missing core state and wrong backup versions reject',()=>{
 for(const x of [{app:'lifthub-web',version:1,data:{settings:{},workouts:[]}}, {...envelope(),version:2}])assert.throws(()=>restore(x));
});
test('nested null exercise lists reject before replacement',()=>{
 const e=envelope();e.data.workouts=[{...validWorkout(),items:null}];assert.throws(()=>restore(e));
});
test('invalid numbers, effort and completion flags reject',()=>{
 for(const patch of [{w:-1},{r:NaN},{r:0},{rpe:11},{done:'true'}]){
  const e=envelope();e.data.workouts=[validWorkout()];Object.assign(e.data.workouts[0].items[0].sets[0],patch);assert.throws(()=>restore(e));
 }
});
test('duplicate workout IDs reject rather than double-award',()=>{const e=envelope();e.data.workouts=[validWorkout(),validWorkout()];assert.throws(()=>restore(e));});
test('unknown exercise references reject',()=>{const e=envelope();e.data.workouts=[validWorkout()];e.data.workouts[0].items[0].exId=-99;assert.throws(()=>restore(e));});
test('all actual lifter experience choices survive a backup roundtrip',()=>{
 LH.EXPERIENCE.forEach(([exp])=>{const e=envelope();e.data.settings.lifter={sex:'MALE',exp,bw:200,heightIn:72};assert.equal(restore(e).settings.lifter.exp,exp);});
});
test('permanent awards roundtrip with backup state',()=>{const e=envelope();e.data.earnedAchievements=['Bodyweight Bench'];assert.deepEqual(restore(e).earnedAchievements,['Bodyweight Bench']);});
test('names remain unique case-insensitively and within 60 characters',()=>{
 assert.equal(I.uniqueName('Bench',[{id:1,name:'bench'}],null,false),'Bench (2)');
 assert.equal(I.uniqueName('Bench',[{id:1,name:'Bench'}],1,false),'Bench');
 assert.equal(I.uniqueName('Bench',[{id:1,name:'Bench'}],null,true),'Bench');
 assert.equal(I.uniqueName('x'.repeat(60),[{id:1,name:'x'.repeat(60)}],null,false).length,60);
});
test('helper-muscle fractional credit is included in final constraints',()=>{
 const p={items:[{exId:bench.id,rest:90,note:'',sets:Array.from({length:4},()=>({w:100,r:8}))}],_limits:{weekly:{Triceps:19.5},cap:8}};
 const result=I.finish(p,by);assert.equal(result.items[0].sets.length,1);
});
test('repeated cycle application does not duplicate peak-week sets',()=>{
 const p=LH.fromExercises([bench],[],'HYPERTROPHY',gym,now,null);
 LH.applyCycle(p,3,by);const once=JSON.stringify(p.items);LH.applyCycle(p,3,by);assert.equal(JSON.stringify(p.items),once);
});
test('fixed program overrides remain explicit even over auto-plan caps',()=>{
 const p=LH.routinePlan([bench],[],'HYPERTROPHY',gym,now,null,[{sets:10,reps:5,note:'Manual'}],3,by);
 assert.equal(p.items[0].sets.length,10);assert(p.items[0].sets.every(s=>s.r===5));
});
test('timer backup retains paused clock and counted rounds',()=>{
 const t={stage:'run',format:'AMRAP',work:40,rest:20,rounds:10,minutes:12,amrap:3,ex:[bench.id],res:{},start:now-5000,paused:now-1000,pausedTotal:500,ph:[{label:'Run',sec:720,work:true,ex:0,round:1}]};
 const out=I.validateTimer(t,seed.exercises);assert.equal(out.amrap,3);assert.equal(out.pausedTotal,500);assert.equal(out.paused,t.paused);
 const e=envelope();e.data.timerState=t;assert.deepEqual(restore(e).timerState,t);
});
test('timer invalid clocks and exercise IDs reject',()=>{
 assert.throws(()=>I.validateTimer({stage:'run',format:'AMRAP',ex:[-1]},seed.exercises));
});

test('fixed bodyweight routine does not add unrequested reps',()=>{
 const e=seed.exercises.find(e=>e.gear.length===0);const h=Array.from({length:3},()=>({exerciseId:e.id,workoutId:1,start:now-DAY,w:null,reps:10,rpe:8}));
 const p=LH.prescribe(e,h,'HYPERTROPHY',gym,now,null,{sets:3,reps:10});assert(p.sets.every(s=>s.r===10));
});
