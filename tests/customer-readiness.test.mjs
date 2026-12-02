import test from 'node:test';import assert from 'node:assert/strict';
import {initialState,move,settleAtStation} from '../assets/scripts/features/kitchen/Rules.ts';
import {KitchenSession} from '../assets/scripts/features/kitchen/Session.ts';
import {EnergyBank} from '../assets/scripts/features/kitchen/Energy.ts';
const level={id:999,name:'ready',tip:'',width:3,height:2,start:[0,0],walls:[],items:[{x:1,y:0,type:'leaf'}],devices:[{x:2,y:1,type:'table',name:'table',stations:[[2,0]]}],recipes:[{id:'salad',name:'salad',device:'table',ingredients:{leaf:1}}],customers:[{id:'a',name:'a',orders:[{recipe:'salad',count:1}]}],capacity:7,budget:1};
test('unready last-step order waits without consuming or allowing extra move, then settles in place',()=>{const r=move(level,initialState(level),'right',{readyCustomers:new Set()});assert.equal(r.state.bag.leaf,1);assert.equal(r.state.status,'playing');assert.equal(move(level,r.state,'left',{readyCustomers:new Set()}).state.steps,1);const done=settleAtStation(level,r.state,{readyCustomers:new Set([0])});assert.equal(done.state.status,'won');assert.equal(done.state.steps,1);assert.deepEqual(done.state.pos,[2,0]);});
test('ready without materials resolves step failure; full state never revives',()=>{const s=initialState(level);s.pos=[2,0];s.steps=1;assert.equal(settleAtStation(level,s,{readyCustomers:new Set([0])}).state.status,'steps');s.status='full';s.bag.leaf=1;assert.equal(settleAtStation(level,s,{readyCustomers:new Set([0])}).state.status,'full');});
test('replacement customer cannot cook until ready; omitted options preserve legacy batch',()=>{const l={...level,budget:5,customers:Array.from({length:4},(_,i)=>({id:String(i),name:String(i),orders:[{recipe:'salad',count:1}]}))};const s=initialState(l);s.pos=[2,0];s.bag.leaf=4;const r=settleAtStation(l,s,{readyCustomers:new Set([0,1,2])});assert.equal(r.state.done[3][0],0);assert.equal(r.state.bag.leaf,1);assert.equal(settleAtStation(l,r.state,{readyCustomers:new Set([3])}).state.status,'won');assert.equal(settleAtStation(l,s).state.status,'won');});
test('readiness failure waits for the revive decision and charges once on abandonment',()=>{
 const data=new Map(),bank=new EnergyBank({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},()=>0);
 const s=new KitchenSession(level,bank);s.slide('right',{readyCustomers:new Set()});
 s.state.bag={};s.resolveReadyOrders(new Set([0]));s.resolveReadyOrders(new Set([0]));
 assert.equal(s.state.status,'steps');assert.equal(bank.snapshot().value,10);assert.equal(s.undo(),false);
 s.exit();s.exit();assert.equal(bank.snapshot().value,9);assert.equal(s.resolveReadyOrders(new Set([0])).events.length,0);
});
