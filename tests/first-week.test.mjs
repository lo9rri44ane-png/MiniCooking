import test from 'node:test';
import assert from 'node:assert/strict';
import {canRest,contactHour,nightKitchenMemory,newWeek,storyNeed,weekAction,weekGuide} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {claimDiscovery,initial,produce,parse} from '../assets/scripts/features/merge/MergeRules.ts';
import {dinnerGuests,serveDinner} from '../assets/scripts/features/kitchen/NightKitchenRules.ts';
import {canInvite,friendship,roomMoment} from '../assets/scripts/features/kitchen/HomeMemories.ts';
import {shiftOf} from '../assets/scripts/features/kitchen/RiverLifeRules.ts';
test('rain affects berry production only; discovery claims are per tier and survive reload',()=>{
 const s=initial(0);
 assert.equal(produce(s,31,0,.12,true).discovered.berry,2);
 assert.equal(produce(s,31,0,.12,false).discovered.berry,1);
 assert.equal(produce(s,24,0,.12,true).discovered.bread,1);
 const claimed=parse(JSON.stringify(claimDiscovery(s,{kind:'oven',tier:1})),0);
 assert.equal(claimed.peanuts,1);assert.throws(()=>claimDiscovery(claimed,{kind:'oven',tier:1}));
 assert.throws(()=>claimDiscovery(s,{kind:'berry',tier:5}));
});

test('首章后指向真实餐费来源，备过的菜和已经出锅的饭跨日保留',()=>{
 const grant=weekAction(newWeek(),0,1,8,'story',1);
 assert.equal(grant.peanuts,2);
 assert.equal(grant.week.bag['旧钥匙'],1);
 const opening=grant.week;
 assert.match(weekGuide(opening,1,0).detail,/料理台/);
 const bought=weekAction(opening,2,1,21,'buy').week;
 assert.match(weekGuide(bought,2,0).detail,/下锅/);
 const cooked=weekAction(bought,0,2,8,'cook');
 assert.equal(cooked.week.plated,1);
 assert.match(cooked.message,/青菜面/);
 assert.match(weekGuide(cooked.week,3,0).detail,/开饭/);
 const ate=weekAction(cooked.week,0,3,8,'eat').week;
 assert.equal(ate.dinner,3);
 assert.equal(storyNeed(ate,3),'');
 assert.throws(()=>weekAction(ate,0,3,8,'eat'));
});

test('第四章后接通对应邻居才能托付备餐，同一份食材从料理台或电话只备一次',()=>{
 const base={...newWeek(),choices:[0,0,1,0],calls:{0:5},bag:{开业面团:1}};
 assert.throws(()=>weekAction({...base,choices:[0,0,1]},0,5,9,'requestSupper',0));
 assert.throws(()=>weekAction(base,0,6,9,'requestSupper',0));
 assert.throws(()=>weekAction({...base,calls:{1:5}},0,5,9,'requestSupper',1));
 const packed=weekAction(base,0,5,9,'requestSupper',0).week;
 assert.deepEqual(packed.bag,{开业莓片:1,开业面团:1});
 assert.throws(()=>weekAction(packed,0,5,9,'requestSupper',0));
 const contacted=weekAction({...base,bag:{}},0,5,18,'call',1).week;
 assert.equal(weekAction(contacted,0,5,18,'requestSupper',1).week.bag['开业面团'],1);
 assert.throws(()=>weekAction({...contacted,choices:[0,0,1,0,1,1,0]},0,5,18,'requestSupper',1));
});

test('休息须吃完饭和当天可读章节，漏读照顺序补，开业后从傍晚起可睡',()=>{
 const w={...newWeek(),choices:[0],dinner:1};
 assert.equal(canRest(w,1,8),false);
 assert.equal(canRest(w,1,17),false);assert.equal(canRest(w,1,18),true);
 assert.equal(canRest(w,2,8),false);
 assert.equal(canRest(w,2,0),true);assert.equal(canRest(w,2,5),true);assert.equal(canRest(w,2,6),false);
 const behind={...w,dinner:5};
 assert.equal(canRest(behind,5,20),false);
 const next=weekAction(behind,0,5,19,'story',0).week;
 assert.equal(next.choices.length,2);
 assert.equal(storyNeed(next,5),'');
 const open={...w,dinner:9,choices:[1,0,1,1,0,0,1]};
 assert.equal(canRest(open,9,17),false);
 assert.equal(canRest(open,9,18),true);
 assert.equal(canRest(open,10,20),false);
});

test('来电能预告确切回拨时间，备餐指引只指出缺的食材，开业留住选择',()=>{
 assert.equal(contactHour(2,5,9),15);
 assert.equal(contactHour(2,5,14),15);
 assert.equal(contactHour(2,5,15),15);
 assert.equal(contactHour(0,1,8),9);
 const w={...newWeek(),choices:[1,0,0,0,1,1],sets:['渡口旧物'],dinner:9,bag:{开业面团:1,开业干粮:1}};
 assert.match(weekGuide(w,9,20).detail,/莓片/);
 assert.doesNotMatch(weekGuide(w,9,20).detail,/面团/);
 assert.throws(()=>weekAction(w,0,9,19,'story',1));
 const opened=weekAction({...w,bag:{...w.bag,开业莓片:1}},0,9,19,'story',1).week;
 assert.deepEqual(opened.bag,{夜厨房门牌:1});
 assert.match(nightKitchenMemory(opened),/预约/);
 assert.match(nightKitchenMemory(opened),/归船/);
 assert.match(nightKitchenMemory(opened),/下一处渡口/);
 assert.match(weekGuide(opened,9,0).detail,/外出/);
 assert.throws(()=>weekAction(opened,0,9,19,'story',1));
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

test('营业回访只找实际吃到这道菜的人，故事回执优先，跨日和重进都只说一次',()=>{
 const base={...newWeek(),choices:[0,0,0,0,0,1,0],sets:['渡口旧物'],bag:{河鲜:2}};
 const day=9,id=dinnerGuests(base,day)[1];
 assert.equal(id,4);
 const served=serveDinner(base,8,day,2,id);
 const other=weekAction(served.week,served.peanuts,day,18,'call',1);
 assert.doesNotMatch(other.message,/河鲜汤/);
 const receipt=weekAction(other.week,other.peanuts,day+1,18,'call',id);
 assert.equal(receipt.week.bag['当事人回执'],1);assert.doesNotMatch(receipt.message,/河鲜汤/);
 const thanks=weekAction(receipt.week,receipt.peanuts,day+1,18,'call',id);
 assert.match(thanks.message,/昨天/);assert.match(thanks.message,/河鲜汤/);
 const saved=parse(JSON.stringify({...initial(0),week:thanks.week}),0).week;
 assert.doesNotMatch(weekAction(saved,0,day+1,18,'call',id).message,/河鲜汤/);
 assert.doesNotMatch(weekAction({...served.week,bag:{当事人回执:1}},0,day+2,18,'call',id).message,/河鲜汤/);
 const legacy={...served.week,life:{...served.week.life,service:{day,times:1,dish:2}}};
 assert.equal(parse(JSON.stringify({...initial(0),week:legacy}),0).week.life.service.guest,undefined);
});

test('十四处实物来自已选分支，旧档和上交旧物后都能陈列，指定陈列能恢复自动跟随',()=>{
 const keys=new Set();
 for(let n=1;n<=7;n++)for(let branch=0;branch<=1;branch++){
  const choices=Array(n).fill(0);choices[n-1]=branch;
  const legacy={...newWeek(),choices,sets:['渡口旧物']};
  const w=parse(JSON.stringify({...initial(0),week:legacy}),0).week;
  const memory=roomMoment(w);keys.add(memory.icon);assert.equal(memory.chapter,n);assert.equal(memory.branch,branch);
  assert.ok(memory.name&&memory.verb&&memory.after);assert.equal(w.home,undefined);
 }
 assert.equal(keys.size,14);
 const w={...newWeek(),choices:[1,0,1],dinner:4};
 const pinned=weekAction(w,0,4,8,'display',1).week;
 assert.equal(roomMoment(pinned).name,'签名账本');assert.equal(roomMoment(w).name,'潮声录音机');
 assert.throws(()=>weekAction(w,0,4,8,'display',4));
 assert.equal(roomMoment(weekAction(pinned,0,4,8,'display',0).week).name,'潮声录音机');
 assert.throws(()=>parse(JSON.stringify({...initial(0),week:{...w,home:{display:8}}}),0));
});

test('仓鼠饭后可实做当前章节的家事，每天每章只记一次且不发放花生',()=>{
 const w={...newWeek(),choices:[0,1],dinner:3};
 assert.throws(()=>weekAction(w,8,4,9,'housework',2));
 const first=weekAction(w,8,3,10,'housework',2);assert.equal(first.peanuts,8);assert.equal(first.week.home.work.chapter,2);
 assert.throws(()=>weekAction(first.week,8,3,10,'housework',2));
 const next=weekAction(first.week,8,3,10,'story',0).week;
 assert.equal(weekAction(next,8,3,10,'housework',3).week.home.work.chapter,3);
 assert.doesNotMatch(shiftOf(14).line,/明晚就开火/);
});

test('熟邻接通后能到家，一天一个客位；共同行动成为茶友，知己送的食材记名且只带一次',()=>{
 const base={...newWeek(),choices:[1,0],bond:{0:2,1:4},calls:{1:2}};
 assert.equal(canInvite(base,2,0),false);assert.throws(()=>weekAction(base,0,2,10,'invite',0));
 const called=weekAction(base,0,2,10,'call',0).week;assert.equal(canInvite(called,2,0),true);
 const invited=weekAction(called,0,2,10,'invite',0).week;
 assert.deepEqual(invited.home.visit,{day:2,npc:0,shared:false});assert.equal(called.home,undefined);
 assert.throws(()=>weekAction(invited,0,2,10,'invite',1));assert.throws(()=>weekAction(invited,0,3,10,'host',0));
 const first=weekAction(invited,0,2,10,'host',0).week;assert.equal(friendship(first,0),'茶友');assert.equal(first.bond[0],4);
 assert.throws(()=>weekAction(first,0,2,10,'host',0));
 let again=parse(JSON.stringify({...initial(0),week:first}),0).week;
 for(const day of [3,4]){
  again=weekAction(again,0,day,10,'call',0).week;again=weekAction(again,0,day,10,'invite',0).week;
  again=weekAction(again,0,day,10,'host',0).week;
  assert.equal(again.bag['菜园青菜'],1);assert.deepEqual(again.home.gifts,[0]);
 }
 assert.equal(friendship(again,0),'知己');assert.deepEqual(again.home.tea,[0]);
});
