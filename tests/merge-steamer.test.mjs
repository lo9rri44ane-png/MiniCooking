import test from 'node:test';
import assert from 'node:assert/strict';
import {newWeek,weekAction,storyNeed} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import * as r from '../assets/scripts/features/merge/MergeRules.ts';

function home(){
 const s=r.initial(100),w=weekAction(newWeek(),0,1,8,'story',0).week;
 return {...s,level:2,week:w};
}
const slots=(s,kind,tier=1)=>s.cells.flatMap((c,i)=>c.unlock<=s.level&&!c.ice&&c.item?.kind===kind&&c.item.tier===tier?[i]:[]);
function firstLunch(){
 let s=r.receiveSteamer(home());
 const [pot]=slots(s,'steamer');
 s=r.produce(s,pot,100,1);s=r.produce(s,pot,100,1);
 const [a,b]=slots(s,'rice');s=r.move(s,a,b);
 return r.signLunch(s,1);
}

test('an old board keeps tools, ice, cooldown, prices, existing tasks and discovery receipts when the lunch notebook opens',()=>{
 const old=home();delete old.discovered.steamer;delete old.discovered.rice;
 old.givenTasks=[1];old.lastTaskDay=1;old.lastTaskLevel=2;old.claims=['berry-1'];
 old.cells[24].item={kind:'oven',tier:1,until:98000};
 const saved=JSON.stringify(old),loaded=r.parse(saved,100);
 assert.deepEqual(loaded.cells,old.cells);assert.deepEqual(loaded.givenTasks,[1]);assert.deepEqual(loaded.claims,['berry-1']);
 assert.deepEqual(r.orders(loaded),r.orders(old.level));assert.equal(loaded.discovered.rice,0);
 assert.equal(r.steamerGift(loaded),'first');assert.equal(r.steamerGift({...loaded,pending:'level'}),'first');
 assert.throws(()=>r.receiveSteamer({...loaded,pending:'level'}));assert.equal(r.steamerGift({...loaded,level:1}),null);
 const full={...loaded,cells:loaded.cells.map(c=>({...c,item:c.item??{kind:'bread',tier:1}}))};
 assert.throws(()=>r.receiveSteamer(full),/腾出一格/);assert.equal(full.steam,undefined);
 const withTool=r.receiveSteamer(loaded);assert.throws(()=>r.receiveSteamer(withTool));assert.equal(r.lunchOffer(withTool,1),null);
 assert.deepEqual(r.nextStep(withTool,100,'lunch'),{action:'produce',slot:slots(withTool,'steamer')[0]});
 const [pot]=slots(withTool,'steamer');let firing=withTool;
 for(let i=0;i<8;i++)firing=r.produce(firing,pot,100,1);
 assert.equal(firing.cells[pot].item.until,100+r.TOOL_REST);
 assert.throws(()=>r.produce(firing,pot,101,1),/冷却/);
 assert.equal(r.produce(r.parse(JSON.stringify(firing),100+r.TOOL_REST),pot,100+r.TOOL_REST,1).cells[pot].item.uses,1);
 assert.equal(r.refill({...firing,peanuts:5},pot,102).peanuts,0);
});

test('warm rice, a side and a dated envelope survive a home trip, crossing a day and claiming a relationship gift exactly once',()=>{
 let s=firstLunch();s.week.bond[3]=1;
 const signed=structuredClone(s.steam.order),before=s.peanuts;
 assert.equal(s.energy,98);assert.equal(signed.rice,2);assert.equal(signed.side,'berry');
 assert.deepEqual(r.orders(s),r.orders(2));assert.equal(r.lunchPay(signed),6);
 assert.deepEqual(r.lunchOffer(s,5),signed);assert.throws(()=>r.signLunch(s,2));
 const w=r.wrapLunch(s);assert.equal(w.week.bag[r.lunchParcel],1);
 assert.equal(slots(w,'rice',2).length,0);assert.equal(slots(w,'berry',1).length,0);assert.throws(()=>r.wrapLunch(w));
 assert.throws(()=>r.handLunch(s,1));assert.throws(()=>r.handLunch(w,0));
 const hand=r.handLunch(r.parse(JSON.stringify(w),150),2);
 assert.equal(hand.week.bag[r.lunchParcel],undefined);assert.equal(hand.peanuts,before+6);assert.equal(hand.week.bond[3],2);
 assert.equal(hand.week.bag['搪瓷杯'],1);assert.deepEqual(hand.week.life.practice.cook,{count:1,day:2});
 assert.equal(hand.steam.lastDay,2);assert.equal(hand.steam.deliveries,1);assert.throws(()=>r.handLunch(hand,2));
 assert.equal(r.lunchOffer(hand,2),null);assert.equal(r.lunchOffer(hand,3).guest,0);
 const second=r.receiveSteamer(hand);assert.equal(slots(second,'steamer').length,2);assert.throws(()=>r.receiveSteamer(second));
 const [old,returned]=slots(second,'steamer');
 const upgraded=r.move(second,old,returned);assert.equal(upgraded.cells[returned].item.tier,2);
 assert.equal(r.remaining(upgraded.cells[returned].item,200),12);assert.equal(upgraded.discovered.steamer,2);
 assert.deepEqual(r.parse(JSON.stringify(upgraded),200),upgraded);
 const malformed=structuredClone(upgraded);malformed.steam.order={...signed,day:3,rice:5};
 assert.throws(()=>r.parse(JSON.stringify(malformed),200),/保留原件/);
});

test('only newly opened batches use discovered rice; real rice parcels fund the existing chapter-six stock and keep the other two story foods separate',()=>{
 let s=firstLunch();
 const finish={...s,done:r.orders(s).map((_,i)=>i),pending:'reward'};
 let next=r.claim(finish,100);
 assert.deepEqual(r.orders(s),r.orders(2));assert.equal(next.menuRice,true);
 assert.ok(r.orders(next).some(o=>o.needs.some(i=>i.kind==='rice')));
 assert.deepEqual(r.orders(next).map(o=>o.pay),r.orders(3).map(o=>o.pay));
 next=r.acknowledge(next);
 const pot=slots(next,'steamer')[0];
 for(let i=0;i<2;i++)next=r.produce(next,pot,100,1);
 const [a,b]=slots(next,'rice');next=r.move(next,a,b);
 const [l,rice]=slots(next,'rice',2);
 next.week.choices=[0,0,0,0,0];next.week.dinner=6;next.week.bag['试灯记录']=1;
 assert.throws(()=>r.packSupper(next,l));next=r.move(next,l,rice);
 assert.equal(storyNeed(next.week,6),'为夜厨房备货');
 const packed=r.packOpeningRice(next,rice);
 assert.equal(packed.week.stock,true);assert.equal(packed.week.bag['开业干粮'],1);
 assert.equal(packed.week.bag['开业莓片'],undefined);assert.equal(packed.peanuts,next.peanuts);
 assert.equal(storyNeed(packed.week,6),'');assert.throws(()=>r.packOpeningRice(packed,rice));
});

test('the five neighbors rotate and their lunch prices follow the discovered food and cooking level',()=>{
 const fresh=r.receiveSteamer(home());
 const high={...fresh,discovered:{...fresh.discovered,rice:5,bread:5,berry:5}};
 const menu=[
  {level:2,guest:3,rice:2,side:'berry',sideTier:1,pay:6},
  {level:4,guest:0,rice:3,side:'berry',sideTier:1,pay:11},
  {level:6,guest:2,rice:4,side:'bread',sideTier:2,pay:23},
  {level:8,guest:1,rice:5,side:'bread',sideTier:2,pay:44},
  {level:11,guest:4,rice:5,side:'berry',sideTier:2,pay:44}
 ];
 for(const [i,{level,pay,...items}] of menu.entries()){
  const board={...high,level,steam:{...high.steam,deliveries:i,lastDay:i}};
  assert.equal(r.lunchOffer(board,i),null);
  const order=r.lunchOffer(board,i+1);
  assert.deepEqual(order,{day:i+1,...items});assert.equal(r.lunchPay(order),pay);
  const limited={...board,discovered:{...board.discovered,rice:2,bread:1,berry:1}};
  const known=r.lunchOffer(limited,i+1);assert.equal(known.rice,2);assert.equal(known.sideTier,1);assert.equal(r.lunchPay(known),6);
 }
 const done={...high,steam:{...high.steam,deliveries:5,lastDay:5}};
 assert.equal(r.lunchOffer(done,6).guest,3);
 const signed=r.signLunch(done,6);signed.week={...signed.week,life:{shifts:0,lastShift:0,practice:{cook:{count:5,day:6}}},bag:{...signed.week.bag,[r.lunchParcel]:1}};
 const delivered=r.handLunch(signed,6);assert.deepEqual(delivered.week.life.practice.cook,{count:5,day:6});
});
