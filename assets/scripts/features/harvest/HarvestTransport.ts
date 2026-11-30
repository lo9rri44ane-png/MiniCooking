import {Harvest,contactAt} from './Harvest';
import type {Pattern,Target} from './HarvestCampaign';

export const palette=['#EABD4F','#CE6A62','#6885AF','#86AA72','#E49654','#E9DEC6'];
export const outlets=[-209,0,209];
export function pixelField(pattern:Pattern){
    const rows=pattern.fineRows?.length??pattern.rows.length*3,cols=pattern.fineRows?.[0].length??pattern.rows[0].length*3;
    const pitch=584/Math.max(rows,cols),pickupRadius=32;
    const plants:{x:number;y:number;color:string}[]=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
        const color=pattern.fineRows?.[r]?.[c]??pattern.rows[Math.floor(r/3)][Math.floor(c/3)];
        // A staggered row packs round fruit tightly. Use the same centres for input and rendering.
        const stagger=(r%2-.5)*.36, jitter=Math.sin(r*71+c*37)*.055;
        plants.push({x:308+(c+.5-cols/2+stagger+jitter)*pitch,y:308+(r+.5-rows/2+Math.sin(c*23+r*41)*.055)*pitch,color});
    }
    // Schedule jars in the order that batches ripen along a continuous lawnmower sweep.
    const colors='YRBGOW',counts=Array<number>(6).fill(0),queue:Target[]=[];
    const seen=new Set<number>(),route=[{x:0,y:0}];
    for(let r=0;r<rows;r+=2){
        const y=plants[r*cols].y,end=r%4===0?616:0;
        route.push({x:616-end,y},{x:end,y});
    }
    if(rows%2===0)route.push({x:route[route.length-1].x,y:plants[plants.length-1].y},{x:616-route[route.length-1].x,y:plants[plants.length-1].y});
    for(let k=1;k<route.length;k++){
        const a=route[k-1],b=route[k];
        const hits=plants.map((p,i)=>({i,t:seen.has(i)?Infinity:contactAt(a.x,a.y,b.x,b.y,p.x,p.y,pickupRadius)})).filter(h=>Number.isFinite(h.t)).sort((x,y)=>x.t-y.t);
        for(const h of hits){
            seen.add(h.i);const color=plants[h.i].color,i=colors.indexOf(color);
            if(++counts[i]===pattern.capacity){queue.push({color,size:counts[i]});counts[i]=0;}
        }
    }
    if(seen.size!==plants.length)throw Error('收割路线未覆盖整幅图案');
    counts.forEach((size,i)=>{if(size)queue.push({color:colors[i],size});});
    return {cols,rows,name:pattern.name,plants,pitch,pickupRadius,queue,lanes:[0,1,2].map(i=>queue.filter((_,k)=>k%3===i)),route,
        capacity:Math.max(180,pattern.capacity*4)};
}
export interface Payload {id:number;color:number;x:number;y:number;distance:number;lift:number;vy:number;age:number;angle:number;size:number;entry:number;}
// Two straight runs joined by semicircular ends, inside the glass trough.
const halfRun=285,radius=19,straight=2*halfRun,arc=Math.PI*radius;
export const beltLength=2*(straight+arc),beltSpeed=310;
export function beltPosition(distance:number){
    let d=distance%beltLength;
    if(d<straight)return {x:halfRun-d,y:-radius};
    d-=straight;
    if(d<arc)return {x:-halfRun-radius*Math.sin(d/radius),y:-radius*Math.cos(d/radius)};
    d-=arc;
    if(d<straight)return {x:-halfRun+d,y:radius};
    d-=straight;
    return {x:halfRun+radius*Math.sin(d/radius),y:radius*Math.cos(d/radius)};
}
export class Transport {
    readonly pieces:Payload[]=[];
    readonly game:Harvest;readonly capacity:number;
    private complete?:()=>boolean;
    constructor(game:Harvest,capacity:number,complete?:()=>boolean){this.game=game;this.capacity=capacity;this.complete=complete;}
    get harvestComplete(){return this.complete?this.complete():this.game.collected===this.game.plants.length;}
    get speedMultiplier(){return this.harvestComplete?2:1;}
    collect(id:number,entryX?:number){
        const g=this.game,p=g.plants[id];if(g.status!=='playing'||p.picked)return;
        p.picked=true;g.collected++;
        const seed=(id*37%101)/101;
        const custom=entryX!==undefined;
        const x=custom?Math.max(-halfRun,Math.min(halfRun,entryX)):halfRun-seed*18;
        const distance=custom?straight+arc+x+halfRun:seed*18;
        const item={id,color:p.color,x,y:39,distance,lift:custom?20:39+radius,vy:10+seed*43,age:0,angle:id*137%360,size:17+seed*6,entry:custom?0:.18+seed*.11};
        this.pieces.push(item);
        if(this.pieces.length>=this.capacity)g.status='lost';
        return item;
    }
    step(dt:number,onDrop:(p:Payload,slot:number,d:ReturnType<Harvest['fillOne']>)=>void,ready:(i:number)=>boolean=()=>true){
        const heights=new Float32Array(Math.ceil(beltLength/16));
        for(let i=0;i<this.pieces.length;){
            const p=this.pieces[i];p.age+=dt;if(p.age<p.entry){i++;continue;}
            const old=p.distance,travel=dt*beltSpeed*this.speedMultiplier;
            p.distance=(old+travel)%beltLength;
            const path=beltPosition(p.distance),bin=Math.floor(p.distance/16);
            const floor=Math.min(17,heights[bin]);
            p.vy-=dt*530;p.lift+=dt*p.vy;
            if(p.lift<=floor){p.lift=floor;p.vy=p.vy< -56?-p.vy*.26:0;}
            if(p.lift<floor+3)heights[bin]=Math.min(17,p.lift+p.size*.32);
            p.x=path.x;p.y=path.y+p.lift;p.angle+=dt*(p.vy?80:15);
            // Only the front run feeds jars. Crossings survive the lap boundary.
            const slot=outlets.findIndex((x,j)=>{
                const ahead=(halfRun-x-old+beltLength)%beltLength;
                return ahead>0&&ahead<=travel&&this.game.jars[j].color===p.color&&ready(j);
            });
            if(slot>=0&&this.game.status==='playing'){
                const d=this.game.fillOne(slot);this.pieces.splice(i,1);onDrop(p,slot,d);continue;
            }i++;
        }
        if(this.game.status==='playing'&&this.harvestComplete&&!this.pieces.length)this.game.status='won';
    }
}
