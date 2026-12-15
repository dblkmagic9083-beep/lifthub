'use strict';
// Adds the Explosive Athlete template through the real UI and confirms existing records survive.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const source=fs.readFileSync(path.join(__dirname,'activity-browser.cjs'),'utf8');
const begin='  const original = await snapshot();',end='\n}\nmain().catch';
if(source.split(begin).length!==2||source.split(end).length!==2)throw new Error('Browser harness changed');
const checks=String.raw`
  const P=require('../programs.js'),seed=require('../seed.js').exercises,name='Explosive Athlete Full Body (3d)';
  const k=P.findIndex(p=>p.name===name);assert.ok(k>=0);
  const fixture=require('./legacy-fixture.cjs')(seed);fixture.active=null;
  await evaluate('localStorage.setItem("lifthub.v1",'+JSON.stringify(JSON.stringify(fixture))+')');await reload();
  const before=await snapshot();
  await click('[data-a="programs"]');await click('[data-a="progOpen"][data-v="'+k+'"]');await click('[data-a="progUse"][data-v="'+k+'"]');
  const after=await snapshot();
  assert.equal(after.routines.length,before.routines.length+3);assert.deepEqual(after.workouts,before.workouts);
  before.routines.forEach(r=>assert.deepEqual(after.routines.find(x=>x.id===r.id),r));
  P[k].days.forEach(d=>{const r=after.routines.find(x=>x.name===name+': '+d.name);assert.ok(r,d.name);
    assert.deepEqual(r.items.map(i=>[seed.find(e=>e.id===i.exId).name,i.sets,i.reps,i.note]),d.items.map(i=>[i.ex,i.sets,i.reps,i.note]));});
  const r1=after.routines.find(x=>x.name===name+': '+P[k].days[0].name);
  await click('[data-a="rLoad"][data-v="'+r1.id+'"]');
  const plan=(await snapshot()).plan;assert.equal(plan.items.length,P[k].days[0].items.length);
  assert.equal(failures.length,0,JSON.stringify(failures));
  console.log('PASS: Explosive Athlete adds 3 complete routines, loads a plan and preserves existing records');
`;
const filename=path.join(__dirname,'.programs-runtime.cjs'),runner=new Module(filename,module);
runner.filename=filename;runner.paths=Module._nodeModulePaths(__dirname);
runner._compile(source.slice(0,source.indexOf(begin))+checks+source.slice(source.indexOf(end)),filename);
