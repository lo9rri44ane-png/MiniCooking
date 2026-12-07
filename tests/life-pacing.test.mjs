import assert from 'node:assert/strict';
import test from 'node:test';
import {newWeek,wakingDay} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {available,homeLessons,offeredAtHome} from '../assets/scripts/features/kitchen/LifeGuideRules.ts';
import {initial} from '../assets/scripts/features/merge/MergeRules.ts';
import {openMailboxSchedule,readSocial} from '../assets/scripts/features/kitchen/HomeSocialRules.ts';

test('即使多条条件一起满足，主页也只增加一个未学入口，已经学过的入口保留',()=>{
 const state=initial(0);state.week={...newWeek(),choices:[0,1,0,1],dinner:4,guides:[]};
 const shown=()=>homeLessons.filter(k=>offeredAtHome(state,k,4));
 let count=0;
 for(;;){
  const next=shown().filter(k=>!state.week.guides.includes(k));
  if(!next.length)break;
  assert.equal(next.length,1);state.week.guides.push(next[0]);count++;
  assert.ok(state.week.guides.every(k=>shown().includes(k)));
 }
 assert.equal(count,10);assert.ok(available(state,'shifts'));assert.ok(available(state,'career'));
});
test('漏过第一天仍有挣钱买菜的入口，凌晨入睡不会跳过新一天',()=>{
 const state=initial(0);state.week={...newWeek(),choices:[0]};state.peanuts=2;
 assert.equal(available(state,'merge',4),true);
 assert.equal(wakingDay(1,17),null);assert.equal(wakingDay(1,18),2);
 assert.equal(wakingDay(2,0),2);assert.equal(wakingDay(2,5),2);assert.equal(wakingDay(2,6),null);
});
test('傍晚才认识信箱，不会收到开放前错过来访的追信',()=>{
 const begun=openMailboxSchedule(readSocial(null),5,18*60,1000000);
 assert.deepEqual(begun.letters,[]);assert.equal(begun.visit,null);
 const tomorrow=openMailboxSchedule(begun,6,500,2000000);
 assert.deepEqual(tomorrow.letters.map(x=>[x.day,x.kind]),[[6,'post']]);
});
