import test from 'node:test';
import assert from 'node:assert/strict';
import {newWeek,weekAction} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {claimDiscovery,initial,produce,parse} from '../assets/scripts/features/merge/MergeRules.ts';
test('rain affects berry production only; discovery claims are per tier and survive reload',()=>{
 const s=initial(0);
 assert.equal(produce(s,31,0,.12,true).discovered.berry,2);
 assert.equal(produce(s,31,0,.12,false).discovered.berry,1);
 assert.equal(produce(s,24,0,.12,true).discovered.bread,1);
 const claimed=parse(JSON.stringify(claimDiscovery(s,{kind:'oven',tier:1})),0);
 assert.equal(claimed.peanuts,1);assert.throws(()=>claimDiscovery(claimed,{kind:'oven',tier:1}));
 assert.throws(()=>claimDiscovery(s,{kind:'berry',tier:5}));
});
test('phone availability, affection limit and archive consent change the event and souvenir',()=>{
 const w=newWeek();assert.throws(()=>weekAction(w,0,5,11,'call',2));
 for(const [choice,id,item] of [[0,4,'当事人回执'],[1,1,'听音会节目单']]){
  const next=weekAction({...w,choices:[0,0,choice]},0,4,18,'call',id).week;
  assert.equal(next.bag[item],1);
  const again=weekAction(next,0,4,18,'call',id).week;assert.equal(again.bond[id],1);assert.equal(again.bag[item],1);
 }
 assert.throws(()=>weekAction(w,0,1,8,'buy'));assert.deepEqual(w,newWeek());
});
