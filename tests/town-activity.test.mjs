import test from 'node:test';
import assert from 'node:assert/strict';
import {newWeek,validWeek} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {work,plots,caught} from '../assets/scripts/features/kitchen/TownRules.ts';
const first=()=>({...newWeek(),choices:[0,1,0,1]});
test('旧菜畦可收获，单份独立金星；出售仅扣所选品质',()=>{
 const w={...first(),sownDay:1};let rolls=[0.0049,0.005];
 const result=work(w,0,5,{kind:'harvest',plot:0},()=>rolls.shift());
 assert.deepEqual(result.rewards,{'★菜园青菜':1,'菜园青菜':1});
 assert.equal(plots(result.week)[0],null);assert.ok(validWeek(result.week));
 const sale=work(result.week,0,5,{kind:'sell',name:'★菜园青菜'});
 assert.equal(sale.week.bag['菜园青菜'],1);assert.equal(sale.peanuts,10);
 assert.throws(()=>work(sale.week,10,5,{kind:'sell',name:'★菜园青菜'}));
});
test('种子扣款与跨天浇水成熟',()=>{
 const plant={kind:'plant',plot:2,crop:'红草莓'};
 assert.throws(()=>work(first(),1,3,plant));
 const s=work(first(),4,3,plant);assert.equal(s.peanuts,2);
 assert.throws(()=>work(s.week,2,6,{kind:'harvest',plot:2}));
 const watered=work(s.week,2,6,{kind:'water',plot:2}).week;
 assert.throws(()=>work(watered,2,8,{kind:'harvest',plot:2}));
 assert.equal(work(watered,2,9,{kind:'harvest',plot:2},()=>1).week.bag['红草莓'],3);
});
test('稀有鱼与品质独立判定；关闭重进保留鱼篓，跨日恢复',()=>{
 let w=first();
 for(let i=0;i<3;i++)w=work(w,0,5,{kind:'catch'},()=>0).week;
 assert.equal(w.bag['★锦鲤'],3);assert.ok(validWeek(w));assert.equal(caught(w,5),3);
 assert.throws(()=>work(w,0,5,{kind:'catch'}));
 assert.equal(work(w,0,6,{kind:'catch'},()=>1).week.fishCount,1);
 assert.equal(caught({...first(),fishedDay:5},5),3);
});
