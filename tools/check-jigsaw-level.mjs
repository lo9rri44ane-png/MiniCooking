import {first,linked,slide,settle,targets} from '../assets/scripts/features/jigsaw/JigsawRules.ts';
import {writeFile} from 'node:fs/promises';
const directions=[[1,0],[-1,0],[0,1],[0,-1]];
function score(s){
 let n=0;const groups=new Set();
 s.cells.forEach((c,i)=>{if(c<0)return;groups.add(linked(s,i)[0]);const goal=targets[i>>2]+i%2+8*((i%4)>>1);
 n+=Math.abs(c%8-goal%8)+Math.abs((c>>3)-(goal>>3));});return n+groups.size*1.4;
}
const start=first();let beam=[{s:start,path:[]}];const seen=new Set([start.cells.join()]);
for(let depth=1;depth<=38;depth++){
 const next=[];
 for(const {s,path} of beam)for(let id=0;id<8;id++){
  if(s.cells[id]<0)continue;const ids=linked(s,id);if(ids[0]!==id)continue;
  for(const [x,y] of directions){
   const {landing:t,distance}=slide(s,ids,x,y);if(!distance)continue;
   const route=[[x,y]];
   const z=settle(s,t,ids).state,key=z.cells.join();if(seen.has(key))continue;seen.add(key);
   const p=[...path,{id,from:s.cells[id],route}];if(z.won.every(Boolean)){
    await writeFile('tests/jigsaw-route.json',JSON.stringify(p));console.log('verified solution:',depth,'moves');process.exit(0);}
   next.push({s:z,path:p,score:score(z)});
  }
 }
 beam=next.sort((a,b)=>a.score-b.score).slice(0,900);if(!beam.length)break;
}
throw Error('No verified route');
