import { openActivity } from './TownActivity';
import {EventTouch,Node,Sprite,SpriteFrame,resources,sys,UITransform,Vec3,tween} from 'cc';
import {playUIFeedback,uiNode} from '../../framework/cocos/UIService';
import {parse} from '../merge/MergeRules';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {newWeek} from './FirstWeek';
import {readHomeTime} from './HomeClock';
import {artwork,hit,plate,selectFrames} from './LevelSelection';
import {label,root} from './KitchenUI';

import {locked,places,type Place} from './TownRules';

// Bounds of the landmark cutouts on the source town illustration, in normalized image coordinates.
const footprints={
 garden:[.248535,.240560,.459961,.253255],
 fishing:[.756836,.258789,.474609,.259766],
 market:[.730469,.668620,.482422,.213542],
 home:[.23,.68,.40,.23],
};
const width=980,height=1470;
const panX=(width-720)/2,panY=(height-1280)/2;
export async function townMap(home:()=>void,notify:(s:string)=>void){
 const names=['home/town','home/town-garden','home/town-fishing','home/town-market'];
 const [art,frames]=await Promise.all([selectFrames(['primary','sheet','header','close','lock']),Promise.all(names.map(name=>new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/'+name+'/spriteFrame',SpriteFrame,(e,v)=>e?no(e):ok(v)))))]);
 const page=root('TownMap'),world=uiNode(page,'TownTerrain',0,0,width,height);
 artwork(world,'TownArt',frames[0],0,0,width,height);
 const photo={garden:frames[1],fishing:frames[2],market:frames[3]};
 const read=()=>parse(sys.localStorage.getItem(mergeSaveKey),Date.now());
 const snapshot=()=>read().week??newWeek();
 let activity:(()=>void)|undefined,opening=false;
 function button(parent:Node,id:string,title:string,x:number,y:number,w:number,fn:()=>void){
  const n=plate(parent,id,art.get('primary')!,x,y,w,65);
  label(n,title,0,0,w-16,52,26,'#FFFFFF').isBold=true;hit(n,fn);
  return n;
 }
 async function enter(place:Place){
  if(opening||activity)return;
  const gate=locked(place,readHomeTime().day,snapshot());if(gate){notify(gate+'后开放');return;}
  opening=true;
  try{activity=await openActivity(page,place,art,notify,()=>{activity=undefined;});}
  catch(e){notify(e instanceof Error?e.message:String(e));}
  finally{opening=false;}
 } const zones:{id:Place|'home';x:number;y:number;w:number;h:number}[]=[];
 const refreshers:((day:number,w:ReturnType<typeof snapshot>)=>void)[]=[];
 for(const id of ['garden','fishing','market','home'] as const){
  const [cx,cy,fw,fh]=footprints[id],x=(cx-.5)*width,y=(.5-cy)*height;
  const gray=id==='home'?null:artwork(world,'LockedBuilding-'+id,photo[id],x,y,fw*width,fh*height);
  if(gray)gray.getComponent(Sprite)!.grayscale=true;
  const sign=plate(world,'TownSign-'+id,art.get('header')!,x,y-fh*height/2+8,193,55);
  const text=label(sign,id==='home'?'我的家':places[id].name,0,0,150,48,24);
  if(id!=='home'){
   const lock=artwork(sign,'Lock',art.get('lock')!,-69,0,32,34);
   refreshers.push((day,w)=>{const blocked=!!locked(id,day,w);gray!.active=blocked;lock.active=blocked;sign.getComponent(Sprite)!.grayscale=blocked;text.node.setPosition(blocked?12:0,0);});
  }
  zones.push({id,x,y:y-10,w:fw*width,h:fh*height+40});
 }
 const terrain=world.getComponent(UITransform)!;
 const hand=uiNode(page,'MapPan',0,0,720,1280);
 let lastX=0,lastY=0,travel=0,pointer=-1;
 hand.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{if(pointer!==-1)return;pointer=e.getID()!;const p=e.getUILocation();lastX=p.x;lastY=p.y;travel=0;});
 hand.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>{
  if(e.getID()!==pointer)return;
  const p=e.getUILocation(),dx=p.x-lastX,dy=p.y-lastY;
  travel+=Math.hypot(dx,dy);lastX=p.x;lastY=p.y;
  world.setPosition(Math.max(-panX,Math.min(panX,world.position.x+dx)),Math.max(-panY,Math.min(panY,world.position.y+dy)));
 });
 hand.on(Node.EventType.TOUCH_CANCEL,()=>{pointer=-1;});
 hand.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{
  if(e.getID()!==pointer)return;pointer=-1;if(travel>12)return;
  const pos=e.getUILocation(),p=terrain.convertToNodeSpaceAR(new Vec3(pos.x,pos.y));
  const z=zones.find(a=>Math.abs(a.x-p.x)<=a.w/2&&Math.abs(a.y-p.y)<=a.h/2);
  if(z){playUIFeedback();if(z.id==='home')home();else enter(z.id);}
 });
 const title=plate(page,'TownTitle',art.get('header')!,0,553,290,70);
 const date=label(title,'',0,0,265,60,28);date.isBold=true;
 function refresh(){const {day}=readHomeTime(),w=snapshot();date.string='河岸小镇 · 第'+day+'天';refreshers.forEach(fn=>fn(day,w));}
 refresh();const timer=setInterval(refresh,1500);
 button(page,'OutingReturn','回家',0,-555,168,home);
 return {node:page,dispose:()=>{clearInterval(timer);activity?.();}};
}
