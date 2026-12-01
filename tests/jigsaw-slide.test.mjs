import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {first,linked,slide,canShift,settle} from '../assets/scripts/features/jigsaw/JigsawRules.ts';
const route=JSON.parse(readFileSync(new URL('./jigsaw-route.json',import.meta.url)));
test('every recorded swipe travels to a physical stop before joining or scoring',()=>{
 let s=first(),walls=0,tiles=0,long=0;
 for(const {id,from,route:legs} of route){
  assert.equal(legs.length,1);assert.equal(s.cells[id],from);
  const [dx,dy]=legs[0],ids=linked(s,id),t=slide(s,ids,dx,dy);
  assert.ok(t.distance>0);assert.ok(t.contacts.length>0);assert.equal(canShift(t.landing,ids,dx,dy),false);
  if(t.distance>1)long++;for(const h of t.contacts)h.other<0?walls++:tiles++;
  s=settle(s,t.landing,ids).state;
 }
 assert.ok(walls&&tiles&&long);assert.deepEqual(s.won,[true,true]);assert.equal(s.moves,38-route.length);
});
test('a swipe into an adjacent obstacle costs no move',()=>{
 const s=first(),id=s.cells.indexOf(22),ids=linked(s,id);
 const t=slide(s,ids,0,-1);assert.equal(t.distance,0);assert.equal(settle(s,t.landing,ids).state,s);
});
