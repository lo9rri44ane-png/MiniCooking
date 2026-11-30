import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

// Each row specifies the left half including the center column.
const patterns = [
 ['嫩芽', ['.....','..B..','.BBB.','..RBR','...RY','....Y','....Y','...YY']],
 ['爱心果园',['.....','.RR..','RYYR.','RYBBR','RBBBR','.RBBR','..RYR','...RR','....R']],
 ['郁金香',['R...R','RR.RR','RBRBR','RBBBR','.RYRY','..RRR','....Y','.B..Y','..BBY','...BY']],
 ['小鱼',['......','....B.','...BYB','R.BYYR','RRBYBR','RRBYYR','R.BYYR','...BYB','....B.']],
 ['蝴蝶花田',['..B....','...B..Y','BB..B.Y','BRBB.YY','BRYRBBY','BRYYRBY','.BRRRBY','..BBBBY','.BRRRBY','BRYYRBY','BRYRBBY','.BRBB.Y','..BB..Y']]
];
// The fish has its own side profile with a forked tail and an eye.
const fish=['.............','......BB.....','...BBBRRBB..Y','..BRRYYYRRBYY','.BRBYYYYRRRYY','BRRYYYYYRRBY.','.BRRYYYRRB.YY','..BBRRRBB...Y','....BBB......'];
const crops=['Y','R','B'];
const pitch=44, radius=15, bagLimit=8;
function build(name,half,id){
 const rows=id===4?fish:half.map(s=>s+[...s.slice(0,-1)].reverse().join(''));
 const plants=rows.flatMap((row,y)=>[...row].flatMap((color,x)=>color==='.'?[]:[{color,x:(x+1)*pitch,y:(y+1)*pitch}]));
 const counts=crops.map(c=>plants.filter(p=>p.color===c).length);
 const pending=counts.slice(),queue=[];
 // Keep a fixed, reproducible order, with an occasional repeated starting color.
 const cycle=id>=3?[1,0,1,2,0,2]:[0,1,2];
 while(pending.some(Boolean))for(const i of cycle){
  if(!pending[i])continue;
  const size=Math.min(9,pending[i]);queue.push({color:crops[i],size});pending[i]-=size;
 }
 const slots=queue.slice(0,3).map(j=>({...j}));let next=3;
 const picked=new Set(),moves=[];let x=0,y=0;
 function move(nx,ny){
  assert.ok(nx===x||ny===y);
  const crossed=[];
  for(const [index,p] of plants.entries()){
   if(picked.has(index))continue;
   const dx=p.x-Math.max(Math.min(x,nx),Math.min(p.x,Math.max(x,nx)));
   const dy=p.y-Math.max(Math.min(y,ny),Math.min(p.y,Math.max(y,ny)));
   if(dx*dx+dy*dy<=radius*radius)crossed.push(index);
  }
  moves.push([nx,ny]);x=nx;y=ny;return crossed;
 }
 while(picked.size<plants.length){
  const slot=slots.findIndex(j=>j.size>0);assert.ok(slot>=0);
  const j=slots[slot],i=plants.findIndex((p,k)=>!picked.has(k)&&p.color===j.color);assert.ok(i>=0);
  const p=plants[i],lane=p.x-pitch/2;
  assert.deepEqual(move(lane,0),[]);assert.deepEqual(move(lane,p.y),[]);
  assert.deepEqual(move(p.x,p.y),[i]);picked.add(i);
  if(!--j.size)slots[slot]=next<queue.length?{...queue[next++]}:{color:'',size:0};
  assert.deepEqual(move(lane,p.y),[]);assert.deepEqual(move(lane,0),[]);
 }
 assert.ok(slots.every(j=>!j.size)&&next===queue.length);
 assert.ok(radius<pitch/2);
 return {id,name,legend:{Y:'玉米',R:'草莓',B:'蓝莓','.':'空地'},rows,pitch,pickupRadius:radius,
  bounds:{left:0,top:0,right:(rows[0].length+1)*pitch,bottom:(rows.length+1)*pitch},
  start:[0,0],bagLimit,liveSlots:3,queuePreview:2,plants,queue,
  proof:{peakBag:0,polyline:moves}};
}
for(const [i,[name,rows]] of patterns.entries()){
 const level=build(name,rows,i+1);
 await writeFile(new URL('./levels/0'+level.id+'.json',import.meta.url),JSON.stringify(level)+'\n');
 console.log(level.id,name,level.plants.length,level.queue.length,level.proof.polyline.length);
}
