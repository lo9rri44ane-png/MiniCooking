import {beforeEach} from 'node:test';import {gmAccess} from '../assets/scripts/features/kitchen/GMAccess.ts';beforeEach(()=>gmAccess.set(true));
import test from 'node:test';import assert from 'node:assert/strict';
import {EnergyBank,RECOVERY_MS} from '../assets/scripts/features/kitchen/Energy.ts';
import {KitchenSession} from '../assets/scripts/features/kitchen/Session.ts';
import {LEVELS} from '../assets/scripts/features/kitchen/Levels.ts';
function fixture(){let raw=null,now=1000000;const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v},removeItem:()=>{raw=null}};return {storage,clock:()=>now,advance:n=>{now+=n},raw:()=>raw};}
test('energy starts full, loses once per attempt, regenerates by whole ten minutes with remainder',()=>{const f=fixture(),bank=new EnergyBank(f.storage,f.clock);assert.equal(bank.snapshot().value,10);const id=bank.begin();bank.fail(id);bank.fail(id);bank.end(id,'quit');assert.equal(bank.snapshot().value,9);f.advance(RECOVERY_MS-1);assert.equal(bank.snapshot().value,9);f.advance(1);assert.equal(bank.snapshot().value,10);f.advance(RECOVERY_MS*5);const next=bank.begin();bank.end(next,'quit');assert.equal(bank.snapshot().value,9);assert.equal(bank.snapshot().remainingMs,RECOVERY_MS);});
test('wins are free, zero energy blocks start, offline time restores and abandoned attempt only charged once',()=>{const f=fixture(),b=new EnergyBank(f.storage,f.clock);let id=b.begin();b.end(id,'won');assert.equal(b.snapshot().value,10);id=b.begin();const reopened=new EnergyBank(f.storage,f.clock);assert.equal(reopened.snapshot().value,9);assert.equal(new EnergyBank(f.storage,f.clock).snapshot().value,9);for(let i=0;i<9;i++){const k=reopened.begin();reopened.end(k,'quit');}assert.equal(reopened.snapshot().value,0);assert.throws(()=>reopened.begin());f.advance(RECOVERY_MS*2+123);assert.equal(new EnergyBank(f.storage,f.clock).snapshot().value,2);});
test('corrupt energy save is preserved and spending is blocked',()=>{const f=fixture();f.storage.setItem('','bad');const bank=new EnergyBank(f.storage,f.clock);assert.ok(bank.error);assert.throws(()=>bank.begin());assert.equal(f.raw(),'bad');});
const completed={showRewardedAd:async()=>({ok:true,status:'completed'})};
test('full revive restores the entire previous move and adds three budget without spending energy',async()=>{
 const f=fixture(),bank=new EnergyBank(f.storage,f.clock),s=new KitchenSession({...LEVELS[0],capacity:2},bank);
 s.slide('right');const before=structuredClone(s.state);s.slide('up');assert.equal(s.state.status,'full');
 assert.equal(bank.snapshot().value,10);assert.equal(s.undo(),false);assert.ok(await s.revive(completed));
 assert.deepEqual(s.state,before);assert.equal(s.level.capacity,2);assert.equal(s.level.budget,s.base.budget+3);assert.equal(s.assisted,true);
 s.slide('up');s.exit();s.exit();assert.equal(bank.snapshot().value,9);
});
test('step revive requires a complete reward, keeps board, and assisted victory costs no energy',async()=>{
 const f=fixture(),bank=new EnergyBank(f.storage,f.clock),s=new KitchenSession({...LEVELS[0],budget:1},bank);
 s.slide('right');const before=structuredClone(s.state);assert.equal(s.overtime(),false);
 for(const status of ['unsupported','cancelled','failed','requested'])assert.equal(await s.revive({showRewardedAd:async()=>({ok:status==='requested',status})}),false);
 assert.deepEqual(s.state,before);assert.ok(await s.revive(completed));assert.deepEqual(s.state,{...before,status:'playing'});
 assert.equal(s.level.budget,4);s.slide('up');assert.equal(s.state.status,'won');s.exit();assert.equal(bank.snapshot().value,10);
});
test('duplicate ad and callbacks after exit cannot revive',async()=>{
 const f=fixture(),s=new KitchenSession({...LEVELS[0],budget:1},new EnergyBank(f.storage,f.clock));s.slide('right');
 let finish;const pending=s.revive({showRewardedAd:()=>new Promise(resolve=>finish=resolve)});
 assert.equal(await s.revive(completed),false);s.exit();finish({ok:true,status:'completed'});assert.equal(await pending,false);
});
