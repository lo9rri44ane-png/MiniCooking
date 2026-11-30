import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Harvest,contactAt} from '../assets/scripts/features/harvest/Harvest.ts';
import {Transport,pixelField,beltSpeed} from '../assets/scripts/features/harvest/HarvestTransport.ts';
const patterns=JSON.parse(await readFile(new URL('../assets/resources/art/latest/harvest/butterfly/pixel-fields.json',import.meta.url)));

for(const pattern of patterns)test('wide sweep and bulk conveyor clear '+pattern.name,()=>{
 const level=pixelField(pattern),g=new Harvest(level),belt=new Transport(g,level.capacity);
 let delivered=0;
 const step=()=>belt.step(.04,()=>{delivered++;});
 for(let k=1;k<level.route.length;k++){
  const a=level.route[k-1],b=level.route[k];
  const contacts=level.plants.map((p,i)=>({i,t:g.plants[i].picked?Infinity:contactAt(a.x,a.y,b.x,b.y,p.x,p.y,level.pickupRadius)})).filter(v=>Number.isFinite(v.t)).sort((x,y)=>x.t-y.t);
  for(const {i} of contacts){belt.collect(i);for(let t=0;t<2;t++)step();assert.notEqual(g.status,'lost');}
 }
 for(let t=0;t<2000&&g.status==='playing';t++)step();
 assert.equal(g.status,'won');assert.equal(delivered,level.plants.length);assert.equal(belt.pieces.length,0);
});
test('bulk intake counts once and stops at capacity before delivery',()=>{
 const level=pixelField(patterns[0]),g=new Harvest(level),belt=new Transport(g,180);
 for(let i=0;i<179;i++){belt.collect(i);belt.collect(i);}
 assert.equal(g.status,'playing');assert.equal(belt.pieces.length,179);
 belt.collect(179);assert.equal(g.status,'lost');assert.equal(belt.collect(180),undefined);
});

test('the very last pickup doubles circulation without skipping its entry flight',()=>{
 const g=new Harvest({plants:[{x:0,y:0,color:'B'},{x:4,y:5,color:'B'}],queue:[{color:'B',size:2}]}),belt=new Transport(g,10);
 const first=belt.collect(0);first.age=first.entry;
 belt.step(.04,()=>{},()=>false);assert.equal(first.distance,.04*beltSpeed);
 const last=belt.collect(1),start=first.distance,entry=last.distance;
 belt.step(.04,()=>{},()=>false);assert.ok(Math.abs(first.distance-start-.08*beltSpeed)<1e-7);
 assert.equal(last.distance,entry);assert.equal(g.status,'playing');
});
