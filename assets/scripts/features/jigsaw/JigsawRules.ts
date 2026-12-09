export const grid=['..#.....','..#.#...','#####.##','.#######','#####...','.####...','####....','########'];
export const targets=[22,48]; // upper left of each 2x2 goal (row * 8 + column)
export interface Puzzle {key:string;cols:number;rows:number;target:number}
export interface Barrier {from:number;to:number;kind:'cookie'|'gate'|'oneway';family?:number}
export interface Level {grid:string[];puzzles:Puzzle[];barriers:Barrier[];cells:number[];moves:number}
const original = [
 {cells:[30,22,28,23,26,49,10,62],moves:38},
 {cells:[30,22,28,25,33,49,10,62],moves:25},
 {cells:[30,22,18,23,27,60,10,62],moves:22},
 {cells:[27,22,50,2,26,49,29,62],moves:27},
 {cells:[60,22,28,50,26,49,58,62],moves:31}
];
export const levels:Level[]=original.map(l=>({...l,grid,puzzles:['hamster','parrot'].map((key,i)=>({key,cols:2,rows:2,target:targets[i]})),barriers:[]}));
levels.push(
 // Level 6
 {
  grid:["######..","########",".##.####","#######.","########",".#.#.#.#","########",".#######"],
  puzzles:[{"key":"hamster","cols":2,"rows":2,"target":0},{"key":"bear","cols":2,"rows":2,"target":54}],
  barriers:[{"kind":"oneway","from":50,"to":51}],
  cells:[3,21,10,12,53,38,35,55],moves:20
 },
 // Level 7
 {
  grid:["#######.","######.#","#...####",".##.##.#","##.###.#","#..#.###","########","###.#.##"],
  puzzles:[{"key":"parrot","cols":2,"rows":2,"target":0},{"key":"cat","cols":2,"rows":2,"target":54}],
  barriers:[{"kind":"cookie","from":8,"to":16}],
  cells:[3,11,10,9,52,39,46,54],moves:21
 },
 // Level 8
 {
  grid:["########","####.###",".##.####","####.#.#",".###..#.","##..###.","########","#####..#"],
  puzzles:[{"key":"bear","cols":2,"rows":2,"target":6},{"key":"rabbit","cols":3,"rows":2,"target":48}],
  barriers:[{"kind":"gate","from":22,"to":23,"family":1}],
  cells:[6,14,20,31,18,52,55,40,49,58],moves:22
 },
 // Level 9
 {
  grid:["##....##","##.#####","####.#.#","#..#.#..","##.#####","##.#####","#.######","#..#####"],
  puzzles:[{"key":"cat","cols":2,"rows":2,"target":6},{"key":"fox","cols":3,"rows":2,"target":53}],
  barriers:[{"kind":"oneway","from":60,"to":61}],
  cells:[15,53,12,23,51,46,44,60,54,62],moves:22
 },
 // Level 10
 {
  grid:["########","########","##.#####","#####..#","##.##.##","####..##","######.#","########"],
  puzzles:[{"key":"hamster","cols":2,"rows":2,"target":0},{"key":"rabbit","cols":3,"rows":2,"target":48}],
  barriers:[{"kind":"cookie","from":40,"to":32}],
  cells:[50,17,52,16,40,33,42,56,41,48],moves:23
 },
 // Level 11
 {
  grid:[".#.#####","##.#####","##..#.##","########","#####..#",".######.","#####.##","###..###"],
  puzzles:[{"key":"parrot","cols":2,"rows":2,"target":6},{"key":"fox","cols":3,"rows":2,"target":24},{"key":"bear","cols":2,"rows":2,"target":54}],
  barriers:[{"kind":"gate","from":25,"to":17,"family":0}],
  cells:[12,30,44,28,16,33,35,32,49,51,45,55,46,62],moves:24
 },
 // Level 12
 {
  grid:["####.###","#..#####","###.###.","#####.##","#.####.#",".#######","######.#","#####.##"],
  puzzles:[{"key":"cat","cols":2,"rows":2,"target":6},{"key":"turtle","cols":4,"rows":2,"target":48}],
  barriers:[{"kind":"oneway","from":50,"to":51}],
  cells:[13,22,30,15,49,45,42,60,48,57,51,27],moves:24
 },
 // Level 13
 {
  grid:["########","######.#","########","##..####","##..####",".##..##.","########","#####.##"],
  puzzles:[{"key":"rabbit","cols":3,"rows":2,"target":0},{"key":"bear","cols":2,"rows":2,"target":24},{"key":"cat","cols":2,"rows":2,"target":54}],
  barriers:[{"kind":"cookie","from":33,"to":41}],
  cells:[8,1,4,20,17,11,24,21,33,25,38,59,62,52],moves:25
 },
 // Level 14
 {
  grid:["#######.","####.###","#.######","##.####.","######.#",".#.#####","##.#####",".#######"],
  puzzles:[{"key":"otter","cols":4,"rows":2,"target":0},{"key":"fox","cols":3,"rows":2,"target":53}],
  barriers:[{"kind":"gate","from":61,"to":62,"family":0}],
  cells:[16,1,27,3,33,9,36,22,62,46,39,52,55,63],moves:26
 },
 // Level 15
 {
  grid:["#####.##","#######.","####.#.#","#####.##","########",".#..####",".#.##.##","########"],
  puzzles:[{"key":"fox","cols":3,"rows":2,"target":0},{"key":"cat","cols":2,"rows":2,"target":30},{"key":"parrot","cols":2,"rows":2,"target":54}],
  barriers:[{"kind":"oneway","from":23,"to":31}],
  cells:[9,41,2,12,57,28,31,39,25,38,46,55,62,45],moves:26
 },
 // Level 16
 {
  grid:["####.###","########","########","########",".##.#.##","########","##..##.#","####..##"],
  puzzles:[{"key":"turtle","cols":4,"rows":2,"target":0},{"key":"cat","cols":2,"rows":2,"target":30},{"key":"bear","cols":2,"rows":2,"target":48}],
  barriers:[{"kind":"cookie","from":39,"to":47},{"kind":"gate","from":21,"to":29,"family":0}],
  cells:[2,18,34,11,16,17,20,14,30,15,46,12,48,41,49,58],moves:27
 },
 // Level 17
 {
  grid:["#.######","###.####","########","##.#####","###.####",".###.##.","##.###..","########"],
  puzzles:[{"key":"otter","cols":4,"rows":2,"target":4},{"key":"rabbit","cols":3,"rows":2,"target":29},{"key":"hamster","cols":2,"rows":2,"target":48}],
  barriers:[{"kind":"gate","from":30,"to":22,"family":0},{"kind":"oneway","from":23,"to":22}],
  cells:[27,18,4,22,12,5,21,15,29,37,31,51,53,38,48,49,56,58],moves:28
 },
 // Level 18
 {
  grid:["###..#..","#######.","########","#######.","########","###.##.#","######.#","########"],
  puzzles:[{"key":"rabbit","cols":3,"rows":2,"target":0},{"key":"turtle","cols":4,"rows":2,"target":24},{"key":"cat","cols":2,"rows":2,"target":48}],
  barriers:[{"kind":"oneway","from":32,"to":33},{"kind":"cookie","from":27,"to":35}],
  cells:[9,1,27,11,25,18,24,49,26,19,48,51,38,55,16,35,59,44],moves:28
 },
 // Level 19
 {
  grid:["###..###","########","#####.##","###.####",".#######","##.##.##","########","########"],
  puzzles:[{"key":"fox","cols":3,"rows":2,"target":0},{"key":"otter","cols":4,"rows":2,"target":28},{"key":"parrot","cols":2,"rows":2,"target":54}],
  barriers:[{"kind":"cookie","from":62,"to":61},{"kind":"gate","from":10,"to":9,"family":1}],
  cells:[0,8,2,26,20,6,28,37,15,39,59,43,35,38,51,22,47,61],moves:29
 },
 // Level 20
 {
  grid:["######..","#####.##","..######","###.####","########","########","########","########"],
  puzzles:[{"key":"otter","cols":4,"rows":2,"target":0},{"key":"turtle","cols":4,"rows":2,"target":28},{"key":"rabbit","cols":3,"rows":2,"target":48}],
  barriers:[{"kind":"gate","from":38,"to":46,"family":2},{"kind":"oneway","from":20,"to":28}],
  cells:[1,3,19,5,0,9,11,4,35,21,23,15,52,37,20,39,32,49,54,33,25,53],moves:30
 }
);
export const first=(level=0)=>({level,broken:[] as number[],cells:[...levels[level].cells],moves:levels[level].moves,won:levels[level].puzzles.map(()=>false)});
export type State=ReturnType<typeof first>;
export function familyOf(level:number,id:number){
 let end=0;
 return levels[level].puzzles.findIndex(p=>(end+=p.cols*p.rows)>id);
}
export function pieceIndex(level:number,id:number){
 let local=id;
 for(const p of levels[level].puzzles){if(local<p.cols*p.rows)return local;local-=p.cols*p.rows;}
 return -1;
}
const cx=(v:number)=>v%8,cy=(v:number)=>Math.floor(v/8);
export function linked(s:State,id:number):number[]{
 const family=familyOf(s.level,id),p=levels[s.level].puzzles[family],start=id-pieceIndex(s.level,id);
 const found=new Set([id]),pending=[id];
 while(pending.length){
  const a=pending.pop()!,local=a-start;
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const x=local%p.cols+dx,y=Math.floor(local/p.cols)+dy,b=start+y*p.cols+x;
   if(x<0||x>=p.cols||y<0||y>=p.rows||found.has(b)||s.cells[b]<0)continue;
   if(cx(s.cells[b])-cx(s.cells[a])===dx&&cy(s.cells[b])-cy(s.cells[a])===dy){found.add(b);pending.push(b);}
  }
 }return Array.from(found).sort((a,b)=>a-b);
}
function blocked(s:State,from:number,to:number){
 return levels[s.level].barriers.findIndex((b,i)=>{
  if(b.kind==='oneway')return b.from===to&&b.to===from;
  if(!((b.from===from&&b.to===to)||(b.to===from&&b.from===to)))return false;
  return b.kind==='cookie'?!s.broken.includes(i):!s.won[b.family!];
 });
}
export function canShift(s:State,ids:number[],dx:number,dy:number){
 if(Math.abs(dx)+Math.abs(dy)!==1)return false;
 return ids.every(id=>{const from=s.cells[id],x=cx(from)+dx,y=cy(from)+dy,to=y*8+x;
  return levels[s.level].grid[y]?.[x]==='#'&&blocked(s,from,to)<0&&!s.cells.some((p,i)=>p===to&&!ids.includes(i));});
}
export function shifted(s:State,ids:number[],dx:number,dy:number):State{
 return {...s,cells:s.cells.map((p,i)=>ids.includes(i)?p+dy*8+dx:p)};
}
export function settle(before:State,drag:State,ids:number[]){
 const id=ids[0],f=familyOf(before.level,id),p=levels[before.level].puzzles[f],joined=linked(drag,id);
 if(drag.cells[id]===before.cells[id])return {state:before,joined,complete:false};
 const complete=joined.length===p.cols*p.rows&&joined.every(i=>{
  const j=pieceIndex(before.level,i);return drag.cells[i]===p.target+j%p.cols+8*Math.floor(j/p.cols);
 });
 const state={...drag,cells:[...drag.cells],won:[...drag.won],moves:before.moves-1};
 if(complete){state.won[f]=true;for(const i of joined)state.cells[i]=-1;}
 return {state,joined,complete};
}
export function slide(s:State,ids:number[],dx:number,dy:number){
 let landing=s,distance=0;
 while(canShift(landing,ids,dx,dy)){landing=shifted(landing,ids,dx,dy);distance++;}
 const contacts:{id:number;other:number;barrier?:number}[]=[],broken=new Set(s.broken);
 for(const id of ids){
  const cell=landing.cells[id],x=cx(cell)+dx,y=cy(cell)+dy,to=y*8+x,other=landing.cells.indexOf(to),wall=blocked(s,cell,to);
  if(levels[s.level].grid[y]?.[x]!=='#')contacts.push({id,other:-1});
  else if(wall>=0){contacts.push({id,other:-1,barrier:wall});if(distance&&levels[s.level].barriers[wall].kind==='cookie')broken.add(wall);}
  else if(other>=0&&!ids.includes(other))contacts.push({id,other});
 }
 if(broken.size!==s.broken.length)landing={...landing,broken:Array.from(broken)};
 return {landing,distance,contacts};
}
