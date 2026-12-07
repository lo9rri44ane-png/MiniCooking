import test from 'node:test';
import assert from 'node:assert/strict';
import {newWeek} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {initial,parse,regen} from '../assets/scripts/features/merge/MergeRules.ts';
import {furnishings,styleNeed,styleStore,wearables} from '../assets/scripts/features/kitchen/HomeStyleRules.ts';

const key='minicooking.merge.v1',now=3520000;
function fixture(preexisting={}){
 const data=new Map(Object.entries(preexisting));let writes=0,refuse=false;
 const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(refuse)throw Error('disk full');writes++;data.set(k,v);},removeItem:k=>data.delete(k)};
 const shop=styleStore(storage,key,()=>now);
 const update=patch=>{const state=shop.read();storage.setItem(key,JSON.stringify({...state,...patch}));};
 return {data,shop,storage,update,refuse(){refuse=true;},writes:()=>writes};
}
test('a new home keeps its first meal money and starts with a working complete outfit and cabin',()=>{
 const {shop,update}=fixture();const state=shop.read();
 assert.deepEqual(state.homeStyle,{version:1,owned:[],worn:{hat:0,clothes:0,held:0},decor:Array(8).fill(0)});
 update({peanuts:2,week:{...newWeek(),choices:[0]}});
 assert.match(styleNeed(shop.read(),furnishings[7]),/第一顿饭/);assert.throws(()=>shop.apply({decor:7,set:1}),/第一顿饭/);
 assert.equal(shop.read().peanuts,2);
});
test('buying, re-equipping and restoring the same item charge it once and persist with the shared balance',()=>{
 const {shop,update,writes,data,storage}=fixture();shop.read();update({peanuts:37,week:{...newWeek(),choices:[0,0,0,0],dinner:4}});
 let before=writes();assert.equal(shop.apply({slot:'hat',index:1}).paid,18);assert.equal(writes(),before+1);
 before=writes();assert.equal(shop.apply({slot:'hat',index:1}).paid,0);assert.equal(writes(),before);
 assert.equal(shop.apply({decor:7,set:1}).paid,12);shop.apply({decor:7,set:0});shop.apply({slot:'hat',index:-1});
 const reentered=styleStore(storage,key,()=>now+99);assert.equal(reentered.apply({decor:7,set:1}).paid,0);assert.equal(reentered.apply({slot:'hat',index:1}).paid,0);
 const current=reentered.read();assert.equal(current.peanuts,7);assert.equal(current.homeStyle.decor[7],1);assert.equal(current.homeStyle.worn.hat,1);
 assert.deepEqual(regen(parse(data.get(key),now),now+600000).homeStyle,current.homeStyle);
});
test('insufficient funds, denied career and an interrupted write preserve the entire previous balance and outfit',()=>{
 const f=fixture();f.shop.read();f.update({peanuts:1,week:{...newWeek(),choices:[0,0],dinner:1}});
 let original=f.data.get(key);assert.throws(()=>f.shop.apply({slot:'hat',index:1}),/还差 17/);assert.equal(f.data.get(key),original);
 assert.throws(()=>f.shop.apply({slot:'held',index:1}),/成为渡口渔师/);assert.throws(()=>f.shop.apply({decor:0,set:1}),/第六章/);
 assert.throws(()=>f.shop.apply({slot:'clothes',index:-1}),/基础服装/);
 f.update({peanuts:18});original=f.data.get(key);f.refuse();assert.throws(()=>f.shop.apply({slot:'hat',index:1}),/disk full/);
 assert.equal(f.data.get(key),original);
});
test('all career items remember former signed roles and ignore later career changes once purchased',()=>{
 const f=fixture();f.shop.read();
 const week={...newWeek(),choices:[0,0],dinner:2,life:{practice:{},shifts:1,lastShift:2,career:'trade',signed:['cook','grow','fish','trade']}};
 f.update({peanuts:190,week});
 for(const item of wearables.filter(p=>p.role))assert.equal(f.shop.apply({slot:item.slot,index:item.index}).paid,item.price);
 f.update({week:{...week,life:{...week.life,signed:['trade']}}});assert.equal(f.shop.apply({slot:'held',index:1}).paid,0);
 assert.equal(f.shop.read().peanuts,10);
});
test('old rooms retain the full previously free set and equipped choices without altering either legacy key',()=>{
 const deco=JSON.stringify([1,0,1,0,1,0,1,0]),look=JSON.stringify({hat:-1,clothes:0,held:-1});
 const f=fixture({[key]:JSON.stringify({...initial(now),peanuts:6}),'minicooking-home-decor-v1':deco,'kitchen-wardrobe-prefab-v1':look});
 const current=f.shop.read();assert.deepEqual(current.homeStyle.owned,furnishings.map(p=>p.id));assert.deepEqual(current.homeStyle.decor,JSON.parse(deco));assert.deepEqual(current.homeStyle.worn,JSON.parse(look));
 assert.equal(f.shop.apply({decor:3,set:1}).paid,0);assert.equal(f.shop.read().peanuts,6);
 assert.equal(f.data.get('minicooking-home-decor-v1'),deco);assert.equal(f.data.get('kitchen-wardrobe-prefab-v1'),look);
 assert.equal(fixture({[key]:JSON.stringify(initial(now))}).shop.read().homeStyle.owned.length,8);
});
test('damaged old or new ownership records are left in place',()=>{
 const old=fixture({'minicooking-home-decor-v1':'[4]'});assert.throws(()=>old.shop.read(),/原记录/);assert.equal(old.data.has(key),false);
 const f=fixture(),s=f.shop.read();const broken=JSON.stringify({...s,homeStyle:{...s.homeStyle,decor:Array(8).fill(1)}});f.data.set(key,broken);
 assert.throws(()=>f.shop.read(),/原记录/);assert.equal(f.data.get(key),broken);
});
