import test from 'node:test';import assert from 'node:assert/strict';import {BubbleBoard,bubbleStages,bubbleAmmo,makeBubbleLevel} from '../assets/scripts/features/bubble/BubbleRules.ts';
test('八张手工编排的六角棋盘从两色短串进入双层支点，每颗初始气泡均连接顶边',()=>{
 const counts=[];
 for(const [i,stage] of bubbleStages.entries()){
  const board=new BubbleBoard(makeBubbleLevel(i));counts.push(board.bubbles.length);
  const byCell=new Map(board.bubbles.map(b=>[[b.row,b.col].join(','),b]));
  const top=board.bubbles.filter(b=>!b.row),connected=new Set(top.map(b=>b.id));
  for(let j=0;j<top.length;j++)for(const p of board.neighbors(top[j].row,top[j].col)){
   assert.ok(board.neighbors(p.row,p.col).some(q=>q.row===top[j].row&&q.col===top[j].col));
   const next=byCell.get([p.row,p.col].join(','));
   if(next&&!connected.has(next.id)){connected.add(next.id);top.push(next);}
  }
  assert.equal(connected.size,board.bubbles.length,stage.name);
  assert.ok(board.bubbles.every(b=>b.color<3));
  const last=board.bubbles.slice(-1);
  for(let turn=0;turn<9;turn++)assert.equal(bubbleAmmo(i,turn,last),last[0].color);
 }
 assert.equal(counts.length,8);assert.ok(counts[0]<25);assert.ok(counts.at(-1)>95);
 assert.equal(new Set(makeBubbleLevel(0).map(v=>v.color)).size,2);
});
test('same-color shot removes connected group and drops disconnected child',()=>{const b=new BubbleBoard([{id:1,row:0,col:3,color:0},{id:2,row:1,col:3,color:0},{id:3,row:2,col:4,color:1}]);const p=b.center(1,3);const r=b.shoot({x:p.x-40,y:-250},{x:0,y:1},0);assert.equal(r.valid,true);assert.equal(r.removed.length,3);assert.equal(r.dropped.length,1);assert.equal(b.bubbles.length,0);});
test('unmatched shot stays; invalid direction does not mutate',()=>{const b=new BubbleBoard([]);assert.equal(b.shoot({x:0,y:-250},{x:0,y:-1},0).valid,false);assert.equal(b.bubbles.length,0);const r=b.shoot({x:0,y:-250},{x:0,y:1},2);assert.equal(r.valid,true);assert.equal(r.removed.length,0);assert.equal(b.bubbles.length,1);});
test('sidewall bounce traces continuous segments before ceiling attachment',()=>{const b=new BubbleBoard([]);const r=b.trace({x:0,y:-250},{x:1,y:1});assert.ok(r.points.length>=3);assert.ok(r.cell);for(const p of r.points)assert.ok(p.x>=-298.001&&p.x<=298.001);});
test('flight finishes on snapped center and every segment avoids occupied spheres',()=>{const board=new BubbleBoard(makeBubbleLevel());let valid=0;for(let angle=-1.3;angle<=1.3;angle+=.04){const t=board.trace({x:0,y:-282},{x:Math.sin(angle),y:Math.cos(angle)});if(!t.cell)continue;valid++;assert.deepEqual(t.points.at(-1),board.center(t.cell.row,t.cell.col));for(let i=1;i<t.points.length;i++){const a=t.points[i-1],z=t.points[i],dx=z.x-a.x,dy=z.y-a.y;for(const b of board.bubbles){const q=board.center(b.row,b.col),d=dx*dx+dy*dy,u=d?Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/d)):0;assert.ok(Math.hypot(a.x+u*dx-q.x,a.y+u*dy-q.y)>=44-.021);}}}assert.ok(valid>30);});
test('origin already overlapping a bubble cannot tunnel out',()=>{const b=new BubbleBoard([{id:1,row:3,col:3,color:0}]),p=b.center(3,3);assert.equal(b.shoot(p,{x:0,y:1},0).valid,false);assert.equal(b.bubbles.length,1);});
