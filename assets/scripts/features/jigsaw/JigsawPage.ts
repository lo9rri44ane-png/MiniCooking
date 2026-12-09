import {prepareJigsawOpening} from './JigsawOpening';
import {touchLocal,coverScreen,coverShade} from '../../framework/cocos/ScreenBackdrop';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {registerCollectionRound,settleCollectionRound} from '../kitchen/SharedEnergy';
import {riverClears,settleRiverGame} from '../kitchen/RiverGameLink';
import {levelSelection,selectFrames,plate} from '../kitchen/LevelSelection';
import {BlockInputEvents,Button,Color,EventTouch,Graphics,Mask,Node,resources,Sprite,SpriteFrame,tween,Tween,UIOpacity,UITransform,Vec3} from 'cc';
import {UIService,uiNode} from '../../framework/cocos/UIService';
import {choicePanel,label,root} from '../kitchen/KitchenUI';
import {KitchenSound} from '../kitchen/KitchenSound';
import {slide,first,levels,familyOf,pieceIndex,linked,settle,State} from './JigsawRules';

const step=84,left=-294,top=300;
const titles:Record<string,string>={hamster:'草莓仓鼠',parrot:'鹦鹉',rabbit:'兔子',fox:'狐狸',bear:'小熊',cat:'小猫',turtle:'小龟',otter:'水獭'};
// The sprite exporter uses these same pigments when compositing the 44 puzzle faces.
const tileColour:Record<string,string>={
 hamster:'#ACC49B',parrot:'#E1A07F',rabbit:'#D9A6AB',fox:'#86B5A5',
 bear:'#D4B569',cat:'#BDABC0',turtle:'#8FB8BD',otter:'#D8BC97'
};
const pos=(c:number)=>new Vec3(left+c%8*step,top-Math.floor(c/8)*step);
const tint=(hex:string)=>new Color().fromHEX(hex);
const common=['background','counter','shelf','plinth','tile','undo','restart','wand','slide-glow'];
const pictureKeys=(k:string,count:number)=>[k+'-guide',k+'-shadow',...Array.from({length:count},(_,i)=>k+'-q'+i)];
const mechanismArt={
 oneway:['rail-arrow','rail-star'],cookie:['rail-cookie','crumb-a','crumb-b','crumb-c'],
 gate:['rail-locked','rail-open-lock','rail-open-left','rail-open-right','rail-star']
};
function pathFor(k:string){return 'art/latest/jigsaw/'+k;}
export const jigsawPaths=Array.from(new Set([...common,...Object.values(mechanismArt).flat(),...levels.flatMap(l=>l.puzzles.flatMap(p=>pictureKeys(p.key,p.cols*p.rows)))]),pathFor);
function load(k:string):Promise<SpriteFrame>{
 return new Promise((res,rej)=>resources.load(pathFor(k)+'/spriteFrame',SpriteFrame,(e,a)=>e?rej(e):res(a)));
}
export function registerJigsaw(ui:UIService){
 let selected=0,listPage=0;
 const perPage=12;
 function startLevel(index:number){selected=index;listPage=Math.floor(index/perPage);void ui.go('jigsaw-play').catch(error=>{console.error(error);ui.notify('修补关卡加载失败，请再点一次');});}
 ui.register('jigsaw-select',()=>{
  const cleared=new Set(riverClears('trade'));
  const tiles=levels.map((_,index)=>({number:index+1,current:index===selected,cleared:cleared.has('repair-'+(index+1)),run:()=>startLevel(index)}));
  return levelSelection('JigsawSelect','jigsaw',tiles.slice(listPage*perPage,(listPage+1)*perPage),()=>void ui.go('town-market'),{
   page:listPage,pages:Math.ceil(levels.length/perPage),changePage:i=>{listPage=i;void ui.go('jigsaw-select');}
  });
 });
 registerCollectionRound(ui,'jigsaw-play','jigsaw-select',async()=>{
  const level=selected,skin=await selectFrames(['header']);
  const {grid,puzzles,barriers}=levels[level],animals=puzzles.map(p=>p.key);
  const groupOf=(id:number)=>familyOf(level,id),part=(id:number)=>pieceIndex(level,id);
  const keys=Array.from(new Set([...common,...barriers.flatMap(b=>mechanismArt[b.kind]),...puzzles.flatMap(p=>pictureKeys(p.key,p.cols*p.rows))]));
  const stands=animals.map((_,i)=>(i-(animals.length-1)/2)*Math.min(114,582/animals.length));
  function shape(f:number){
   const {target,cols,rows}=puzzles[f],p=pos(target),w=cols*step,h=rows*step;
   return {w,h,x:p.x+(w-step)/2,y:p.y-(h-step)/2};
  }
  function shade(f:number,lightness:number){
   const base=tint(tileColour[animals[f]]),end=lightness<0?0:255,amount=Math.abs(lightness);
   return new Color(Math.round(base.r+(end-base.r)*amount),Math.round(base.g+(end-base.g)*amount),Math.round(base.b+(end-base.b)*amount));
  }
  function finalKey(f:number){return animals[f]+'-guide';}
  const frames=await Promise.all(keys.map(load)),art=new Map(keys.map((k,i)=>[k,frames[i]]));
  const page=root('JigsawPage'),sound=new KitchenSound();
  function pic(parent:Node,key:string,x:number,y:number,w:number,h=w,name=key){
   const frame=art.get(key)!,size=frame.originalSize,k=Math.min(w/size.width,h/size.height);
   const n=uiNode(parent,name,x,y,w,h),s=n.getComponent(Sprite)??n.addComponent(Sprite);
   s.type=Sprite.Type.SIMPLE;s.spriteFrame=frame;s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;n.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);return n;
  }
  function button(n:Node,run:()=>void){n.addComponent(Button);n.on(Button.EventType.CLICK,run);}
  coverScreen(pic(page,'background',0,0,720,1280));
  illustratedNav(page,'back','选关',-263,563,()=>void ui.go('jigsaw-select'));
  const stage=plate(page,'Stage',skin.get('header')!,0,574,216,57);
  label(stage,'第'+(level+1)+'关',0,0,176,47,33,'#56351F').isBold=true;
  pic(page,'counter',278,568,148,86);
  label(page,'步数',260,583,54,26,19,'#674C36').isBold=true;
  const moves=label(page,String(levels[level].moves),278,552,112,42,33,'#583B28');moves.isBold=true;
  pic(page,'shelf',0,450,686,110);
  const badges=animals.map((k,i)=>{
   pic(page,'plinth',stands[i],422,108,36);
   return pic(page,k+'-shadow',stands[i],457,83,83*puzzles[i].rows/puzzles[i].cols,'Shelf-'+k);
  });
  const board=uiNode(page,'Board',0,0,680,700);
  const outline=board.addComponent(Graphics);
  const playable:number[]=[];
  grid.forEach((row,y)=>Array.from(row).forEach((s,x)=>{if(s==='#')playable.push(y*8+x);}));
  // Draw one continuous outer lip. Every exposed bottom edge uses the same grid baseline.
  for(const [pad,color] of [[6,'#715137'],[4,'#D9BB87'],[2,'#A7885C']] as const){
   outline.fillColor=tint(color);for(const c of playable){const p=pos(c);outline.roundRect(p.x-step/2-pad,p.y-step/2-pad,step+2*pad,step+2*pad,9);outline.fill();}
  }
  for(const c of playable){const p=pos(c);pic(board,'tile',p.x,p.y,step,step);}
  const hints:{target:Node;border:Graphics;opacity:UIOpacity;w:number;h:number}[]=[];
  for(let f=0;f<puzzles.length;f++){
   const {w,h,x,y}=shape(f);
   const target=uiNode(board,'Goal-'+f,x,y,w,h);
   const stencil=uiNode(target,'CellWindows',0,0,w,h);
   stencil.addComponent(Mask).type=Mask.Type.GRAPHICS_STENCIL;
   const g=stencil.getComponent(Graphics)!;g.clear();g.fillColor=Color.WHITE;
   for(let col=0;col<puzzles[f].cols;col++)for(let row=0;row<puzzles[f].rows;row++){
    const ox=(col+.5)*step-w/2,oy=(row+.5)*step-h/2;
    g.roundRect(ox-step/2+3,oy-step/2+4,step-6,step-8,10);g.fill();
   }
   const glass=uiNode(stencil,'GoalTint',0,0,w,h).addComponent(Graphics);
   glass.fillColor=new Color(123,151,102,85);glass.rect(-w/2,-h/2,w,h);glass.fill();
   const ghost=pic(stencil,animals[f]+'-guide',0,0,w-10,h*(1-10/w));const opacity=ghost.addComponent(UIOpacity);
   const border=uiNode(target,'GoalEdge',0,0,w,h).addComponent(Graphics);
   hints.push({target,border,opacity,w:w-6,h:h-6});
  }
  // Distance follows a single closed perimeter, so dashes turn the corner without resetting.
  const clock={phase:0};
  function paintHints(){
   for(const {target,border,opacity,w,h} of hints){
    if(!target.active)continue;
    opacity.opacity=Math.round(32+78*(1-Math.cos(clock.phase*2*Math.PI))/2);
    border.clear();border.lineWidth=3;border.strokeColor=tint('#718456');
    const perimeter=2*(w+h),count=Math.round(perimeter/18),pitch=perimeter/count;
    function point(distance:number){
     const d=distance%perimeter;
     if(d<w)return [-w/2+d,h/2];if(d<w+h)return [w/2,h/2-(d-w)];
     if(d<2*w+h)return [w/2-(d-w-h),-h/2];return [-w/2,-h/2+(d-2*w-h)];
    }
    for(let i=0;i<count;i++){
     const start=((i+clock.phase*4)*pitch)%perimeter,end=start+pitch*.6;
     const a=point(start),b=point(end);border.moveTo(a[0],a[1]);
     for(const corner of [w,w+h,2*w+h,perimeter])if(corner>start&&corner<end){const q=point(corner);border.lineTo(q[0],q[1]);}
     border.lineTo(b[0],b[1]);
    }border.stroke();
   }
  }
  paintHints();
  const hintLoop=tween(clock).repeatForever(tween(clock).set({phase:0}).to(2.5,{phase:1},{onUpdate:paintHints})).start();
  const trails=uiNode(page,'SlideTrails',0,0,720,1280),pieces=uiNode(page,'Pieces',0,0,720,1280),effects=uiNode(page,'Effects',0,0,720,1280);
  let state=first(level),busy=false,dead=false,drag:null|{finger:number;ids:number[];start:State;sx:number;sy:number}=null;
  function prop(parent:Node,key:string,x:number,y:number,width:number,name=key){
   const size=art.get(key)!.originalSize;
   return pic(parent,key,x,y,width,width*size.height/size.width,name);
  }
  const symbols={oneway:'rail-arrow',gate:'rail-locked',cookie:'rail-cookie'};
  const legend=barriers.filter((b,i)=>i===barriers.findIndex(a=>a.kind===b.kind));
  legend.forEach((b,i)=>{
   const width=legend.length>1?296:330,x=(i-(legend.length-1)/2)*(width+10);
   const row=uiNode(page,'MechanismLegend',x,-411,width,44);
   prop(row,symbols[b.kind],-width/2+32,0,52);
   const text=b.kind==='cookie'?'撞碎饼干后通行':b.kind==='oneway'?'沿箭头方向通行':'收齐'+titles[animals[b.family!]]+'开锁';
   label(row,text,29,0,width-60,44,22,'#51392C').isBold=true;
  });
  const markers=barriers.map((b,i)=>{
   const a=pos(b.from),z=pos(b.to);
   const n=uiNode(effects,'Barrier-'+i,(a.x+z.x)/2,(a.y+z.y)/2,step,step);
   const rail=prop(n,symbols[b.kind],0,0,step*.86,'Rail');
   const angle=Math.atan2(z.y-a.y,z.x-a.x)*180/Math.PI-90;
   rail.angle=b.kind==='oneway'?angle:a.x===z.x?0:90;
   return n;
  });
  const visible=(s:State,i:number)=>{
   const b=barriers[i];return !(b.kind==='cookie'&&s.broken.includes(i)||b.kind==='gate'&&s.won[b.family!]);
  };
  const transients=new Set<Node>();
  function clearBursts(){for(const n of transients){n.removeFromParent();n.destroy();}transients.clear();}
  function transition(i:number){
   const b=barriers[i],marker=markers[i],rail=marker.getChildByName('Rail')!;
   const fx=uiNode(effects,'MechanismFX-'+b.kind,marker.position.x,marker.position.y,step,step);
   transients.add(fx);fx.angle=rail.angle;
   const end=()=>{transients.delete(fx);fx.destroy();};
   if(b.kind==='cookie'){
    sound.play('cook_cut');
    for(let j=0;j<9;j++){
     const shard=prop(fx,['crumb-a','crumb-b','crumb-c'][j%3],(j%3-1)*17,(j%2)*3, j<3?20:8+j%3);
     const x=shard.position.x+(j%3-1)*range(16,32)+range(-8,8),y=range(10,27);
     tween(shard).to(.12,{position:new Vec3(x,y),angle:range(-40,40)},{easing:'sineOut'})
      .to(.26,{position:new Vec3(x*1.18,y-range(35,59)),scale:new Vec3(.32,.32,1),angle:range(-120,120)},{easing:'quadIn'}).start();
     const alpha=shard.addComponent(UIOpacity);tween(alpha).delay(.18).to(.20,{opacity:0}).start();
    }
    tween(fx).delay(.41).call(end).start();
   }else if(b.kind==='gate'){
    sound.play('unlock');
    const latch=prop(fx,'rail-open-lock',0,4,26,'UnlockedLatch');
    tween(latch).to(.14,{position:new Vec3(-2,12),angle:10},{easing:'sineOut'})
     .delay(.10).to(.18,{position:new Vec3(-4,19),scale:new Vec3(.7,.7,1)}).start();
    const latchAlpha=latch.addComponent(UIOpacity);tween(latchAlpha).delay(.24).to(.18,{opacity:0}).start();
    for(const sign of [-1,1]){
     const half=prop(fx,sign<0?'rail-open-left':'rail-open-right',sign*step*.215,0,step*.43);
     tween(half).to(.09,{position:new Vec3(sign*step*.21,3)},{easing:'sineOut'})
      .delay(.10).to(.25,{position:new Vec3(sign*step*.47,0),scale:new Vec3(.35,.85,1)},{easing:'sineInOut'}).start();
     const alpha=half.addComponent(UIOpacity);tween(alpha).delay(.28).to(.18,{opacity:0}).start();
    }
    for(const sign of [-1,1]){
     const spark=prop(fx,'rail-star',sign*5,9,12);
     tween(spark).to(.28,{position:new Vec3(sign*22,25),scale:new Vec3(.18,.18,1)}).start();
    }
    tween(fx).delay(.48).call(end).start();
   }
  }
  function syncBarriers(s:State,animate=false){
   markers.forEach((marker,i)=>{
    const show=visible(s,i);
    if(animate&&marker.active&&!show)transition(i);
    marker.active=show;
   });
  }
  const history:State[]=[];
  const nodes=new Map<number,Node>();
  function visual(parent:Node,ids:number[],s:State,name:string){
   const base=pos(s.cells[ids[0]]),n=uiNode(parent,name,base.x,base.y,step,step);
   const relief=n.addComponent(Graphics),family=groupOf(ids[0]);
   for(const id of ids){
    const q=pos(s.cells[id]).subtract(base),a=step/2-1;
    relief.fillColor=tint('#654C37');relief.roundRect(q.x-a+1,q.y-a-3,2*a,2*a,9);relief.fill();
    relief.fillColor=shade(family,-.24);relief.roundRect(q.x-a,q.y-a-1,2*a,2*a,9);relief.fill();
   }
   const maskNode=uiNode(n,'FusedOutline',0,0,step,step),mask=maskNode.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;
   maskNode.setPosition(0,4);
   const g=maskNode.getComponent(Graphics)!;g.clear();g.fillColor=Color.WHITE;
   for(const id of ids){
    const q=pos(s.cells[id]).subtract(base),a=step/2-1.5;
    g.roundRect(q.x-a,q.y-a,2*a,2*a,8);g.fill();
    if(ids.some(b=>s.cells[b]===s.cells[id]+1&&s.cells[b]%8!==0)){g.rect(q.x+a-8,q.y-a,20,2*a);g.fill();}
    if(ids.some(b=>s.cells[b]===s.cells[id]+8)){g.rect(q.x-a,q.y-a-10,2*a,20);g.fill();}
    pic(maskNode,animals[groupOf(id)]+'-q'+part(id),q.x,q.y,step,step);
   }
   const bevel=uiNode(n,'EdgeLight',0,4,step,step).addComponent(Graphics);
   for(const id of ids){const q=pos(s.cells[id]).subtract(base),c=s.cells[id];
    if(!ids.some(i=>s.cells[i]===c-8)){bevel.strokeColor=shade(family,.23);bevel.lineWidth=1.6;bevel.moveTo(q.x-32,q.y+39);bevel.lineTo(q.x+32,q.y+39);bevel.stroke();}
   }
   return n;
  }
  // Only solid cells that share a screen column can occlude each other.
  // Compare their animated positions, including the footprint of an L-shaped group.
  const footprints=new Map<Node,Vec3[]>();
  function orderPieces(){
   const pending=Array.from(footprints.keys());
   const above=(a:Node,b:Node)=>footprints.get(a)!.some(pa=>footprints.get(b)!.some(pb=>{
    const dx=a.position.x+pa.x-b.position.x-pb.x,dy=a.position.y+pa.y-b.position.y-pb.y;
    return Math.abs(dx)<step-1&&dy>step*.45&&dy<step+14;
   }));
   let index=0;
   while(pending.length){
    const next=pending.findIndex(b=>!pending.some(a=>a!==b&&above(a,b)));
    const [n]=pending.splice(Math.max(0,next),1);
    if(n.getSiblingIndex()!==index)n.setSiblingIndex(index);index++;
   }
  }
  const hiddenBy=new Map<number,number>(),displayed=animals.map(()=>false);
  let serial=0,travelling=0,presenting=false;
  const presentations:{ready:boolean;play:(done:()=>void)=>void}[]=[];
  function drain(){
   if(dead||presenting)return;
   const next=presentations[0];
   if(!next){if(!travelling)result();return;}
   if(!next.ready)return;
   presentations.shift();presenting=true;next.play(()=>{presenting=false;drain();});
  }
  function redraw(){
   const old=new Set(nodes.values());nodes.clear();
   for(const [id,cell] of state.cells.entries()){
    if(cell<0||nodes.has(id))continue;
    const ids=linked(state,id),name='Group-'+ids.join('-'),anchor=pos(cell);
    const existing=Array.from(old).find(n=>n.name===name);
    const n=existing??visual(pieces,ids,state,name);
    if(existing){
     old.delete(n);
     if(!travelling||ids.some(i=>hiddenBy.has(i))){Tween.stopAllByTarget(n);n.setPosition(anchor);n.setScale(Vec3.ONE);n.angle=0;}
    }
    n.active=!ids.some(i=>hiddenBy.has(i));
    for(const i of ids)nodes.set(i,n);
    footprints.set(n,ids.map(i=>pos(state.cells[i]).subtract(anchor)));
   }
   for(const n of old){footprints.delete(n);n.removeFromParent();n.destroy();}
   orderPieces();
   moves.string=String(state.moves);if(!travelling)syncBarriers(state);
   badges.forEach((n,i)=>n.getComponent(Sprite)!.spriteFrame=art.get(displayed[i]?finalKey(i):animals[i]+'-shadow')!);
  }
  function fade(n:Node,seconds:number,opacity:number){
   const a=n.addComponent(UIOpacity);a.opacity=opacity;tween(a).to(seconds,{opacity:0}).call(()=>n.destroy()).start();
  }
  // The moving band is drawn inside the existing piece or character stencil.
  function sweep(mask:Node,xMin:number,xMax:number,yMin:number,yMax:number,seconds:number){
   const mid=(yMin+yMax)/2,h=yMax-yMin+24,slant=h*.24;
   const strip=uiNode(mask,'Sweep',xMin-slant-22,mid,64,h),g=strip.addComponent(Graphics);
   for(const [width,alpha] of [[20,36],[12,55],[5,105]]){
    g.fillColor=new Color(255,255,255,alpha);g.moveTo(-width-slant,-h/2);g.lineTo(width-slant,-h/2);
    g.lineTo(width+slant,h/2);g.lineTo(-width+slant,h/2);g.close();g.fill();
   }
   tween(strip).to(seconds,{position:new Vec3(xMax+slant+22,mid)},{easing:'sineInOut'}).call(()=>strip.destroy()).start();
  }
  function burst(at:Vec3,confetti:boolean){
   const count=confetti?28:23,palette=['#E7BC68','#D8947A','#A7BF9B','#B4BCCC','#F1D9A5'];
   for(let i=0;i<count;i++){
    const angle=(i+Math.random())*Math.PI*2/count,dx=Math.cos(angle),dy=Math.sin(angle);
    const radius=range(.73,.99)*step,size=range(2,5),life=confetti?range(.48,.96):range(.30,.66);
    const n=uiNode(effects,confetti?'Ribbon':'WhiteSpark',at.x+dx*radius,at.y+dy*radius,18,18);
    const g=n.addComponent(Graphics);g.fillColor=tint(confetti?palette[i%palette.length]:'#FFFDF1');
    if(confetti){g.roundRect(-size/2,-size,size,2.8*size,1);g.fill();}
    else{star(g,size*1.45);}
    animateParticle(n,dx*range(85,220),dy*range(55,140)+range(45,130),confetti?range(280,520):range(70,170),life,range(0,.11),confetti);
   }
  }
  function range(min:number,max:number){return min+(max-min)*Math.random();}
  function star(g:Graphics,r:number){
   for(let i=0;i<8;i++){const a=i*Math.PI/4,rad=i%2?r*.3:r,x=Math.cos(a)*rad,y=Math.sin(a)*rad;if(i)g.lineTo(x,y);else g.moveTo(x,y);}
   g.close();g.fill();
  }
  function animateParticle(n:Node,vx:number,vy:number,gravity:number,life:number,delay:number,ribbon:boolean){
   const origin=n.position.clone(),alpha=n.addComponent(UIOpacity),spin=range(-210,210),phase=range(0,6.28),frequency=range(6,14);
   const fadeStart=range(.25,.62),wobble=ribbon?range(4,12):range(.4,2.5),peak=range(172,255);
   alpha.opacity=0;
   tween(n).delay(delay).to(life,{}, {onUpdate:(_,progress)=>{
    const t=progress??0,seconds=t*life,travel=1-Math.exp(-2*t);
    n.setPosition(origin.x+vx*life*travel*.7+wobble*t*Math.sin(phase+t*frequency),origin.y+vy*life*travel*.7-gravity*seconds*seconds*.5);
    n.angle=spin*seconds;const shrink=1-.55*t;
    n.setScale(shrink*(ribbon?.28+.72*Math.abs(Math.cos(phase+t*frequency)):1),shrink,1);
    alpha.opacity=peak*Math.min(1,t/.085)*Math.min(1,(1-t)/(1-fadeStart))*(ribbon?1:.82+.18*Math.sin(phase+t*frequency));
   }}).call(()=>n.destroy()).start();
  }
  function result(){
   if(busy)return;
   if(!state.won.every(Boolean)&&state.moves>0)return;
   busy=true;const win=state.won.every(Boolean);settleCollectionRound(page,win);sound.play(win?'win':'lose');
   const practice=win?settleRiverGame('trade','repair-'+(level+1)):'';
   choicePanel(page,win?'旧物修好啦！':'步数用完啦',win?[animals.map(k=>titles[k]).join('、')+'都已归位。',practice].filter(Boolean).join('\n'):'可以撤回最后一步再试。',[
    ...(win&&level+1<levels.length?[{title:'下一关',run:()=>startLevel(level+1)}]:[]),
    ...(!win?[{title:'撤回一步',run:()=>{busy=false;undo();}}]:[]),{title:'再玩一次',run:()=>void ui.go('jigsaw-play')},{title:'回到集市',run:()=>void ui.go('town-market')}],false);
  }
  function award(f:number,group:Node,done:()=>void){
   const {w,h,x,y}=shape(f),at=new Vec3(x,y);
   const pop=uiNode(effects,'CompletedPuzzle',at.x,at.y,w,h);
   sound.play('cook_done');
   group.setParent(pop);group.setPosition((step-w)/2,(h-step)/2,0);
   const backing=group.getChildByName('FusedOutline')!;
   const faces=backing.getComponentsInChildren(Sprite);
   // Stencil graphics do not inherit a parent's fade in the same way as a sprite.
   // Set alpha on the visible tile pixels themselves, leaving the stencil solid.
   const pigment=uiNode(backing,'TilePigment',0,0,w,h);
   pigment.setSiblingIndex(0);
   const ink=pigment.addComponent(Graphics);
   const colour=tint(tileColour[animals[f]]);
   group.getComponent(Graphics)!.clear();
   group.getChildByName('EdgeLight')!.getComponent(Graphics)!.clear();
   const paint=(amount:number)=>{
    ink.clear();
    if(amount<=0)return;
    ink.fillColor=new Color(colour.r,colour.g,colour.b,amount);
    ink.rect(-step/2,step/2-h,w,h);ink.fill();
   };
   paint(255);
   tween(pop).to(1.28,{}, {onUpdate:(_,ratio)=>{
    const t=ratio??0;
    const fraction=Math.min(1,Math.max(0,(t-.10)/.87));
    const smooth=fraction*fraction*(3-2*fraction);
    paint(Math.round(255*(1-smooth)));
    const faceAlpha=Math.round(255*Math.max(0,1-t/.23));
    for(const face of faces)face.color=new Color(255,255,255,faceAlpha);
   }}).call(()=>pop.destroy()).start();
   sweep(backing,-step/2,w-step/2,step/2-h,step/2,.81);
   const icon=pic(effects,finalKey(f),at.x,at.y,w,h,'Award-'+f);
   const clip=uiNode(icon,'AwardAlpha',0,0,w,h),frameMask=clip.addComponent(Mask);
   frameMask.type=Mask.Type.SPRITE_STENCIL;frameMask.alphaThreshold=.10;
   const stencil=clip.getComponent(Sprite)!;stencil.sizeMode=Sprite.SizeMode.CUSTOM;stencil.trim=false;
   tween(icon).to(.23,{scale:new Vec3(1.10,1.10,1),angle:-1.4},{easing:'sineOut'})
    .to(.15,{angle:1.2}).to(.20,{angle:0,scale:new Vec3(1.055,1.055,1)},{easing:'sineInOut'}).start();
   burst(at,false);
   const anim=tween(icon);
   stencil.spriteFrame=art.get(finalKey(f))!;
   sweep(clip,-w/2,w/2,-h/2,h/2,.65);
   burst(at,true);anim.delay(.72);
   anim.delay(.16).to(.36,{position:new Vec3(stands[f],457),scale:new Vec3(83/w,83/w,1)},{easing:'sineInOut'}).call(()=>{
    if(dead)return;icon.destroy();displayed[f]=true;badges[f].getComponent(Sprite)!.spriteFrame=art.get(finalKey(f))!;sound.play('order_done');done();
   }).start();
  }
  function undo(){if(busy||presenting||travelling||presentations.length||drag||!history.length)return;clearBursts();state=history.pop()!;state.won.forEach((w,i)=>{displayed[i]=w;hints[i].target.active=!w;});sound.play('undo');redraw();}
  function tool(key:string,title:string,x:number,run:()=>void){
   const n=uiNode(page,'Tool-'+key,x,-515,120,115);
   pic(n,key,0,12,77,76);label(n,title,0,-42,112,33,22,'#523B2A').isBold=true;
   button(n,run);
  }
  let picker:Node|null=null;
  function closePicker(){if(picker){picker.active=false;picker.destroy();picker=null;}}
  function chooseFamily(f:number){
   if(!picker||busy||state.won[f])return;
   closePicker();history.push(state);
   state={...state,cells:state.cells.map((c,i)=>groupOf(i)===f?-1:c),won:state.won.map((w,i)=>w||i===f)};
   const cells=state.cells.slice(),ids=cells.map((_,id)=>id).filter(id=>groupOf(id)===f);
   for(const id of ids){cells[id]=puzzles[f].target+part(id)%puzzles[f].cols+8*Math.floor(part(id)/puzzles[f].cols);const n=nodes.get(id);if(n)n.active=false;}
   board.getChildByName('Goal-'+f)!.active=false;
   const pose={...state,cells};syncBarriers(state,true);redraw();
   presentations.push({ready:true,play:done=>award(f,visual(pieces,ids,pose,'MagicAssembly'),done)});drain();
  }
  function pickPuzzle(){
   if(busy||drag||picker||state.moves<=0||state.won.every(Boolean))return;
   picker=uiNode(page,'MagicSelection',0,0,720,1280);picker.addComponent(BlockInputEvents);
   const veil=picker.addComponent(Graphics);veil.fillColor=new Color(53,40,32,191);veil.rect(-360,-640,720,1280);veil.fill();
   coverShade(picker);
   const prompt=plate(picker,'MagicPrompt',skin.get('header')!,0,440,421,81);
   const paper=prompt.getComponent(UITransform)!;
   label(prompt,'选一幅来修补',0,0,paper.width*.82,paper.height*.65,28,'#553B2B').isBold=true;
   for(const [f,won] of state.won.entries()){
    if(won)continue;
    const {w,h,x,y}=shape(f);
    const focus=uiNode(picker,'SelectGoal-'+f,x,y,w,h),edge=focus.addComponent(Graphics);
    edge.fillColor=shade(f,.45);edge.roundRect(-w/2,-h/2,w,h,12);edge.fill();
    edge.strokeColor=tint('#CCAA71');edge.lineWidth=3;edge.stroke();
    pic(focus,finalKey(f),0,0,w*.875,h*.875);button(focus,()=>chooseFamily(f));
   }
   for(const [id,c] of state.cells.entries()){
    if(c<0)continue;const q=pos(c),f=groupOf(id);
    const hit=pic(picker,animals[f]+'-q'+part(id),q.x,q.y,step-6,step-6,'SelectPiece-'+id);
    button(hit,()=>chooseFamily(f));
   }
   illustratedButton(picker,'CancelMagic','取消',0,-515,'compact',closePicker);
  }
  tool('undo','撤回',-152,undo);tool('wand','魔法棒',0,pickPuzzle);
  tool('restart','重来',152,()=>void ui.go('jigsaw-play'));
  const touch=uiNode(page,'BoardInput',0,-4,680,684);
  function local(e:EventTouch){return touchLocal(page,e);}
  touch.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{
   if(busy||drag||queued||state.won.every(Boolean)||state.moves===0)return;const p=local(e),x=Math.round((p.x-left)/step),y=Math.round((top-p.y)/step);
   if(x<0||x>7||y<0||y>7)return;const id=state.cells.indexOf(8*y+x);if(id<0)return;
   const ids=linked(state,id);sound.play('click');
   drag={finger:e.getID(),ids,start:state,sx:p.x,sy:p.y};
  });
  function shake(n:Node,dx:number,dy:number,strength:number){
   const rest=n.position.clone(),offset=new Vec3(dx*strength,-dy*strength);
   tween(n).to(.025,{position:rest.clone().add(offset)}).to(.04,{position:rest.clone().subtract(offset.multiplyScalar(.55))}).to(.035,{position:rest}).start();
  }
  function chips(at:Vec3,dx:number,dy:number,family:number){
   const axis=Math.atan2(dy,-dx),count=Math.floor(range(6,11));
   for(let i=0;i<count;i++){
    const side=range(-8,8),angle=axis+range(-1.38,1.38),speed=range(46,175),r=range(1.5,3.9);
    const n=uiNode(effects,'CollisionChip',at.x+dy*side,at.y+dx*side,14,14),g=n.addComponent(Graphics);
    g.fillColor=new Color(255,240,182,42);g.circle(0,0,r*1.75);g.fill();
    g.fillColor=shade(family,.76);
    if(i%3===0)star(g,r*1.5);else{g.circle(0,0,r);g.fill();}
    animateParticle(n,Math.cos(angle)*speed,Math.sin(angle)*speed+range(6,32),range(65,170),range(.30,.76),range(0,.065),false);
   }
  }
  function swipe(e:EventTouch){
   const d=drag;if(!d||e.getID()!==d.finger)return;
   const p=local(e),ax=p.x-d.sx,ay=d.sy-p.y;
   if(Math.max(Math.abs(ax),Math.abs(ay))<14)return;
   const dx=Math.abs(ax)>=Math.abs(ay)?Math.sign(ax):0,dy=dx?0:Math.sign(ay);
   drag=null;
   const run=()=>performSlide(d,dx,dy);
   if(travelling){if(!queued)queued=run;return;}
   run();
  }
  let queued:(()=>void)|null=null;
  function performSlide(d:{ids:number[];start:State},dx:number,dy:number){
   if(dead||d.start!==state)return;
   const {landing,distance,contacts}=slide(d.start,d.ids,dx,dy),end=settle(d.start,landing,d.ids);
   const f=groupOf(d.ids[0]),joined=end.joined.length>d.ids.length;
   const moving=visual(pieces,d.ids,d.start,'SlidingGroup');
   const anchor=pos(d.start.cells[d.ids[0]]);
   footprints.set(moving,d.ids.map(i=>pos(d.start.cells[i]).subtract(anchor)));
   const stamp=++serial;travelling++;
   for(const id of d.ids)hiddenBy.set(id,stamp);
   if(distance){history.push(d.start);sound.play('step');}
   const held:Node[]=[];
   if(joined||end.complete){
    const left=new Set(end.joined.filter(i=>!d.ids.includes(i)));
    for(const id of left){
     const ids=linked(d.start,id);for(const i of ids)left.delete(i);
     held.push(visual(pieces,ids,d.start,'JoiningGroup'));
    }
   }
   state=end.state;redraw();
   let assembled:Node|null=null;
   const presentation={ready:false,play:(done:()=>void)=>{
    if(end.complete){award(f,assembled!,done);return;}
    const merged=nodes.get(d.ids[0]);
    if(!merged||!merged.active||end.joined.some(i=>state.cells[i]!==landing.cells[i])){done();return;}
    const coords=footprints.get(merged)!;
    sweep(merged.getChildByName('FusedOutline')!,Math.min(...coords.map(v=>v.x))-step/2,Math.max(...coords.map(v=>v.x))+step/2,
     Math.min(...coords.map(v=>v.y))-step/2,Math.max(...coords.map(v=>v.y))+step/2,.55);
    tween(merged).to(.13,{scale:new Vec3(1.045,1.045,1),angle:-.9},{easing:'sineOut'}).to(.12,{angle:.7}).to(.19,{scale:Vec3.ONE,angle:0},{easing:'sineInOut'}).start();
    // The animation queue lives on the page even when a later slide rebuilds this group.
    tween(effects).delay(.55).call(done).start();
   }};
   if(joined||end.complete)presentations.push(presentation);
   const travel=tween(moving);
   if(distance){
    const start=pos(d.start.cells[d.ids[0]]),tail=uiNode(trails,'DashTail',0,0,720,1280);
    const backs=d.ids.filter(id=>!d.ids.some(j=>pos(d.start.cells[j]).equals(pos(d.start.cells[id]).subtract(new Vec3(dx*step,-dy*step)))));
    const family=groupOf(d.ids[0]);
    const streaks=backs.map(id=>{
     const n=pic(tail,'slide-glow',0,0,step,step,'WarmDashes');
     n.angle=Math.atan2(dy,-dx)*180/Math.PI-90;
     return {id,n,reach:range(.92,1.24)*step,width:range(.78,.93)*step};
    });
    let printed=0;
    travel.to(Math.min(.19,.05+distance*.024),{position:pos(landing.cells[d.ids[0]])},{
     easing:'quadOut',onUpdate:()=>{
      orderPieces();const covered=Vec3.distance(start,moving.position);
      while(printed+step*.52<=covered){
       printed+=step*.52;
       for(const id of backs){
        const q=pos(d.start.cells[id]);
        const echo=pic(trails,animals[family]+'-q'+part(id),q.x+dx*printed,q.y-dy*printed,step-4,step-4,'SlideEcho');
        fade(echo,range(.045,.09),range(17,37));
       }
      }
      for(const {id,n,reach,width} of streaks){
       const q=pos(d.start.cells[id]).subtract(start).add(moving.position);
       const length=Math.min(covered,reach),offset=step*.43+length/2;
       n.active=length>1;n.setPosition(q.x-dx*offset,q.y+dy*offset);
       n.getComponent(UITransform)!.setContentSize(width,Math.max(1,length));
      }
     }
    }).call(()=>fade(tail,.072,175));
   }
   travel.call(()=>{
    syncBarriers(end.state,true);
    if(end.complete)hints[f].target.active=false;
    sound.play('blocked');shake(moving,-dx,-dy,3.4);
    const shaken=new Set<Node>();
    for(const hit of contacts){
     if(hit.barrier!==undefined&&markers[hit.barrier].active){
      const rail=markers[hit.barrier].getChildByName('Rail')!;
      Tween.stopAllByTarget(rail);rail.setPosition(0,0);shake(rail,dx,dy,4.5);
     }
     const edge=pos(landing.cells[hit.id]).add(new Vec3(dx*step/2,-dy*step/2));
     chips(edge,dx,dy,groupOf(hit.id));
     if(hit.other>=0){const other=nodes.get(hit.other);if(other?.active&&!shaken.has(other)){shake(other,dx,dy,4);shaken.add(other);}chips(edge,-dx,-dy,groupOf(hit.other));}
    }
   }).delay(.085).call(()=>{
    if(dead)return;
    travelling--;footprints.delete(moving);moving.removeFromParent();moving.destroy();
    for(const n of held){n.removeFromParent();n.destroy();}
    if(end.complete)assembled=visual(pieces,end.joined,landing,'Assembled');
    for(const id of d.ids)if(hiddenBy.get(id)===stamp)hiddenBy.delete(id);
    for(const n of new Set(nodes.values()))n.active=true;
    for(const id of hiddenBy.keys()){const n=nodes.get(id);if(n)n.active=false;}
    if(joined)sound.play('pickup2');
    presentation.ready=true;drain();
    const next=queued;queued=null;next?.();
   }).start();
  }
  touch.on(Node.EventType.TOUCH_MOVE,swipe);
  function release(e:EventTouch){if(drag&&drag.finger===e.getID()){drag=null;}}
  touch.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{swipe(e);release(e);});
  touch.on(Node.EventType.TOUCH_CANCEL,release);
  redraw();const closeOpening=await prepareJigsawOpening(page,board,pieces,touch,level+1,puzzles.length);return {node:page,dispose:()=>{closeOpening();dead=true;hintLoop.stop();sound.dispose();for(const tr of page.getComponentsInChildren(UITransform))for(const t of [tr.node,...tr.node.components])Tween.stopAllByTarget(t);}};
 });
}
