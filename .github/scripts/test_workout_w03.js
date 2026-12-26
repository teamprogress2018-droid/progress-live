#!/usr/bin/env node
'use strict';
// W03 pure contract and transaction adapter checks, no network/credentials.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../../10-client-app.js'),'utf8');
const start=src.indexOf('const CW_W03_FIELDS='),end=src.indexOf('async function cwPersist(cw,status)',start);assert.ok(start>0&&end>start);
const c={console,Map,Set,JSON,Object,Array,Number,String,Date,Math,cwCopy:v=>JSON.parse(JSON.stringify(v)),clientTenantError:code=>Object.assign(Error(code),{code}),requireClientTenantSession:()=>{},exerciseSetVolumeKg:es=>es.reduce((n,e)=>n+e.sets.filter(s=>s.done).reduce((a,s)=>a+Number(s.kg)*Number(s.reps),0),0)};c.window=c;vm.createContext(c);vm.runInContext(src.slice(start,end),c);
const set=(n,reps,kg=20)=>({setNo:n,kind:'work',kg:String(kg),reps:String(reps),rir:'',rirReported:false,confirmed:true});
const clone=v=>JSON.parse(JSON.stringify(v));
const base={id:'s_test',trainerId:'trainer',clientId:'client',source:'client',planId:'p1',dayIdx:0,date:'2026-12-26',time:'10:00',type:'A',createdAt:'2026-12-26T09:00:00Z',startedAt:'2026-12-26T09:00:00Z',planSnapshot:{exercises:[]},status:'in_progress',exercises:[{name:'Przysiad',sets:[set(1,10)],plannedSets:[set(1,10),set(2,10),set(3,10)]},{name:'Wiosłowanie',sets:[],plannedSets:[set(1,10,18),set(2,10,18)]}],issues:[],feedback:0,difficulty:0,note:'',duration:1,volume:200,confirmedSets:1,updatedAt:'2026-12-26T09:01:00Z'};
const pick=(a,b)=>{let r=clone(base);r.exercises[0].sets=a;r.exercises[1].sets=b||[];r.confirmedSets=a.length+(b||[]).length;return r};
let count=0;const check=(n,fn)=>{fn();count++;console.log('PASS '+n);};
check('same device writes edits and deliberate undo',()=>{const l=pick([set(1,11)]);assert.equal(c.cwW03Resolve(base,l,clone(base)).exercises[0].sets[0].reps,'11');const u=pick([]);assert.equal(c.cwW03Resolve(base,u,clone(base)).exercises[0].sets.length,0);});
check('stale device does not overwrite server',()=>{const r=pick([set(1,10),set(2,8),set(3,8)]);assert.equal(c.cwW03Resolve(base,clone(base),r),r);});
check('same set different values conflict retains both exact records',()=>{const l=pick([set(1,10),set(2,9)]),r=pick([set(1,10),set(2,8),set(3,8)]);assert.throws(()=>c.cwW03Resolve(base,l,r),e=>e.code==='client-workout-conflict'&&e.remote.exercises[0].sets[1].reps==='8');assert.equal(l.exercises[0].sets[1].reps,'9');assert.equal(r.exercises[0].sets.length,3);});
check('independent added series merged by exact set identity, no duplicate',()=>{const l=pick([set(1,10),set(2,9)]),r=pick([set(1,10)],[set(1,7,18)]);const n=c.cwW03Resolve(base,l,r);assert.equal(n.confirmedSets,3);assert.equal(n.volume,506);assert.equal(n.exercises[0].sets[1].reps,'9');assert.equal(n.exercises[1].sets[0].reps,'7');});
check('concurrent non-overlapping edits within same exercise merge',()=>{const b=pick([set(1,10),set(2,9)]),l=pick([set(1,11),set(2,9)]),r=pick([set(1,10),set(2,8)]);const n=c.cwW03Resolve(b,l,r);assert.equal(JSON.stringify(n.exercises[0].sets.map(s=>s.reps)),JSON.stringify(['11','8']));});
check('undo versus edit same confirmed set conflicts',()=>{const l=pick([]),r=pick([set(1,12)]);assert.throws(()=>c.cwW03Resolve(base,l,r),e=>e.code==='client-workout-conflict');});
check('swap versus set add never mixes exercise identities',()=>{const l=pick([set(1,10),set(2,9)]),r=pick([set(1,10)]);r.exercises[0].name='Goblet';assert.throws(()=>c.cwW03Resolve(base,l,r),e=>e.code==='client-workout-conflict');});
check('stale completion cannot downgrade a finished session',()=>{const r=clone(base);r.status='completed';r.completedAt='2026-12-26T09:10:00Z';assert.equal(c.cwW03Resolve(base,clone(base),r).status,'completed');const l=pick([set(1,10),set(2,9)]);assert.throws(()=>c.cwW03Resolve(base,l,r),e=>e.code==='client-workout-conflict');});
check('legacy unknown baseline refuses conflicting data, exact recovery allowed',()=>{const r=pick([set(1,10),set(2,8)]);assert.throws(()=>c.cwW03Resolve(null,base,r),e=>e.code==='client-workout-conflict');assert.equal(c.cwW03Resolve(null,clone(r),r),r);});
check('foreign identity and deleted remote never overwritten',()=>{assert.throws(()=>c.cwW03Resolve(base,base,{...base,clientId:'other'}),e=>e.code==='client-write-conflict');assert.throws(()=>c.cwW03Resolve(base,base,null),e=>e.code==='client-workout-conflict');});
check('no guessing when repeated series identity is ambiguous',()=>{const b=pick([set(1,10),set(1,9)]),l=pick([set(1,10),set(1,8)]),r=pick([set(1,11),set(1,9)]);assert.throws(()=>c.cwW03Resolve(b,l,r),e=>e.code==='client-workout-conflict');});
(async()=>{
 c._db={fixture:'txn'};c._doc=(_db,col,id)=>({col,id});let writes=0,attempt=0,remote=clone(base);
 // SDK transaction callback retried after another device changes the record between read and commit.
 c._runTransaction=async(_db,fn)=>{for(let i=0;i<2;i++){let staged;attempt++;const result=await fn({get:async()=>({exists:()=>true,data:()=>clone(remote)}),set:(_r,o)=>{staged=o}});if(i===0){remote=pick([set(1,10),set(2,8)]);continue;}if(staged){remote=staged;writes++;}return result;}};
 const l=pick([set(1,10),set(2,9)]);await assert.rejects(c.cwW03Write({_w03Base:base},l,{}),e=>e.code==='client-workout-conflict');assert.equal(attempt,2);assert.equal(writes,0);assert.equal(remote.exercises[0].sets[1].reps,'8');console.log('PASS transaction retry detects newer overlapping change');count++;
 c._runTransaction=async(_db,fn)=>{let staged;const result=await fn({get:async()=>({exists:()=>true,data:()=>clone(remote)}),set:(_r,o)=>{staged=o}});if(staged){remote=staged;writes++;}return result;};
 const l2=pick([set(1,10)],[set(1,7,18)]);const saved=await c.cwW03Write({_w03Base:base},l2,{});assert.equal(saved.confirmedSets,3);assert.equal(writes,1);console.log('PASS atomic write merges independent sets on current remote');count++;
 let fallback=0;c.clientConfirmWrite=async()=>{fallback++;return base;};c.SE=[];c._runTransaction=async(_db,fn)=>fn({get:async()=>{throw Object.assign(Error('permission denied'),{code:'permission-denied'});}});
 await assert.rejects(c.cwW03Write({_w03Base:base},base,{}));assert.equal(fallback,0);
 const created=await c.cwW03Write({_w03Fresh:true},base,{});assert.equal(created.id,base.id);assert.equal(fallback,1);console.log('PASS existing denied transaction cannot fall back to blind write; initial unique ID creation only');count++;
 console.log('PASS total: '+count);
})().catch(e=>{console.error(e);process.exitCode=1;});
