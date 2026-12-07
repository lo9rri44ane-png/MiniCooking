import {Node,resources,SpriteFrame,Tween,tween,UIOpacity} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {EndBanner} from '../kitchen/KitchenOverlays';

const openingPath='art/latest/round-hud/opening/spriteFrame';
export async function prepareJigsawOpening(page:Node,board:Node,pieces:Node,touch:Node,level:number,count:number){
 if(!resources.get(openingPath,SpriteFrame)){
  await new Promise<SpriteFrame>((resolve,reject)=>resources.load(openingPath,SpriteFrame,(err,s)=>err?reject(err):resolve(s)));
 }

 const tiles=board.children.filter(n=>n.name==='tile');
 const opacity=(n:Node)=>n.getComponent(UIOpacity)??n.addComponent(UIOpacity);
 const fadeIns=tiles.map(n=>{
  const alpha=opacity(n);alpha.opacity=0;
  return {alpha,delay:Math.hypot(n.position.x+294,n.position.y+288)/832*.36};
 });
 // A seeded shuffle keeps each level readable on replay without coupling effects to gameplay.
 let seed=level*7919;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const order=[...pieces.children];
 for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 let next=0;
 const drops=order.map(n=>{
  const alpha=opacity(n),rest=n.position.clone(),delay=next;
  const height=85+random()*82,side=(random()-.5)*28,tilt=(random()-.5)*11;
  next+=.038+random()*.035;
  alpha.opacity=0;n.setPosition(rest.x+side,rest.y+height,rest.z);
  return {n,alpha,rest,delay,height,side,tilt};
 });
 const controls=['undo','wand','restart'].map(k=>page.getChildByName('Tool-'+k)).filter((n):n is Node=>!!n);
 touch.active=false;touch.name='OpeningInput';
 controls.forEach(n=>n.active=false);
 const intro=uiNode(page,'JigsawOpening',0,0,720,1280),banner=new EndBanner(intro);
 let alive=true;
 const clamp=(n:number)=>Math.min(1,Math.max(0,n));
 function reveal(time:number){
  for(const {alpha,delay} of fadeIns){const t=clamp((time-delay)/.48);alpha.opacity=Math.round(255*t*t*(3-2*t));}
 }
 function fall(time:number){
  for(const {n,alpha,rest,delay,height,side,tilt} of drops){
   const elapsed=time-delay,u=clamp(elapsed/.32),bounce=clamp((elapsed-.32)/.15);
   const remaining=1-u*u;
   n.setPosition(rest.x+side*remaining,rest.y+height*remaining+5*Math.sin(Math.PI*bounce)*(1-bounce),rest.z);
   n.angle=tilt*remaining;alpha.opacity=Math.round(255*clamp(elapsed/.1));
  }
 }
 tween(intro).to(.86,{}, {onUpdate:(_,t)=>reveal((t??0)*.86)}).call(()=>{
  reveal(1);void banner.play('开工啦！',true,()=>alive,'第'+level+'关 · 拼齐'+count+'幅拼图').then(ok=>{
  if(!alive||!ok)return;
  const duration=next+.5;
  tween(intro).to(duration,{}, {onUpdate:(_,t)=>fall((t??0)*duration)})
   .call(()=>{for(const d of drops){d.n.angle=0;d.n.setPosition(d.rest);d.alpha.opacity=255;}
    touch.name='BoardInput';touch.active=true;controls.forEach(n=>n.active=true);
   }).start();
 });
 }).start();
 return ()=>{alive=false;banner.dispose();Tween.stopAllByTarget(intro);};
}
