import assert from 'node:assert/strict';
import test from 'node:test';
import {newWeek,validWeek,weekAction} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {careerNeed,lanes,miniClear,recordPractice,roles,stationMemory} from '../assets/scripts/features/kitchen/RiverLifeRules.ts';
import {dinnerGuests,serveDinner} from '../assets/scripts/features/kitchen/NightKitchenRules.ts';
import {placeStatus} from '../assets/scripts/features/kitchen/TownRules.ts';

const opening=(choice=0)=>({...newWeek(),choices:[0,1,0,0,0,choice,0],bag:{'菜园青菜':2,'★菜园青菜':1,'河鲜':1}});
test('四条职业各需对应的导师和两个不同实践日，转业后可重新上岗',()=>{
 let w=opening();
 for(const [i,lane] of lanes.entries()){
  w.bond[roles[lane].mentor]=2;
  recordPractice(w,lane,1);recordPractice(w,lane,1);
  assert.ok(careerNeed(w,lane));
  recordPractice(w,lane,2);assert.equal(careerNeed(w,lane),'');
  const previous=w;
  w=weekAction(w,12,7+i,19,'career',i).week;
  assert.equal(w.life.career,lane);assert.notEqual(previous.life.career,lane);
  assert.equal(validWeek(w),true);
 }
 assert.throws(()=>weekAction(w,12,10,20,'career',0));
 w=weekAction(w,12,11,20,'career',0).week;
 assert.equal(new Set(w.life.signed).size,4);assert.equal(w.life.career,'cook');
});
test('跨小游戏补贴每天限领一次，失败和重玩不重复，另一职业实践仍然计入',()=>{
 const original=opening();
 const a=miniClear(original,5,'grow','belt:1');assert.equal(a.pay,2);assert.equal(original.life,undefined);
 const b=miniClear(a.week,5,'cook','1');assert.equal(b.pay,0);assert.equal(b.week.life.practice.cook.count,1);
 const replay=miniClear(b.week,6,'grow','belt:1');assert.equal(replay.fresh,false);
 const c=miniClear(replay.week,6,'grow','bag:1');assert.equal(c.pay,2);assert.equal(c.week.life.practice.grow.count,2);
 assert.equal(validWeek(c.week),true);
});
test('开业后排班与预约产生不同客位；晚餐消耗与亲密度、回礼在一次结算内保存',()=>{
 for(const mode of [0,1]){
  const w=opening(mode),guests=dinnerGuests(w,7),guest=guests.at(-1);
  assert.equal(guests.length,1+mode);w.bond[guest]=1;
  const result=serveDinner(w,9,7,1,guest);
  assert.equal(result.peanuts,8);assert.equal(result.week.bag['菜园青菜'],1);
  assert.equal(result.week.bag['★菜园青菜'],1);assert.equal(result.week.bond[guest],2);assert.equal(result.week.bag[result.gift],1);
  assert.deepEqual(result.week.life.service,{day:7,times:1,dish:1,guest});assert.equal(validWeek(result.week),true);
  assert.equal(w.life,undefined);assert.equal(w.bag['菜园青菜'],2);
  assert.equal(placeStatus('night',7,result.week),'今日已开席');
  assert.throws(()=>serveDinner(result.week,8,7,1,guest));
  const next=serveDinner(result.week,8,8,2,dinnerGuests(result.week,8)[0]);
  assert.equal(next.week.life.service.times,2);assert.equal(next.week.bag['河鲜'],undefined);
  assert.equal(next.week.life.practice.cook.count,2);
 }
});
test('未开业、花生不足、贵重藏品、过期预约均无法扣款开桌',()=>{
 const w=opening();w.bag={'★菜园青菜':1};
 assert.throws(()=>serveDinner(w,12,7,1,dinnerGuests(w,7)[0]));
 assert.throws(()=>serveDinner(w,1,7,0,dinnerGuests(w,7)[0]));
 assert.throws(()=>serveDinner(w,12,7,0,dinnerGuests(w,8)[0]));
 assert.throws(()=>serveDinner({...w,choices:w.choices.slice(0,6)},12,7,0,dinnerGuests(w,7)[0]));
 assert.equal(w.life,undefined);
});

test('街坊记得自己托付的差事，回访随存档保留，同日复拨不会重复结算',()=>{
 const early={...newWeek(),choices:[0]};
 for(const [lane,level,npc] of [['grow','belt:1',0],['trade','1',1],['fish','1',2],['cook','1',3],['trade','repair-1',4]]){
  const old=miniClear(early,2,lane,level).week;
  assert.equal(validWeek(old),true);
  assert.equal(old.life.jobCalls,undefined);
  const line=stationMemory(old,npc);
  assert.ok(line);
  for(let other=0;other<5;other++)if(other!==npc)assert.equal(stationMemory(old,other),'');
  const first=weekAction(old,9,2,16,'call',npc);
  assert.equal(first.message,line);
  assert.equal(first.peanuts,9);
  assert.equal(old.life.jobCalls,undefined);
  const loaded=JSON.parse(JSON.stringify(first.week));
  assert.equal(validWeek(loaded),true);
  const next=weekAction(loaded,9,2,16,'call',npc);
  assert.notEqual(next.message,line);
  assert.deepEqual(next.week.life.jobCalls,[npc]);
  assert.deepEqual(next.week.bond,first.week.bond);
 }
});
