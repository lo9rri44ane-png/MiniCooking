import test from 'node:test';import assert from 'node:assert/strict';
import {Harvest} from '../assets/scripts/features/harvest/Harvest';
import {Transport} from '../assets/scripts/features/harvest/HarvestTransport';
test('bubble supply keeps every original and newly fired food matched to exact jar totals',()=>{
 const g=new Harvest({plants:[],queue:[],lanes:[0,1,2].map(c=>[{color:'YRBGOW'[c],size:3},{color:'YRBGOW'[c],size:2}])});
 const t=new Transport(g,180);for(const c of [0,0,1,2,2,2])g.reserveSupply(c);
 const counts=[7,6,8];for(let c=0;c<3;c++)for(let k=0;k<counts[c];k++){const id=g.plants.length;g.plants.push({x:0,y:0,color:c,picked:false});assert.ok(t.collect(id));}
 let n=0,full=0;for(let i=0;i<3000&&g.status==='playing';i++)t.step(.02,(_p,_s,d)=>{n++;if(d.full)full++});
 assert.equal(g.status,'won');assert.equal(n,21);assert.equal(full,6);assert.equal(t.pieces.length,0);assert.ok(g.jars.every(j=>j.color===-1));
});

test('custom entry retains drop x and live board completion prevents premature fast-forward',()=>{
 const g=new Harvest({plants:[{x:0,y:0,color:'Y'}],queue:[],lanes:[[{color:'Y',size:1}],[],[]]});let complete=false;const t=new Transport(g,180,()=>complete),p=t.collect(0,-123);assert.equal(p.x,-123);assert.equal(t.speedMultiplier,1);assert.equal(p.entry,0);for(let i=0;i<500;i++)t.step(.02,()=>{});assert.equal(g.status,'playing');complete=true;t.step(.02,()=>{});assert.equal(g.status,'won');assert.equal(t.speedMultiplier,2);
});
