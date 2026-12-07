import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSocial,socialSchedule,visitWindow,readSocial} from '../assets/scripts/features/kitchen/HomeSocialRules.ts';
import {initial,offerTask,giveTask,parse,taskSlot} from '../assets/scripts/features/merge/MergeRules.ts';

test('calendar schedule delivers once and a knock expires exactly at two minutes, including across re-entry',()=>{
 let s=socialSchedule(freshSocial(),1,480,0);assert.equal(s.letters.length,1);assert.equal(s.visit,null);
 s=socialSchedule(s,1,600,60000);assert.equal(s.visit.until,60000+visitWindow);
 assert.equal(socialSchedule(s,1,839,179999),s);
 s=socialSchedule(readSocial(JSON.stringify(s)),1,840,180000);
 assert.equal(s.visit,null);assert.equal(s.letters.filter(l=>l.kind==='missed').length,1);
 assert.equal(socialSchedule(s,1,841,180500),s);
 const late=socialSchedule(freshSocial(),3,625,999999);
 assert.equal(late.visit.npc,'bear');assert.equal(late.visit.until,999999+visitWindow-12500);
 assert.equal(late.letters.filter(l=>l.kind==='missed').length,1);
 assert.throws(()=>readSocial('null'));
});
test('accepted dialogue survives deadline and reload without missed letter',()=>{
 let s=socialSchedule(freshSocial(),1,600,100);
 s={...s,visit:{...s.visit,line:0}};
 s=socialSchedule(readSocial(JSON.stringify(s)),1,900,200000);
 assert.equal(s.visit.line,0);assert.equal(s.letters.some(l=>l.kind==='missed'),false);
});
test('睡到次日早晨后，未应门的邻居留下可补领的一封来信',()=>{
 const knocking=socialSchedule(freshSocial(),1,620,1000);
 const tomorrow=socialSchedule(knocking,2,480,1050);
 assert.equal(tomorrow.visit,null);
 assert.deepEqual(tomorrow.letters.filter(l=>l.kind==='missed'),[{day:1,kind:'missed',npc:'rabbit',read:false}]);
 assert.equal(socialSchedule(tomorrow,2,481,1550),tomorrow);
});
test('neighbor commissions respect discovery, progression and tools; settlement is separate, persisted and once only',()=>{
 const base=initial(0);assert.equal(offerTask(base,1,'berry'),base);
 const s={...base,level:2};
 const order=offerTask(s,1,'berry');assert.equal(order.task.item.tier,1);assert.equal(taskSlot(order),30);
 assert.equal(offerTask(order,3,'bread'),order);
 const paid=parse(JSON.stringify(giveTask(order)),0);
 assert.equal(paid.cells[30].item,null);assert.equal(paid.peanuts,3);assert.deepEqual(paid.done,[]);assert.equal(paid.level,2);
 assert.throws(()=>giveTask(paid));assert.equal(offerTask(paid,3,'bread'),paid);
 const later={...paid,level:4};assert.equal(offerTask(later,1,'berry'),later);
 assert.equal(offerTask(later,3,'bread').task.item.tier,1);
 assert.equal(offerTask({...later,discovered:{...later.discovered,bread:4}},3,'bread').task.item.tier,2);
});
