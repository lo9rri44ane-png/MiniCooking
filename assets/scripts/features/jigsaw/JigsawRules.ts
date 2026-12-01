export const grid=['..#.....','..#.#...','#####.##','.#######','#####...','.####...','####....','########'];
export const targets=[22,48]; // upper left of each 2x2 goal (row * 8 + column)
export const first=()=>({cells:[30,22,28,23,26,49,10,62],moves:38,won:[false,false]});
export type State=ReturnType<typeof first>;
export const groupOf=(id:number)=>Math.floor(id/4);
const cx=(v:number)=>v%8,cy=(v:number)=>Math.floor(v/8);
export function linked(s:State,id:number):number[]{
 const family=groupOf(id),found=new Set([id]),pending=[id];
 while(pending.length){
  const a=pending.pop()!;
  for(let b=family*4;b<family*4+4;b++){
   if(found.has(b)||s.cells[b]<0)continue;
   const dx=b%2-a%2,dy=Math.floor((b%4)/2)-Math.floor((a%4)/2);
   if(Math.abs(dx)+Math.abs(dy)===1&&cx(s.cells[b])-cx(s.cells[a])===dx&&cy(s.cells[b])-cy(s.cells[a])===dy){found.add(b);pending.push(b);}
  }
 }return [...found].sort((a,b)=>a-b);
}
export function canShift(s:State,ids:number[],dx:number,dy:number){
 if(Math.abs(dx)+Math.abs(dy)!==1)return false;
 return ids.every(id=>{const x=cx(s.cells[id])+dx,y=cy(s.cells[id])+dy;
  return grid[y]?.[x]==='#'&&!s.cells.some((p,i)=>p===y*8+x&&!ids.includes(i));});
}
export function shifted(s:State,ids:number[],dx:number,dy:number):State{
 return {...s,cells:s.cells.map((p,i)=>ids.includes(i)?p+dy*8+dx:p)};
}
export function settle(before:State,drag:State,ids:number[]){
 const id=ids[0],family=groupOf(id),joined=linked(drag,id);
 if(drag.cells[id]===before.cells[id])return {state:before,joined,complete:false};
 const goal=targets[family];
 const complete=joined.length===4&&joined.every(i=>drag.cells[i]===goal+i%2+8*Math.floor((i%4)/2));
 const state={cells:[...drag.cells],won:[...drag.won],moves:before.moves-1};
 if(complete){state.won[family]=true;for(const i of joined)state.cells[i]=-1;}
 return {state,joined,complete};
}

export function slide(s:State,ids:number[],dx:number,dy:number){
 let landing=s,distance=0;
 while(canShift(landing,ids,dx,dy)){landing=shifted(landing,ids,dx,dy);distance++;}
 const contacts:{id:number;other:number}[]=[];
 for(const id of ids){
  const cell=landing.cells[id],x=cx(cell)+dx,y=cy(cell)+dy,other=landing.cells.indexOf(y*8+x);
  if(grid[y]?.[x]!=='#')contacts.push({id,other:-1});
  else if(other>=0&&!ids.includes(other))contacts.push({id,other});
 }
 return {landing,distance,contacts};
}
