import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,move,produce,parse,refill,remaining,TOOL_REST,REFILL_PRICE} from '../assets/scripts/features/merge/MergeRules.ts';
test('tool stock travels with the piece, cooldown survives reload, refreshes at deadline and payment cannot repeat',()=>{
 let s=initial(0);
 for(let i=0;i<8;i++)s=produce(s,24,100,1);
 assert.equal(s.cells[24].item.until,100+TOOL_REST);assert.equal(s.energy,92);
 assert.throws(()=>produce(s,24,101,1));assert.equal(remaining(s.cells[31].item,101),8);
 s=parse(JSON.stringify(move(s,24,22)),101);
 assert.equal(remaining(s.cells[22].item,100+TOOL_REST-1),0);
 assert.equal(remaining(s.cells[22].item,100+TOOL_REST),8);
 assert.throws(()=>refill(s,22,101));
 const rich={...s,peanuts:REFILL_PRICE};const paid=refill(rich,22,101);
 assert.equal(paid.peanuts,0);assert.equal(paid.energy,92);assert.throws(()=>refill(paid,22,101));
 assert.throws(()=>refill(rich,22,100+TOOL_REST));
 assert.equal(remaining(produce(s,22,100+TOOL_REST,1).cells[22].item,100+TOOL_REST),7);
});
