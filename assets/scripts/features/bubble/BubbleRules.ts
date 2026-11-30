export interface Point {x:number;y:number}
export interface Bubble {id:number;row:number;col:number;color:number}
export interface BubbleConfig {left:number;right:number;top:number;bottom:number;radius:number;match:number}
export class BubbleBoard {
 readonly config:BubbleConfig;
 readonly bubbles:Bubble[];
 private nextId:number;
 constructor(initial:Bubble[],config:Partial<BubbleConfig>={}){
  this.config={left:-320,right:320,top:520,bottom:-300,radius:22,match:3,...config};
  const c=this.config;if(!Object.values(c).every(Number.isFinite)||c.radius<=0||c.right-c.left<4*c.radius||c.top<=c.bottom||c.match<2)throw Error('无效气泡参数');
  this.bubbles=initial.map(b=>({...b}));this.nextId=Math.max(0,...initial.map(b=>b.id))+1;
  const keys=new Set<string>(),ids=new Set<number>();for(const b of this.bubbles){const k=b.row+','+b.col;if(!Number.isInteger(b.id)||!Number.isInteger(b.color)||b.color<0||!this.inBounds(b.row,b.col)||keys.has(k)||ids.has(b.id))throw Error('无效气泡布局');keys.add(k);ids.add(b.id);}
 }
 center(row:number,col:number):Point{const c=this.config;return{x:c.left+c.radius+(col+(row%2)*.5)*2*c.radius,y:c.top-c.radius-row*Math.sqrt(3)*c.radius};}
 inBounds(row:number,col:number){if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0)return false;const p=this.center(row,col),c=this.config;return p.x<=c.right-c.radius+.001&&p.y>=c.bottom+c.radius;}
 neighbors(row:number,col:number){const offset=row%2===0?-1:0;return [[row,col-1],[row,col+1],[row-1,col+offset],[row-1,col+offset+1],[row+1,col+offset],[row+1,col+offset+1]].filter(([r,c])=>this.inBounds(r,c)).map(([row,col])=>({row,col}));}
 private at(row:number,col:number){return this.bubbles.find(b=>b.row===row&&b.col===col);}
 trace(origin:Point,direction:Point):{points:Point[];cell?:{row:number;col:number}}{
  const c=this.config,points=[{...origin}],length=Math.hypot(direction.x,direction.y);
  if(![origin.x,origin.y,direction.x,direction.y].every(Number.isFinite)||length<.001||direction.y<=0||origin.x<c.left+c.radius||origin.x>c.right-c.radius||origin.y>=c.top-c.radius||origin.y<c.bottom)return {points};
  if(this.bubbles.some(b=>{const q=this.center(b.row,b.col);return Math.hypot(q.x-origin.x,q.y-origin.y)<2*c.radius-.01;}))return {points};
  let p={...origin},dx=direction.x/length,dy=direction.y/length;
  for(let bounce=0;bounce<12;bounce++){
   const wall=dx>0?(c.right-c.radius-p.x)/dx:dx<0?(c.left+c.radius-p.x)/dx:Infinity;
   let distance=(c.top-c.radius-p.y)/dy,hit:Bubble|undefined;
   for(const b of this.bubbles){const q=this.center(b.row,b.col),ox=p.x-q.x,oy=p.y-q.y,projection=ox*dx+oy*dy,disc=projection*projection-(ox*ox+oy*oy-4*c.radius*c.radius);if(disc<0)continue;const t=-projection-Math.sqrt(disc);if(t>=-.001&&t<distance){distance=Math.max(0,t);hit=b;}}
   if(wall<distance-.001){p={x:p.x+wall*dx,y:p.y+wall*dy};points.push({...p});dx=-dx;continue;}
   p={x:p.x+distance*dx,y:p.y+distance*dy};points.push({...p});
   const candidates=hit?this.neighbors(hit.row,hit.col):Array.from({length:Math.ceil((c.right-c.left)/(2*c.radius))},(_,col)=>({row:0,col}));
   const empty=candidates.filter(q=>this.inBounds(q.row,q.col)&&!this.at(q.row,q.col)).sort((a,b)=>{const u=this.center(a.row,a.col),v=this.center(b.row,b.col);return Math.hypot(u.x-p.x,u.y-p.y)-Math.hypot(v.x-p.x,v.y-p.y);});
   // Snap along the contacted sphere's outer circumference, never through it
   // or a neighboring sphere. Append the real grid center for flight playback.
   const clear=(a:Point,z:Point)=>this.bubbles.every(b=>{const q=this.center(b.row,b.col),vx=z.x-a.x,vy=z.y-a.y,d=vx*vx+vy*vy,t=d?Math.max(0,Math.min(1,((q.x-a.x)*vx+(q.y-a.y)*vy)/d)):0;return Math.hypot(a.x+t*vx-q.x,a.y+t*vy-q.y)>=2*c.radius-.02;});
   for(const cell of empty){
    const end=this.center(cell.row,cell.col),route:Point[]=[];
    if(hit){const q=this.center(hit.row,hit.col),a=Math.atan2(p.y-q.y,p.x-q.x),z=Math.atan2(end.y-q.y,end.x-q.x);let delta=z-a;while(delta>Math.PI)delta-=2*Math.PI;while(delta< -Math.PI)delta+=2*Math.PI;
     const steps=Math.max(1,Math.ceil(Math.abs(delta)/.025));for(let i=1;i<steps;i++){const angle=a+delta*i/steps;route.push({x:q.x+Math.cos(angle)*2*c.radius,y:q.y+Math.sin(angle)*2*c.radius});}
    }route.push(end);
    let previous=p;let valid=true;for(const q of route){if(q.x<c.left+c.radius-.01||q.x>c.right-c.radius+.01||!clear(previous,q)){valid=false;break;}previous=q;}
    if(valid)return {points:[...points,...route],cell};
   }
   return {points};
  }return {points};
 }
 shoot(origin:Point,direction:Point,color:number){
  const trace=this.trace(origin,direction),result:{valid:boolean;added?:Bubble;removed:Bubble[];dropped:Bubble[];path:Point[]}={valid:false,removed:[],dropped:[],path:trace.points};
  if(!trace.cell||!Number.isInteger(color)||color<0)return result;
  const added={id:this.nextId++,...trace.cell,color};this.bubbles.push(added);result.valid=true;result.added=added;
  const connected=(seed:Bubble[],same?:number)=>{const seen=new Set(seed.map(b=>b.id)),queue=[...seed];for(let i=0;i<queue.length;i++)for(const q of this.neighbors(queue[i].row,queue[i].col)){const b=this.at(q.row,q.col);if(b&&!seen.has(b.id)&&(same===undefined||b.color===same)){seen.add(b.id);queue.push(b);}}return seen;};
  const cluster=connected([added],color);if(cluster.size<this.config.match)return result;
  result.removed=this.bubbles.filter(b=>cluster.has(b.id));this.bubbles.splice(0,this.bubbles.length,...this.bubbles.filter(b=>!cluster.has(b.id)));
  const anchored=connected(this.bubbles.filter(b=>b.row===0));result.dropped=this.bubbles.filter(b=>!anchored.has(b.id));this.bubbles.splice(0,this.bubbles.length,...this.bubbles.filter(b=>anchored.has(b.id)));return result;
 }
}

export function makeBubbleLevel(index=0):Bubble[]{const board=new BubbleBoard([]),out:Bubble[]=[];let id=1;for(let row=0;row<14+Math.min(2,index);row++)for(let col=0;board.inBounds(row,col);col++){if(row>4&&col%6>3)continue;out.push({id:id++,row,col,color:(Math.floor(col/3)+Math.floor(row/3)+index)%3});}return out;}


