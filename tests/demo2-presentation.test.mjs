import {test}from'node:test';import assert from'node:assert/strict';import{exitRect,gridPoint,footprintBounds,boardMetrics}from'../assets/scripts/features/demo2/Presentation.ts';
import * as presentation from '../assets/scripts/features/demo2/Presentation.ts';
import {LEVELS} from '../assets/scripts/features/demo2/Levels.ts';
import {actDrag,initialState} from '../assets/scripts/features/demo2/Rules.ts';
test('opening hint follows available customer orders and reaches a first serving in two legal drags',()=>{
 const level=LEVELS[0];let state=initialState(level);
 state.activeOrderIds=[];
 assert.equal(presentation.openingStep(level,state),null);
 state.activeOrderIds=level.orders.map(o=>o.id);
 const pack=presentation.openingStep(level,state);
 assert.equal(pack.stage,'pack');assert.equal(pack.kind,'bread');assert.equal(pack.color,'green');
 state=actDrag(level,state,pack.action);
 const serve=presentation.openingStep(level,state);
 assert.equal(serve.stage,'serve');assert.equal(serve.side,'bottom');
 state=actDrag(level,state,serve.action);
 assert.equal(state.delivered.length,1);assert.equal(presentation.openingStep(level,state),null);
 assert.equal(presentation.openingStep(LEVELS[1],initialState(LEVELS[1])),null);
});
test('Demo2 exits align exactly to 6x6 cell boundaries with independent widths',()=>{const r=exitRect({side:'right',start:0,width:2,color:'red'});assert.equal(r.x-r.w/2,264);assert.equal(r.y+r.h/2,264);assert.equal(r.h,176);const b=exitRect({side:'bottom',start:3,width:3,color:'green'});assert.equal(b.x-b.w/2,0);assert.equal(b.x+b.w/2,264);assert.equal(b.y+b.h/2,-264);});
test('Demo2 direct coordinate mapping is orthographic for complete nonrectangle food shapes',()=>{assert.deepEqual(gridPoint(0,0),{x:-220,y:220});assert.deepEqual(gridPoint(5,5),{x:220,y:-220});assert.deepEqual(footprintBounds([{x:0,y:0},{x:0,y:1},{x:1,y:1}]),{w:2,h:2});});

test('8x12 rectangular board fits planned play zone and gates remain grid aligned',()=>{const m=boardMetrics(8,12);assert.ok(m.width<=600&&m.height<=680);assert.equal(m.width/m.height,8/12);assert.equal(m.y+m.height/2,215);const p=gridPoint(0,0,8,12,m.cell);assert.equal(p.x,-m.width/2+m.cell/2);const e=exitRect({side:'left',start:4,width:2,color:'blue'},8,12,m.cell);assert.ok(Math.abs((e.y+e.h/2)-(m.height/2-4*m.cell))<.00001);assert.equal(e.h,2*m.cell);});
test('compact extreme boards keep expanded exit lips clear of footer instructions',()=>{for(const[w,h]of[[4,4],[5,4],[4,6],[4,5],[5,6],[6,5]]){const m=boardMetrics(w,h),ex=exitRect({side:'bottom',start:0,width:2,color:'red'},w,h,m.cell);assert.ok(m.y+ex.y-ex.h/2>-485);assert.ok(m.width<=600&&m.height<=640);assert.ok(m.cell>=100);}});
