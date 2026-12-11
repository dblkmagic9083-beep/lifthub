'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const Safety=require('../safety.js'), Session=require('../activity-session.js');
const Seed=require('../seed.js');
const fixture=()=>require('./legacy-fixture.cjs')(Seed.exercises);

test('valid legacy and new backups preserve every original field',()=>{
 const s=fixture(),before=JSON.stringify(s);
 for(const version of [1,2,3,4]) { const restored=Session.restore(JSON.stringify({app:'lifthub-web',version,data:s}));for(const k of Object.keys(s))assert.deepEqual(restored[k],s[k],k); }
 assert.equal(JSON.stringify(s),before);
 assert.equal(JSON.parse(Session.backup(s)).version,4);
});
const invalid={
 'missing workout items':s=>{s.workouts=[{}];},
 'non-array workout items':s=>{s.workouts[0].items={};},
 'non-object set':s=>{s.workouts[0].items[0].sets=[null];},
 'string repetition':s=>{s.workouts[0].items[0].sets[0].r='500';},
 'fractional repetition':s=>{s.workouts[0].items[0].sets[0].r=3.5;},
 'negative load':s=>{s.workouts[0].items[0].sets[0].w=-10;},
 'invalid effort':s=>{s.workouts[0].items[0].sets[0].rpe=11;},
 'string completed flag':s=>{s.workouts[0].items[0].sets[0].done='true';},
 'duplicate workout ID':s=>{s.workouts.push(structuredClone(s.workouts[0]));},
 'active ID already saved':s=>{s.active.id=s.workouts[0].id;},
 'invalid routine items':s=>{s.routines[0].items={};},
 'invalid routine target':s=>{s.routines[0].items[0].sets='5';},
 'invalid setting type':s=>{s.settings.autoDeload='false';},
 'invalid goal':s=>{s.settings.goal='made-up';},
 'invalid profile enum':s=>{s.settings.lifter.sex='invalid';},
 'bad lock values':s=>{s.locks.bad=[null];},
 'invalid date':s=>{s.weighIns[0].day='2026-02-31';},
 'invalid safety version':s=>{s.settings.safety={version:99,hold:false,estimates:false};},
 'invalid safety flag':s=>{s.settings.safety={version:1,hold:'false',estimates:false};},
 'negative duration':s=>{s.workouts[0].end=s.workouts[0].start-1;}
};
for(const [name,mutate]of Object.entries(invalid))test('rejects '+name+' before a persistence write',()=>{
 const original=JSON.stringify(fixture()),incoming=fixture();mutate(incoming);let raw=original,writes=0;
 const storage={getItem:()=>raw,setItem:(k,v)=>{writes++;raw=v;}};
 assert.throws(()=>{const d=Session.restore(JSON.stringify({app:'lifthub-web',version:4,data:incoming}));Session.persist(storage,'lifthub.v1',raw,d);});
 assert.equal(writes,0);assert.equal(raw,original);
});
test('finite numeric checks reject Infinity and NaN in memory',()=>{
 for(const value of [Infinity,NaN]){const s=fixture();s.workouts[0].items[0].sets[0].w=value;assert.throws(()=>Safety.validate(s));}
});
test('legacy pain is held even when its date expired or hybrid is disabled',()=>{
 const s=fixture();s.settings.hybridProfile={readiness:'PAIN',enabled:false,checkinDay:1};assert.equal(Safety.held(s),true);
});
test('explicit latched hold survives a normal check-in and mode change',()=>{
 let s=Safety.update(fixture(),{hold:true});s.settings.hybridProfile={readiness:'NORMAL',enabled:false,checkinDay:999};assert.equal(Safety.held(s),true);
 assert.equal(Safety.held(Safety.update(s,{hold:false})),false);
});
test('estimates default to off and require explicit preference',()=>{
 const s=fixture();assert.equal(Safety.policy(s).estimates,false);const next=Safety.update(s,{estimates:true});assert.equal(Safety.policy(next).estimates,true);assert.equal(s.settings.safety,undefined);
});
test('unreported effort is not changed by a round trip',()=>{
 const s=fixture();s.workouts[0].items[0].sets[1].rpe=null;const d=Session.restore(Session.backup(s));assert.equal(d.workouts[0].items[0].sets[1].rpe,null);
});
test('unknown extension fields are retained rather than removed',()=>{
 const s=fixture();s.futureMetadata={keep:'yes'};assert.deepEqual(Session.restore(Session.backup(s)).futureMetadata,s.futureMetadata);
});

test('rejects references absent from the exercise library',()=>{const s=fixture();s.workouts[0].items[0].exId=987654321;assert.throws(()=>Session.restore(Session.backup(s)));});
test('rejects null required settings objects before replacing data',()=>{for(const key of ['gear','lifter']){const s=fixture();s.settings[key]=null;assert.throws(()=>Session.backup(s));}});
test('rejects unrenderable empty planned-set lists',()=>{const s=fixture();s.plan={items:[{exId:Seed.exercises[0].id,sets:[]}]};assert.throws(()=>Session.backup(s));});
