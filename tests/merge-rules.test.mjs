import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../assets/scripts/features/merge/MergeRules.ts';
import {chapter} from '../assets/scripts/features/kitchen/FirstWeek.ts';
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

test('first batch teaches a free thaw, one production and two separate deliveries across re-entry',()=>{
 const load=s=>parse(JSON.stringify(s),100);
 let s=initial(100);
 const first=rules.nextStep(s,100);
 assert.deepEqual(first,{action:'merge',from:22,to:23});
 s=load(move(s,first.from,first.to));
 assert.equal(s.energy,100);
 assert.deepEqual(rules.nextStep(s,100),{action:'produce',slot:24});
 s=load(produce(s,24,100,1));
 assert.deepEqual(rules.nextStep(s,100),{action:'deliver',order:0});
 s=load(deliver(s,0));
 assert.deepEqual(rules.nextStep(s,100),{action:'deliver',order:1});
 s=load(deliver(s,1));
 assert.equal(rules.nextStep(s,100),null);
 s=load(claim(s));
 assert.equal(s.peanuts,8);
 assert.equal(s.energy,109);
 assert.equal(rules.nextStep(s,100),null);
 assert.equal(acknowledge(s).level,2);
});

test('order counts ignore ice and unopened crates, and allocate duplicate ingredients only once',()=>{
 const item={kind:'berry',tier:1},s=initial(0);
 assert.deepEqual(rules.orderStock(s,[item,item]),[{item,required:2,slots:[30]}]);
 const next=produce(s,31,100,1);
 const [stock]=rules.orderStock(next,[item,item]);
 assert.equal(stock.required,2);
 assert.equal(stock.slots.length,2);
 assert.equal(new Set(stock.slots).size,2);
});

test('a full or depleted board recommends a legal action, including a sale when no pair can merge',()=>{
 let s=initial(0);
 for(const c of s.cells)if(c.unlock===1&&!c.item)c.item={kind:'berry',tier:5};
 assert.deepEqual(rules.nextStep(s,0,1),{action:'merge',from:22,to:23});
 s=move(s,22,23);
 s.cells[22]={...s.cells[22],item:{kind:'berry',tier:5}};
 assert.deepEqual(rules.nextStep(s,0,0),{action:'deliver',order:1});
 s=move(s,24,25);s=move(s,31,32);
 for(const c of s.cells)if(c.unlock===1&&!rules.isTool(c.item?.kind)){
  c.ice=false;c.item={kind:'berry',tier:5};
 }
 const choice=rules.nextStep(s,0,0);
 assert.equal(choice.action,'sell');
 const free=sell(s,choice.slot);
 const made=rules.nextStep(free,0,0);
 assert.deepEqual(made,{action:'produce',slot:25});
 assert.deepEqual(rules.nextStep({...free,energy:0},0,0),{action:'energy'});
 free.cells[25]={...free.cells[25],item:{kind:'oven',tier:2,until:500}};
 assert.deepEqual(rules.nextStep(free,0,0),{action:'rest',slot:25});
 assert.deepEqual(rules.nextStep(free,500,0),{action:'produce',slot:25});
});

test('a seven-day optional order route pays daily meals, medicine and stock using just one delivery per day',()=>{
 let s=initial(0),productions=0;
 const balances=[];
 for(let day=1;day<=7;day++){
  const now=(day-1)*12*60*1000;
  s=parse(JSON.stringify(s),now);
  let delivered=false;
  for(let action=0;action<30&&!delivered;action++){
   const next=rules.nextStep(s,now);
   switch(next?.action){
    case 'merge':s=move(s,next.from,next.to);break;
    case 'produce':s=produce(s,next.slot,now,1);productions++;break;
    case 'deliver':s=deliver(s,next.order);delivered=true;break;
    default:assert.fail('Unexpected step on day '+day+': '+JSON.stringify(next));
   }
  }
  assert.ok(delivered,'Daily order '+day);
  if(s.pending)s=acknowledge(claim(s));
  const spending=chapter(day).cost+(day===4?3:0)+(day===6?6:0);
  assert.ok(s.peanuts>=spending,'Funds for day '+day);
  s={...s,peanuts:s.peanuts-spending};balances.push(s.peanuts);
 }
 assert.deepEqual(balances,[0,4,5,3,12,6,5]);
 assert.ok(productions<=16);
});

test('neighbor fulfillment remains distinct from regular orders and can resume an old receipt sequence',()=>{
 let s={...initial(0),level:4,lastTaskDay:1,lastTaskLevel:2};
 s=rules.offerTask(s,3,'berry');
 const frozenOffer=JSON.stringify(s.task);
 s=parse(JSON.stringify(s),9*24*3600_000);
 assert.equal(JSON.stringify(s.task),frozenOffer);
 assert.deepEqual(rules.nextStep(s,0,'neighbor'),{action:'deliver',order:'neighbor'});
 s=rules.giveTask(s);assert.deepEqual(s.givenTasks,[1,3]);
 assert.deepEqual(s.done,[]);assert.equal(s.peanuts,3);
 assert.throws(()=>rules.giveTask(parse(JSON.stringify(s),0)));
 assert.equal(rules.offerTask(s,5,'bread'),s);
 s={...s,level:6};
 assert.equal(rules.offerTask(s,1,'bread'),s);
 s=rules.offerTask(s,5,'bread');s=rules.giveTask(s);
 assert.deepEqual(parse(JSON.stringify(s),1).givenTasks,[1,3,5]);
});

test('claiming immediately after a suspended app wakes preserves both offline energy and the full reward',()=>{
 let s=initial(0);
 s=deliver(s,0);s=produce(s,24,0,1);
 const bread=s.cells.findIndex(c=>c.item?.kind==='bread'&&!c.ice);
 s=deliver(move(s,bread,23),1);
 s={...s,energy:90,energyAt:0};
 const awarded=claim(s,10*rules.ENERGY_INTERVAL);
 assert.equal(awarded.energy,110);
 assert.equal(parse(JSON.stringify(awarded),12*rules.ENERGY_INTERVAL).energy,110);
});

test('a cooled starter tool still has a free upgrade path using its frozen twin',()=>{
 let s=deliver(initial(0),0);
 s.cells[24]={...s.cells[24],item:{kind:'oven',tier:1,until:rules.TOOL_REST}};
 const hint=rules.nextStep(s,1,1);
 assert.deepEqual(hint,{action:'merge',from:24,to:25});
 s=move(s,hint.from,hint.to);
 assert.deepEqual(rules.nextStep(s,1,1),{action:'produce',slot:25});
 assert.equal(s.peanuts,2);assert.equal(s.energy,100);
});

test('new advanced menus alternate their lead ingredients, lock the rainy menu, and preserve old orders and prices',()=>{
 const legacy={...initial(0),level:6,done:[0]};
 const stored=parse(JSON.stringify(legacy),rules.TOOL_REST);
 assert.deepEqual(stored,legacy);
 assert.deepEqual(orders(stored),orders(6));
 const finish=(level,rain)=>claim({...initial(0),level,done:orders(level).map((_,i)=>i),pending:'reward'},0,rain);
 assert.equal(finish(5,false).menuLead,'berry');
 assert.equal(finish(6,false).menuLead,'bread');
 const rainMenu=finish(6,true);
 assert.equal(rainMenu.menuLead,'berry');
 const later=acknowledge(parse(JSON.stringify(rainMenu),120*rules.TOOL_REST));
 const base=orders(later.level),menu=orders(later);
 assert.deepEqual(menu.map(o=>o.pay),base.map(o=>o.pay));
 assert.deepEqual(menu.map(o=>o.needs.map(i=>i.tier)),base.map(o=>o.needs.map(i=>i.tier)));
 assert.equal(menu[0].needs[0].kind,'berry');
 assert.equal(menu[1].needs[0].kind,'bread');
 assert.equal(orders({...later,level:11}).length,12);
});
