import {registerCollectionRound,settleCollectionRound} from '../kitchen/SharedEnergy';
import {levelSelection} from '../kitchen/LevelSelection';
import {BlockInputEvents,Button,Color,EventTouch,Graphics,Mask,Node,resources,Sprite,SpriteFrame,tween,Tween,UIOpacity,UITransform,Vec3} from 'cc';
import {UIService,uiNode} from '../../framework/cocos/UIService';
import {choicePanel,label,root} from '../kitchen/KitchenUI';
import {KitchenSound} from '../kitchen/KitchenSound';
import {slide,first,grid,groupOf,linked,settle,State,targets} from './JigsawRules';

const step=84,left=-294,top=300;
const animals=['hamster','parrot'],stands=[-57,57];
const pos=(c:number)=>new Vec3(left+c%8*step,top-Math.floor(c/8)*step);
const tint=(hex:string)=>new Color().fromHEX(hex);
const keys=['background','back','stage','counter','shelf','plinth','tile','undo','restart','wand','slide-glow',
 ...animals.flatMap(k=>[k+'-shadow',k+'-guide',...Array.from({length:12},(_,i)=>k+i),...Array.from({length:4},(_,i)=>k+'-q'+i)])];
export const jigsawPaths=keys.map(key=>'art/latest/jigsaw/'+key);
function load(k:string):Promise<SpriteFrame>{
 const dir='jigsaw/';
 return new Promise((res,rej)=>resources.load('art/latest/'+dir+k+'/spriteFrame',SpriteFrame,(e,a)=>e?rej(e):res(a)));
}
export function registerJigsaw(ui:UIService){
 ui.register('jigsaw-select',()=>levelSelection('JigsawSelect','jigsaw',[{number:1,current:true,run:()=>void ui.go('jigsaw-play')}],()=>void ui.go('demo-select')));
 registerCollectionRound(ui,'jigsaw-play','jigsaw-select',async()=>{
  const frames=await Promise.all(keys.map(load)),art=new Map(keys.map((k,i)=>[k,frames[i]]));
  const page=root('JigsawPage'),sound=new KitchenSound();
  function pic(parent:Node,key:string,x:number,y:number,w:number,h=w,name=key){
   const n=uiNode(parent,name,x,y,w,h),s=n.addComponent(Sprite);s.spriteFrame=art.get(key)!;s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;n.getComponent(UITransform)!.setContentSize(w,h);return n;
  }
  function button(n:Node,run:()=>void){n.addComponent(Button);n.on(Button.EventType.CLICK,run);}
  pic(page,'background',0,0,720,1280);
  button(pic(page,'back',-292,570,87,76),()=>void ui.go('jigsaw-select'));
  pic(page,'stage',0,574,216,57);
  pic(page,'counter',278,568,148,86);
  const moves=label(page,'38',278,552,112,42,33,'#192D69');moves.isBold=true;
  pic(page,'shelf',0,450,686,110);
  const badges=animals.map((k,i)=>{
   pic(page,'plinth',stands[i],422,108,36);
   return pic(page,k+'-shadow',stands[i],457,83,83,'Shelf-'+k);
  });
  const board=uiNode(page,'Board',0,0,680,700);
  const outline=board.addComponent(Graphics);
  const playable:number[]=[];
  grid.forEach((row,y)=>Array.from(row).forEach((s,x)=>{if(s==='#')playable.push(y*8+x);}));
  // Draw one continuous outer lip. Every exposed bottom edge uses the same grid baseline.
  for(const [pad,color] of [[6,'#3068B1'],[4,'#B0CDFF'],[2,'#6287E1']] as const){
   outline.fillColor=tint(color);for(const c of playable){const p=pos(c);outline.roundRect(p.x-step/2-pad,p.y-step/2-pad,step+2*pad,step+2*pad,9);outline.fill();}
  }
  for(const c of playable){const p=pos(c);pic(board,'tile',p.x,p.y,step,step);}
  const hints:{target:Node;border:Graphics;opacity:UIOpacity}[]=[];
  for(let f=0;f<2;f++){
   const p=pos(targets[f]),x=p.x+step/2,y=p.y-step/2;
   const target=uiNode(board,'Goal-'+f,x,y,2*step,2*step);
   const stencil=uiNode(target,'CellWindows',0,0,step*2,step*2);
   stencil.addComponent(Mask).type=Mask.Type.GRAPHICS_STENCIL;
   const g=stencil.getComponent(Graphics)!;g.clear();g.fillColor=Color.WHITE;
   for(const ox of [-step/2,step/2])for(const oy of [-step/2,step/2]){
    g.roundRect(ox-step/2+3,oy-step/2+4,step-6,step-8,10);g.fill();
   }
   const glass=uiNode(stencil,'GoalTint',0,0,step*2,step*2).addComponent(Graphics);
   glass.fillColor=new Color(92,158,83,95);glass.rect(-step,-step,2*step,2*step);glass.fill();
   const ghost=pic(stencil,animals[f]+'-guide',0,0,2*step-10);const opacity=ghost.addComponent(UIOpacity);
   const border=uiNode(target,'GoalEdge',0,0,2*step,2*step).addComponent(Graphics);
   hints.push({target,border,opacity});
  }
  // Distance follows a single closed perimeter, so dashes turn the corner without resetting.
  const clock={phase:0},inset=step-3,side=inset*2,perimeter=side*4,pitch=perimeter/36;
  function edgePoint(d:number){
   const q=(d%perimeter+perimeter)%perimeter,i=Math.floor(q/side),u=q-i*side;
   return [[-inset+u,inset],[inset,inset-u],[inset-u,-inset],[-inset,-inset+u]][i];
  }
  function paintHints(){
   for(const {target,border,opacity} of hints){
    if(!target.active)continue;
    opacity.opacity=Math.round(32+78*(1-Math.cos(clock.phase*2*Math.PI))/2);
    border.clear();border.lineWidth=3;border.strokeColor=tint('#BBFF71');
    for(let i=0;i<36;i++){
     const start=(i+clock.phase*4)*pitch,end=start+pitch*.60,corner=(Math.floor(start/side)+1)*side;
     const a=edgePoint(start),b=edgePoint(end);border.moveTo(a[0],a[1]);
     if(corner<end){const c=edgePoint(corner);border.lineTo(c[0],c[1]);}
     border.lineTo(b[0],b[1]);
    }border.stroke();
   }
  }
  paintHints();
  const hintLoop=tween(clock).repeatForever(tween(clock).set({phase:0}).to(2.5,{phase:1},{onUpdate:paintHints})).start();
  const trails=uiNode(page,'SlideTrails',0,0,720,1280),pieces=uiNode(page,'Pieces',0,0,720,1280),effects=uiNode(page,'Effects',0,0,720,1280);
  let state=first(),busy=false,dead=false,drag:null|{finger:number;ids:number[];start:State;sx:number;sy:number}=null;
  const history:State[]=[];
  const nodes=new Map<number,Node>();
  function visual(parent:Node,ids:number[],s:State,name:string){
   const base=pos(s.cells[ids[0]]),n=uiNode(parent,name,base.x,base.y,step,step);
   const relief=n.addComponent(Graphics),family=groupOf(ids[0]);
   for(const id of ids){
    const q=pos(s.cells[id]).subtract(base),a=step/2-1;
    relief.fillColor=tint('#192847');relief.roundRect(q.x-a+1,q.y-a-4,2*a,2*a,9);relief.fill();
    relief.fillColor=tint(family?'#9A5119':'#486C24');relief.roundRect(q.x-a,q.y-a-1,2*a,2*a,9);relief.fill();
   }
   const maskNode=uiNode(n,'FusedOutline',0,0,step,step),mask=maskNode.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;
   maskNode.setPosition(0,4);
   const g=maskNode.getComponent(Graphics)!;g.clear();g.fillColor=Color.WHITE;
   for(const id of ids){
    const q=pos(s.cells[id]).subtract(base),a=step/2-1.5;
    g.roundRect(q.x-a,q.y-a,2*a,2*a,8);g.fill();
    if(ids.some(b=>s.cells[b]===s.cells[id]+1&&s.cells[b]%8!==0)){g.rect(q.x+a-8,q.y-a,20,2*a);g.fill();}
    if(ids.some(b=>s.cells[b]===s.cells[id]+8)){g.rect(q.x-a,q.y-a-10,2*a,20);g.fill();}
    pic(maskNode,animals[groupOf(id)]+'-q'+id%4,q.x,q.y,step,step);
   }
   const bevel=uiNode(n,'EdgeLight',0,4,step,step).addComponent(Graphics);
   for(const id of ids){const q=pos(s.cells[id]).subtract(base),c=s.cells[id];
    if(!ids.some(i=>s.cells[i]===c-8)){bevel.strokeColor=tint(family?'#FFE2A2':'#DEFF9D');bevel.lineWidth=2.6;bevel.moveTo(q.x-32,q.y+39);bevel.lineTo(q.x+32,q.y+39);bevel.stroke();}
   }
   return n;
  }
  // Only solid cells that share a screen column can occlude each other.
  // Compare their animated positions, including the footprint of an L-shaped group.
  const footprints=new Map<Node,Vec3[]>();
  function orderPieces(){
   const pending=[...footprints.keys()];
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
  const hiddenBy=new Map<number,number>(),displayed=[false,false];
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
   for(const n of nodes.values())footprints.delete(n);
   for(const n of new Set(nodes.values())){n.removeFromParent();n.destroy();}nodes.clear();
   state.cells.forEach((c,id)=>{if(c<0||nodes.has(id))return;const ids=linked(state,id),n=visual(pieces,ids,state,'Group-'+ids.join('-'));n.active=!ids.some(i=>hiddenBy.has(i));for(const i of ids)nodes.set(i,n);const anchor=pos(state.cells[ids[0]]);footprints.set(n,ids.map(i=>pos(state.cells[i]).subtract(anchor)));});
   orderPieces();
   moves.string=String(state.moves);
   badges.forEach((n,i)=>n.getComponent(Sprite)!.spriteFrame=art.get(animals[i]+(displayed[i]?'11':'-shadow'))!);
  }
  function fade(n:Node,seconds:number,opacity:number){
   const a=n.addComponent(UIOpacity);a.opacity=opacity;tween(a).to(seconds,{opacity:0}).call(()=>n.destroy()).start();
  }
  // The moving band is drawn inside the existing piece or character stencil.
  function sweep(mask:Node,xMin:number,xMax:number,yMin:number,yMax:number,seconds:number){
   const mid=(yMin+yMax)/2,h=yMax-yMin+24,slant=h*.24;
   const strip=uiNode(mask,'Sweep',xMin-slant-22,mid,64,h),g=strip.addComponent(Graphics);
   for(const [width,alpha] of [[20,36],[12,55],[5,105]]){
    g.fillColor=new Color(255,255,241,alpha);g.moveTo(-width-slant,-h/2);g.lineTo(width-slant,-h/2);
    g.lineTo(width+slant,h/2);g.lineTo(-width+slant,h/2);g.close();g.fill();
   }
   tween(strip).to(seconds,{position:new Vec3(xMax+slant+22,mid)},{easing:'sineInOut'}).call(()=>strip.destroy()).start();
  }
  function burst(at:Vec3,confetti:boolean){
   const count=confetti?28:23,palette=['#FFC958','#FD779D','#72E1FF','#A793FF','#92F4BC'];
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
   choicePanel(page,win?'两座奖杯收齐啦！':'步数用完啦',win?'草莓仓鼠和鹦鹉都已归位。':'可以撤回最后一步再试。',[
    ...(!win?[{title:'撤回一步',run:()=>{busy=false;undo();}}]:[]),{title:'再玩一次',run:()=>void ui.go('jigsaw-play')},{title:'选择玩法',run:()=>void ui.go('demo-select')}],false);
  }
  function award(f:number,group:Node,done:()=>void){
   const at=pos(targets[f]);at.x+=step/2;at.y-=step/2;
   const pop=uiNode(effects,'CompletedPuzzle',at.x,at.y,2*step,2*step);
   sound.play('cook_done');
   group.setParent(pop);group.setPosition(-step/2,step/2,0);
   const backing=group.getChildByName('FusedOutline')!;
   const faces=backing.getComponentsInChildren(Sprite);
   // Stencil graphics do not inherit a parent's fade in the same way as a sprite.
   // Set alpha on the visible tile pixels themselves, leaving the stencil solid.
   const pigment=uiNode(backing,'TilePigment',0,0,2*step,2*step);
   pigment.setSiblingIndex(0);
   const ink=pigment.addComponent(Graphics);
   const colour=tint(f?'#ED9825':'#90CF34');
   group.getComponent(Graphics)!.clear();
   group.getChildByName('EdgeLight')!.getComponent(Graphics)!.clear();
   const paint=(amount:number)=>{
    ink.clear();
    if(amount<=0)return;
    const progress=1-amount/255;
    ink.fillColor=new Color(colour.r+(255-colour.r)*progress*.44,
     colour.g+(251-colour.g)*progress*.44,colour.b+(218-colour.b)*progress*.44,amount);
    ink.rect(-step/2,-step*1.5,2*step,2*step);ink.fill();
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
   sweep(backing,-step/2,step*1.5,-step*1.5,step/2,.81);
   const icon=pic(effects,animals[f]+'0',at.x,at.y,2*step,2*step,'Award-'+f);
   const clip=uiNode(icon,'AwardAlpha',0,0,2*step,2*step),frameMask=clip.addComponent(Mask);
   frameMask.type=Mask.Type.SPRITE_STENCIL;frameMask.alphaThreshold=.10;
   const stencil=clip.getComponent(Sprite)!;stencil.sizeMode=Sprite.SizeMode.CUSTOM;stencil.trim=false;
   tween(icon).to(.23,{scale:new Vec3(1.10,1.10,1),angle:-1.4},{easing:'sineOut'})
    .to(.15,{angle:1.2}).to(.20,{angle:0,scale:new Vec3(1.055,1.055,1)},{easing:'sineInOut'}).start();
   burst(at,false);
   const anim=tween(icon);
   for(let i=0;i<12;i++)anim.call(()=>{
    const frame=art.get(animals[f]+i)!;icon.getComponent(Sprite)!.spriteFrame=frame;stencil.spriteFrame=frame;
    if(i===1)sweep(clip,-step,step,-step,step,.72);
    if(i===3)burst(at,true);
   }).delay(1/12);
   anim.delay(.16).to(.36,{position:new Vec3(stands[f],457),scale:new Vec3(83/(2*step),83/(2*step),1)},{easing:'sineInOut'}).call(()=>{
    if(dead)return;icon.destroy();displayed[f]=true;badges[f].getComponent(Sprite)!.spriteFrame=art.get(animals[f]+'11')!;sound.play('order_done');done();
   }).start();
  }
  function undo(){if(busy||presenting||travelling||presentations.length||drag||!history.length)return;state=history.pop()!;state.won.forEach((w,i)=>{displayed[i]=w;hints[i].target.active=!w;});sound.play('undo');redraw();}
  function tool(key:string,title:string,x:number,run:()=>void){
   const n=pic(page,key,x,-515,110,114);
   label(n,title,0,-30,100,30,22,'#FFFFFF').isBold=true;
   button(n,run);
  }
  let picker:Node|null=null;
  function closePicker(){if(picker){picker.active=false;picker.destroy();picker=null;}}
  function chooseFamily(f:number){
   if(!picker||busy||state.won[f])return;
   closePicker();history.push(state);
   state={moves:state.moves,cells:state.cells.map((c,i)=>groupOf(i)===f?-1:c),won:state.won.map((w,i)=>w||i===f)};
   const cells=state.cells.slice(),ids=Array.from({length:4},(_,i)=>4*f+i);
   for(const id of ids){cells[id]=targets[f]+id%2+8*Math.floor(id%4/2);const n=nodes.get(id);if(n)n.active=false;}
   board.getChildByName('Goal-'+f)!.active=false;
   const pose={...state,cells};redraw();
   presentations.push({ready:true,play:done=>award(f,visual(pieces,ids,pose,'MagicAssembly'),done)});drain();
  }
  function pickPuzzle(){
   if(busy||drag||picker||state.moves<=0||state.won.every(Boolean))return;
   picker=uiNode(page,'MagicSelection',0,0,720,1280);picker.addComponent(BlockInputEvents);
   const shade=picker.addComponent(Graphics);shade.fillColor=new Color(6,17,40,206);shade.rect(-360,-640,720,1280);shade.fill();
   label(picker,'选择一个拼图直接完成',0,440,620,72,38,'#FFF4BD').isBold=true;
   for(const [f,won] of state.won.entries()){
    if(won)continue;
    const q=pos(targets[f]),x=q.x+step/2,y=q.y-step/2;
    const focus=uiNode(picker,'SelectGoal-'+f,x,y,step*2,step*2),edge=focus.addComponent(Graphics);
    edge.fillColor=tint('#41618B');edge.roundRect(-step,-step,2*step,2*step,12);edge.fill();
    edge.strokeColor=tint('#FFE594');edge.lineWidth=4;edge.stroke();
    pic(focus,animals[f]+'11',0,0,step*1.75);button(focus,()=>chooseFamily(f));
   }
   for(const [id,c] of state.cells.entries()){
    if(c<0)continue;const q=pos(c),f=groupOf(id);
    const hit=pic(picker,animals[f]+'-q'+id%4,q.x,q.y,step-6,step-6,'SelectPiece-'+id);
    button(hit,()=>chooseFamily(f));
   }
   const cancel=label(picker,'取消',0,-515,160,76,28,'#FFFFFF');button(cancel.node,closePicker);
  }
  tool('undo','撤回',-152,undo);tool('wand','魔法棒',0,pickPuzzle);
  tool('restart','重来',152,()=>void ui.go('jigsaw-play'));
  const touch=uiNode(page,'BoardInput',0,-4,680,684);
  function local(e:EventTouch){const p=e.getUILocation();return page.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x,p.y));}
  touch.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{
   if(busy||drag||state.won.every(Boolean)||state.moves===0)return;const p=local(e),x=Math.round((p.x-left)/step),y=Math.round((top-p.y)/step);
   if(x<0||x>7||y<0||y>7)return;const id=state.cells.indexOf(8*y+x);if(id<0)return;
   const ids=linked(state,id),n=nodes.get(id)!;sound.play('click');
   drag={finger:e.getID(),ids,start:state,sx:p.x,sy:p.y};tween(n).to(.06,{scale:new Vec3(1.035,1.035,1)}).start();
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
    g.fillColor=tint(family?'#FFF1C5':'#F1FFD9');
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
   const presentation={ready:false,play:(done:()=>void)=>{
    if(end.complete){held.forEach(n=>n.destroy());award(f,visual(pieces,end.joined,landing,'Assembled'),done);return;}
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
        const echo=pic(trails,animals[family]+'-q'+id%4,q.x+dx*printed,q.y-dy*printed,step-4,step-4,'SlideEcho');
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
    if(end.complete)hints[f].target.active=false;
    sound.play('blocked');shake(moving,-dx,-dy,3.4);
    const shaken=new Set<Node>();
    for(const hit of contacts){
     const edge=pos(landing.cells[hit.id]).add(new Vec3(dx*step/2,-dy*step/2));
     chips(edge,dx,dy,groupOf(hit.id));
     if(hit.other>=0){const other=nodes.get(hit.other);if(other?.active&&!shaken.has(other)){shake(other,dx,dy,4);shaken.add(other);}chips(edge,-dx,-dy,groupOf(hit.other));}
    }
   }).delay(.085).call(()=>{
    if(dead)return;
    travelling--;footprints.delete(moving);moving.destroy();if(!end.complete)held.forEach(n=>n.destroy());
    for(const id of d.ids)if(hiddenBy.get(id)===stamp)hiddenBy.delete(id);
    for(const n of new Set(nodes.values()))n.active=true;
    for(const id of hiddenBy.keys()){const n=nodes.get(id);if(n)n.active=false;}
    if(joined)sound.play('pickup2');
    presentation.ready=true;drain();
   }).start();
  }
  touch.on(Node.EventType.TOUCH_MOVE,swipe);
  function release(e:EventTouch){if(drag&&drag.finger===e.getID()){drag=null;redraw();}}
  touch.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{swipe(e);release(e);});
  touch.on(Node.EventType.TOUCH_CANCEL,release);
  redraw();return {node:page,dispose:()=>{dead=true;hintLoop.stop();sound.dispose();for(const tr of page.getComponentsInChildren(UITransform))for(const t of [tr.node,...tr.node.components])Tween.stopAllByTarget(t);}};
 });
}
