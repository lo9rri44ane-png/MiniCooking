import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../assets/scripts/features/merge/MergeRules.ts';
const {initial,move,produce,deliver,claim,acknowledge,parse,regen,orders,ready,sell}=rules;
test('frozen target accepts matching input even when the board is full, thaws its own slot permanently',()=>{
 const s=initial(0);
 assert.equal(s.cells.filter(c=>c.unlock===1).length,32);
 for(const c of s.cells)if(!c.item)c.item={kind:'bread',tier:1};
 assert.throws(()=>produce(s,24,100,1));assert.equal(s.energy,100);
 assert.throws(()=>move(s,23,22));assert.throws(()=>move(s,30,23));assert.throws(()=>move(s,22,0));
 assert.throws(()=>sell(s,23));assert.throws(()=>sell(s,24));
 const m=move(s,22,23);
 assert.deepEqual(m.cells[23],{item:{kind:'bread',tier:2},ice:false,unlock:1});
 assert.equal(m.cells[22].item,null);assert.equal(s.cells[23].ice,true);
 assert.deepEqual(parse(JSON.stringify(m),0),m);
 const produced=produce(m,24,100,1);assert.equal(produced.cells[22].item.tier,1);
 assert.equal(produced.energy,99);assert.equal(produced.energyAt,100);
 assert.equal(sell(produced,22).cells[22].item,null);
});
test('frozen food cannot be delivered; batch payout survives reload, emits P2 then P3 exactly once',()=>{
 let s=initial(1000);s=deliver(s,0);assert.equal(s.peanuts,2);
 assert.equal(ready(s,0),false);assert.equal(ready(s,1),false);
 s=produce(s,24,1000,1);const id=s.cells.findIndex(c=>c.item?.kind==='bread'&&!c.ice);
 s=move(s,id,23);s=deliver(s,1);assert.equal(s.pending,'reward');assert.equal(s.peanuts,6);
 s=parse(JSON.stringify(s),1000);assert.throws(()=>deliver(s,1));
 s=claim(s);assert.equal(s.level,2);assert.equal(s.pending,'level');assert.equal(s.energy,109);
 assert.equal(s.peanuts,8);assert.throws(()=>claim(s));
 s=acknowledge(parse(JSON.stringify(s),1000));assert.equal(s.pending,null);
 assert.equal(s.cells.filter(c=>c.unlock<=s.level).length,38);
 assert.equal(regen(s,9999999).energy,109);
});
test('production handles elapsed time, cap/overflow, and upgraded tools without clock drift',()=>{
 let s=initial(0);s=move(s,24,25);
 assert.equal(s.cells[25].item.tier,2);assert.equal(s.discovered.oven,2);
 s=produce(s,25,1000,.1);assert.equal(s.energy,99);
 assert.ok(s.cells.some(c=>!c.ice&&c.item?.kind==='bread'&&c.item.tier===2));
 assert.equal(regen(s,120999).energy,99);assert.equal(regen(s,121000).energy,100);
 s={...s,energy:1};assert.equal(regen(s,250000).energyAt,241000);
 assert.throws(()=>parse('{broken',0));assert.throws(()=>parse('null',0));assert.deepEqual(parse('',0),initial(0));
});
test('five starting batches are costed from base ingredients',()=>{
 assert.deepEqual([1,2,3,4,5].map(level=>orders(level).flatMap(o=>o.needs).reduce((n,i)=>n+2**(i.tier-1),0)),[3,8,16,24,36]);
});
