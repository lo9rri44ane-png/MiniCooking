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

test('additional two-picture levels finish within their move budgets',()=>{
 const directions=[[1,0],[-1,0],[0,1],[0,-1]];
 const routes=[
  [[1,0],[0,3],[2,2],[3,0],[6,2],[7,1],[5,2],[4,2],[4,1],[5,3],[6,1],[2,1],[2,3],[2,0],[5,2]],
  [[2,0],[6,2],[6,0],[4,2],[4,1],[5,1],[5,3],[7,1],[3,2],[1,0],[0,3],[2,2],[2,1],[2,3],[2,0],[5,2]],
  [[6,0],[0,0],[1,0],[0,3],[6,1],[6,2],[7,1],[6,1],[2,3],[4,1],[3,2],[3,0],[2,0],[2,2],[4,3],[2,1],[2,3],[2,0],[5,0],[4,2],[4,1],[4,3],[5,1]],
  [[0,1],[0,3],[7,1],[6,1],[3,3],[3,0],[4,1],[4,2],[1,0],[2,0],[0,0],[0,2],[0,0],[0,3],[2,1],[2,3],[2,0],[3,3],[3,0],[2,2],[4,3],[2,1],[2,3],[2,0],[5,0],[4,2],[4,1],[4,3],[5,1]]
 ];
 routes.forEach((route,index)=>{
  let s=first(index+1);
  assert.equal(new Set(s.cells).size,8);
  for(const [id,dir] of route){
   const ids=linked(s,id),t=slide(s,ids,...directions[dir]);
   assert.ok(s.cells[id]>=0 && t.distance>0 && s.moves>0);
   s=settle(s,t.landing,ids).state;
  }
  assert.deepEqual(s.won,[true,true]);
 });
});

test('levels 6–20 have legal reachable layouts, eight pictures and replay-relevant barriers',async()=>{
 const {levels}=await import('../assets/scripts/features/jigsaw/JigsawRules.ts');
 const routes=JSON.parse(readFileSync(new URL('./jigsaw-campaign-routes.json',import.meta.url)));
 const directions=[[1,0],[-1,0],[0,1],[0,-1]],pictures=new Set(),boards=new Set();
 assert.equal(levels.length,20);
 assert.equal(routes.length,15);
 for(const [index,route] of routes.entries()){
  const level=index+5,config=levels[level];
  const {barriers,grid,puzzles}=config;
  assert.ok(!boards.has(grid.join()));boards.add(grid.join());
  assert.ok(config.cells.every(c=>grid[c>>3]?.[c%8]==='#'));
  assert.equal(new Set(config.cells).size,config.cells.length);
  let count=0;
  for(const p of puzzles){
   pictures.add(p.key);assert.ok([4,6,8].includes(p.cols*p.rows));count+=p.cols*p.rows;
   for(let y=0;y<p.rows;y++)for(let x=0;x<p.cols;x++)assert.equal(grid[(p.target>>3)+y]?.[p.target%8+x],'#');
  }
  assert.equal(count,config.cells.length);
  function replay(){
   let state=first(level);
   for(const [id,dir] of route){
    if(state.cells[id]<0||state.moves<=0)return false;
    const ids=linked(state,id),t=slide(state,ids,...directions[dir]);
    if(!t.distance)return false;
    state=settle(state,t.landing,ids).state;
   }
   return state.won.every(Boolean);
  }
  assert.ok(replay(),'full route at level '+(level+1));
  try{
   for(let i=0;i<barriers.length;i++){
    config.barriers=barriers.filter((_,j)=>i!==j);
    assert.equal(replay(),false,'barrier matters for recorded route');
   }
  }finally{config.barriers=barriers;}
 }
 assert.equal(pictures.size,8);
});
