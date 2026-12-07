import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Harvest,BAG_SIZE,contactAt} from '../assets/scripts/features/harvest/Harvest.ts';
import {prepareField} from '../assets/scripts/features/harvest/HarvestCampaign.ts';
import {Transport,pixelField} from '../assets/scripts/features/harvest/HarvestTransport.ts';
import {CAMPAIGN_LEVELS,RESTAURANTS} from '../assets/scripts/features/kitchen/CampaignData.ts';
import {initialState,move,validateLevel} from '../assets/scripts/features/kitchen/Rules.ts';
import {solve} from '../assets/scripts/features/kitchen/Solver.ts';

const root='assets/resources/art/latest/harvest/butterfly';
export const patterns=async belt=>JSON.parse(await readFile(root+'/'+(belt?'pixel-fields':'campaign')+'.json','utf8'));
function sweep(game,radius,a,b,pick){
 const hits=[];
 for(const [i,p] of game.plants.entries()){
  if(p.picked)continue;
  const t=contactAt(...a,...b,p.x,p.y,radius);
  if(Number.isFinite(t))hits.push({i,t});
 }
 hits.sort((a,b)=>a.t-b.t);
 for(const hit of hits)if(game.status==='playing')pick(hit.i);
}

// Walk the available half-cell aisles to a visible jar colour. Every segment uses the same swept pickup as a finger drag.
export function bagRoute(pattern){
 const field=prepareField(pattern),game=new Harvest(field),radius=field.pickupRadius,half=field.pitch/2;
 let position=[-296,-206],distance=0,peak=0;
 const points=[];
 function walk(to){
  assert.ok(to[0]>=-308&&to[0]<=308&&to[1]>=-218&&to[1]<=398,'Unreachable input '+to);
  if(to[0]===position[0]&&to[1]===position[1])return;
  distance+=Math.hypot(to[0]-position[0],to[1]-position[1]);
  sweep(game,radius,position,to,i=>{game.pick(i);peak=Math.max(peak,game.load);});
  points.push(to);position=to;
 }
 walk([-308,-206]);
 let aisleX=-308;
 while(game.status==='playing'){
  const available=game.plants.filter(p=>!p.picked&&game.jars.some(j=>j.color===p.color));
  assert.ok(available.length,'No jar can receive a remaining grain');
  const length=p=>Math.abs(p.x-position[0])+Math.abs(p.y-position[1]);
  const target=available.reduce((best,p)=>length(p)<length(best)?p:best);
  walk([aisleX,position[1]]);walk([aisleX,target.y+half]);walk([target.x,target.y+half]);walk([target.x,target.y]);
  assert.ok(target.picked);
  aisleX=target.x+half;
 }
 assert.equal(game.status,'won');assert.equal(game.collected,game.plants.length);assert.ok(peak<BAG_SIZE);
 return {points,summary:{name:pattern.name,plants:game.collected,jars:field.queue.length,jarMax:Math.max(...field.queue.map(j=>j.size)),bagCapacity:BAG_SIZE,peakBag:peak,pathUnits:Math.round(distance),segments:points.length}};
}

export function beltRoute(pattern,speed=64){
 const field=pixelField(pattern),game=new Harvest(field),transport=new Transport(game,field.capacity);
 // Start at the actual actor spawn, go around the field edge, then sweep the alternating rows.
 const points=[[308,8],[308,398],...field.route.map(p=>[p.x-308,398-p.y])];
 const blocked=[0,0,0],dt=.04,sealTime=1.40;
 let position=[200,8],time=0,peak=0,delivered=0;
 function advance(){
  time+=dt;
  transport.step(dt,(_p,slot,d)=>{delivered++;if(d.full)blocked[slot]=time+sealTime;},slot=>time>=blocked[slot]);
 }
 for(const to of points){
  const from=position,dx=to[0]-from[0],dy=to[1]-from[1];
  const steps=Math.ceil(Math.hypot(dx,dy)/(speed*dt));
  for(let j=1;j<=steps;j++){
   const next=[from[0]+dx*j/steps,from[1]+dy*j/steps];
   sweep(game,field.pickupRadius,position,next,i=>{transport.collect(i);peak=Math.max(peak,transport.pieces.length);});
   assert.notEqual(game.status,'lost',pattern.name+' reached the limit '+transport.capacity+' at '+game.collected);
   advance();position=next;
  }
 }
 for(let i=0;i<4500&&game.status==='playing';i++)advance();
 assert.equal(game.status,'won',pattern.name);assert.equal(delivered,game.plants.length);
 return {points,summary:{name:pattern.name,plants:game.collected,jars:field.queue.length,jarMax:Math.max(...field.queue.map(j=>j.size)),beltCapacity:field.capacity,peakBelt:peak,seconds:Math.round(time),speed,jarSealSeconds:sealTime}};
}

function verifyRestaurant(){
 const rows=CAMPAIGN_LEVELS.map(l=>{
  assert.deepEqual(validateLevel(l),[]);
  const shortest=solve(l);assert.equal(shortest.status,'optimal','level '+l.id);assert.equal(shortest.path.length,l.optimal);
  let state=initialState(l);for(const d of l.solution)state=move(l,state,d).state;
  assert.equal(state.status,'won','level '+l.id);assert.equal(state.steps,l.optimal);assert.ok(state.steps<=l.budget);
  return {id:l.id,steps:state.steps,budget:l.budget,visited:shortest.visited};
 });
 const phases=[];
 for(let start=0;start<rows.length;start+=40){
  const group=rows.slice(start,start+40),steps=group.map(l=>l.steps),margin=group.map(l=>l.budget-l.steps);
  phases.push({first:group[0].id,last:group.at(-1).id,min:Math.min(...steps),max:Math.max(...steps),mean:Number((steps.reduce((a,b)=>a+b)/steps.length).toFixed(2)),budgetSlack:[Math.min(...margin),Math.max(...margin)],visitedRange:[Math.min(...group.map(l=>l.visited)),Math.max(...group.map(l=>l.visited))]});
 }
 return {levels:rows.length,restaurants:RESTAURANTS.map(r=>({name:r.name,levels:r.levelIds.length})),phases};
}

if(import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const report={restaurant:verifyRestaurant(),belt:(await patterns(true)).map(p=>beltRoute(p).summary),bag:(await patterns(false)).map(p=>bagRoute(p).summary)};
 const json=JSON.stringify(report,null,2)+'\n';
 if(process.argv.includes('--record'))await writeFile('docs/verification/restaurant-harvest-difficulty.json',json);
 console.log(json);
}
