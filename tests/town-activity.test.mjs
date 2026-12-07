import test from 'node:test';
import assert from 'node:assert/strict';
import {newWeek,validWeek,weatherForDay} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {stationGate,townStations,venueGate,venueName} from '../assets/scripts/features/kitchen/TownStationRules.ts';
import {work,plots,caught} from '../assets/scripts/features/kitchen/TownRules.ts';
const first=()=>({...newWeek(),choices:[0,1,0,1]});
test('差事依地点、日期和故事开放，早餐档在夜灶开张前已可帮厨',()=>{
 const w={...newWeek(),choices:[0]};
 assert.equal(venueGate('night',2,w),'');assert.equal(venueName('night',2,w),'渡口早餐档');
 assert.ok(venueGate('market',7,w));assert.ok(venueGate('night',1,w));
 const late={...newWeek(),choices:[0,1,1,0,1,0,0]};
 for(const station of townStations){
  assert.equal(stationGate(station,station.day,late),'');
  assert.ok(stationGate(station,station.day-1,late));
  assert.ok(stationGate(station,station.day,newWeek()));
 }
 assert.equal(venueName('night',7,late),'渡口夜厨房');
});
test('雨日菜畦立即得到雨水，河面锦鲤概率随日历变化',()=>{
 const w=first(),rain=4,dry=3;
 assert.equal(weatherForDay(rain),'阵雨');assert.ok(new Set(Array.from({length:12},(_,i)=>weatherForDay(8+i))).size>=4);
 const sow=day=>work(w,2,day,{kind:'plant',plot:0,crop:'甜玉米'}).week.plots[0];
 assert.equal(sow(rain).watered,rain);assert.equal(sow(dry).watered,undefined);
 const fish=day=>work(w,0,day,{kind:'catch'},()=>.08).rewards;
 assert.deepEqual(fish(rain),{'锦鲤':1});assert.deepEqual(fish(dry),{'河鲜':1});
});
test('旧菜畦可收获，单份独立金星；出售仅扣所选品质',()=>{
 const w={...first(),sownDay:1};let rolls=[0.0049,0.005];
 const result=work(w,0,5,{kind:'harvest',plot:0},()=>rolls.shift());
 assert.deepEqual(result.rewards,{'★菜园青菜':1,'菜园青菜':1});
 assert.equal(plots(result.week)[0],null);assert.ok(validWeek(result.week));
 const sale=work(result.week,0,5,{kind:'sell',name:'★菜园青菜'});
 assert.equal(sale.week.bag['菜园青菜'],1);assert.equal(sale.peanuts,10);
 assert.throws(()=>work(sale.week,10,5,{kind:'sell',name:'★菜园青菜'}));
});
test('自费种子可手动浇水，也可在离开菜园后等雨水灌溉成熟',()=>{
 const plant={kind:'plant',plot:2,crop:'红草莓'};
 assert.throws(()=>work(first(),1,3,plant));
 const s=work(first(),4,3,plant);assert.equal(s.peanuts,2);
 assert.throws(()=>work(s.week,2,6,{kind:'harvest',plot:2}));
 assert.equal(plots(s.week,6)[2].watered,4);
 assert.throws(()=>work(s.week,2,6,{kind:'water',plot:2}),/已经浇过水/);
 assert.equal(work(s.week,2,7,{kind:'harvest',plot:2},()=>1).week.bag['红草莓'],3);
 assert.equal(s.week.plots[2].watered,undefined);
 const watered=work(s.week,2,3,{kind:'water',plot:2}).week;
 assert.equal(work(watered,2,6,{kind:'harvest',plot:2},()=>1).week.bag['红草莓'],3);
});
test('稀有鱼与品质独立判定；关闭重进保留鱼篓，跨日恢复',()=>{
 let w=first();
 for(let i=0;i<3;i++)w=work(w,0,5,{kind:'catch'},()=>0).week;
 assert.equal(w.bag['★锦鲤'],3);assert.ok(validWeek(w));assert.equal(caught(w,5),3);
 assert.throws(()=>work(w,0,5,{kind:'catch'}));
 assert.equal(work(w,0,6,{kind:'catch'},()=>1).week.fishCount,1);
 assert.equal(caught({...first(),fishedDay:5},5),3);
});
test('市集预订整篮结算，广告只补一次小费',()=>{
 const w={...first(),bag:{'河鲜':1,'菜园青菜':2,'★河鲜':1}};
 const serve={kind:'serve',items:['菜园青菜','河鲜','菜园青菜']};
 assert.throws(()=>work(w,0,5,{...serve,items:['河鲜','河鲜']}));
 const sale=work(w,0,5,serve);assert.equal(sale.peanuts,11);assert.equal(sale.week.bag['★河鲜'],1);
 assert.ok(validWeek(sale.week));assert.throws(()=>work(sale.week,11,5,serve));
 const bonus={kind:'tip',receiptDay:5};
 const reward=work(sale.week,11,5,bonus);assert.equal(reward.peanuts,14);
 assert.throws(()=>work(reward.week,14,5,bonus));
});
