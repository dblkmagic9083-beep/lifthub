/* Versioned safety preferences and pre-write legacy backup validation. No diagnosis. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./seed.js'):root.LH_SEED);if(typeof module==='object'&&module.exports)module.exports=api;else root.LH_SAFETY=api;})(globalThis,function(seed){
'use strict';
const knownExercises=new Set(seed.exercises.map(e=>e.id));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function check(ok,label){if(!ok)throw new Error('Invalid backup/state: '+label);}
function obj(x,p){check(x&&typeof x==='object'&&!Array.isArray(x),p+' must be an object');}
function arr(x,p){check(Array.isArray(x)&&x.length<=100000,p+' must be an array');}
function num(x,p,min=0,max=Number.MAX_SAFE_INTEGER,integer=false){check(typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max&&(!integer||Number.isSafeInteger(x)),p+' must be a finite '+(integer?'whole ':'')+'number');}
function str(x,p){check(typeof x==='string'&&x.length<=100000,p+' must be text');}
function opt(o,k,f){if(own(o,k)&&o[k]!=null)f(o[k],k);}
function bool(x,p){check(typeof x==='boolean',p+' must be boolean');}
function id(x,p){num(x,p,1,Number.MAX_SAFE_INTEGER,true);}
function unique(xs,f,p){check(new Set(xs.map(f)).size===xs.length,'duplicate '+p);}
function date(x,p){str(x,p);check(/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x,p+' must be YYYY-MM-DD');}
function enumeration(xs){return (v,p)=>check(xs.includes(v),p+' is unsupported');}
function set(s){obj(s,'set');opt(s,'w',num);opt(s,'r',(v,p)=>num(v,p,0,1000000,true));opt(s,'rpe',(v,p)=>num(v,p,1,10));opt(s,'done',bool);opt(s,'warm',bool);}
function item(i,planned=false){obj(i,'workout item');id(i.exId,'exercise ID');check(knownExercises.has(i.exId),'unknown exercise ID');arr(i.sets,'sets');if(planned)check(i.sets.length>0,'plan item has no sets');i.sets.forEach(set);opt(i,'rest',num);opt(i,'note',str);opt(i,'ss',(v,p)=>num(v,p,0,100000,true));}
function workout(w){obj(w,'workout');id(w.id,'workout ID');num(w.start,'workout start',1);opt(w,'end',(v,p)=>num(v,p,w.start));opt(w,'note',str);arr(w.items,'workout items');w.items.forEach(i=>item(i));}
function policy(s){const p=s.settings.safety;if(p==null)return {version:1,hold:s.settings.hybridProfile?.readiness==='PAIN',estimates:false};obj(p,'safety');check(p.version===1,'unsupported safety version');bool(p.hold,'safety hold');bool(p.estimates,'load estimate preference');return p;}
function held(s){return policy(s).hold||s.settings.hybridProfile?.readiness==='PAIN';}
function update(s,changes){const next=Object.assign({},s,{settings:Object.assign({},s.settings,{safety:Object.assign({},policy(s),changes)})});policy(next);return next;}
function validate(s){
 obj(s,'state');obj(s.settings,'settings');arr(s.workouts,'workouts');s.workouts.forEach(workout);unique(s.workouts,w=>w.id,'workout IDs');
 opt(s,'v',(v,p)=>check(v===1,p+' is unsupported'));
 if(s.active!=null){workout(s.active);check(!s.workouts.some(w=>w.id===s.active.id),'active workout already saved');}
 if(s.plan!=null){obj(s.plan,'plan');arr(s.plan.items,'plan items');s.plan.items.forEach(i=>item(i,true));opt(s.plan,'minutes',num);opt(s.plan,'dayName',str);opt(s.plan,'locked',bool);opt(s.plan,'splitDay',(v,p)=>num(v,p,-1,100000,true));opt(s.plan,'goal',enumeration(['STRENGTH','HYPERTROPHY','GENERAL','CONDITIONING']));}
 const st=s.settings;
 opt(st,'goal',enumeration(['STRENGTH','HYPERTROPHY','GENERAL','CONDITIONING']));opt(st,'split',enumeration(['AUTO','FULL_BODY','UPPER_LOWER','PPL']));
 for(const k of ['minutes','dbMax','kbMax','bar','cycleStart','splitDay'])opt(st,k,num);
 for(const k of ['name','rankStyle'])opt(st,k,str);opt(st,'autoDeload',bool);
 if(own(st,'gear')){arr(st.gear,'gear');st.gear.forEach(g=>str(g,'gear item'));}
 if(own(st,'lifter')){obj(st.lifter,'lifter');opt(st.lifter,'sex',enumeration(['MALE','FEMALE']));opt(st.lifter,'exp',enumeration(['BEGINNER','NOVICE','INTERMEDIATE','ADVANCED']));opt(st.lifter,'bw',(v,p)=>num(v,p,70,500));opt(st.lifter,'heightIn',num);}
 policy(s);
 for(const key of ['routines','measures','weighIns'])if(own(s,key))arr(s[key],key);
 (s.routines||[]).forEach(r=>{obj(r,'routine');id(r.id,'routine ID');str(r.name,'routine name');arr(r.items,'routine items');r.items.forEach(i=>{obj(i,'routine item');id(i.exId,'exercise ID');check(knownExercises.has(i.exId),'unknown exercise ID');opt(i,'sets',(v,p)=>num(v,p,0,1000,true));opt(i,'reps',(v,p)=>num(v,p,0,1000000,true));opt(i,'note',str);});});
 unique(s.routines||[],r=>r.id,'routine IDs');
 (s.measures||[]).forEach(m=>{obj(m,'measurement');date(m.day,'measurement day');str(m.kind,'measurement kind');num(m.v,'measurement value',0);});
 (s.weighIns||[]).forEach(w=>{obj(w,'weigh-in');date(w.day,'weigh-in day');num(w.lb,'body weight',0);});
 for(const key of ['notes','locks','swapOuts'])if(own(s,key)){obj(s[key],key);Object.entries(s[key]).forEach(([k,v])=>{check(!['__proto__','constructor','prototype'].includes(k),'unsafe map key');if(key==='notes')str(v,'setup note');if(key==='swapOuts')num(v,'skip count',0,Number.MAX_SAFE_INTEGER,true);if(key==='locks'){arr(v,'locked exercises');v.forEach(x=>id(x,'locked exercise ID'));}});}
 opt(s,'lastBackup',num);opt(s,'restEnd',num);return s;
}
return Object.freeze({validate,policy,held,update});
});
