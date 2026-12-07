import type {PlatformAdapter} from '../../framework/platform/PlatformAdapter';
import { openActivity } from './TownActivity';
import {openNightKitchen} from './NightKitchen';
import {illustratedButton} from '../../framework/cocos/IllustratedControls';
import {touchLocal} from '../../framework/cocos/ScreenBackdrop';
import {Canvas,EventTouch,Node,Sprite,SpriteFrame,resources,sys,UITransform,view} from 'cc';
import {playUIFeedback,uiNode} from '../../framework/cocos/UIService';
import {parse} from '../merge/MergeRules';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {newWeek} from './FirstWeek';
import {readHomeTime} from './HomeClock';
import {artwork,hit,plate,selectFrames} from './LevelSelection';
import {label,root} from './KitchenUI';

import {placeStatus,places,type Place} from './TownRules';
import {venueGate,venueName} from './TownStationRules';
import {placeLesson} from './LifeGuide';

// Bounds of the landmark cutouts on the source town illustration, in normalized image coordinates.
const footprints={
 garden:[.248535,.240560,.459961,.253255],
 fishing:[.756836,.258789,.474609,.259766],
 market:[.730469,.668620,.482422,.213542],
 home:[.23,.68,.40,.23],
 night:[.486,.449,.215,.135],
};
const width=980,height=1470;
export async function townMap(home:()=>void,notify:(s:string)=>void,platform:PlatformAdapter,go:(id:string)=>void,arrival?:Place){
 const names=['home/town','home/town-garden','home/town-fishing','home/town-market','home/outing/night-house','home/town-home'];
 const [art,frames]=await Promise.all([selectFrames(['primary','secondary','sheet','header','close','lock','check']),Promise.all(names.map(name=>new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/'+name+'/spriteFrame',SpriteFrame,(e,v)=>e?no(e):ok(v)))))]);
 const page=root('TownMap'),world=uiNode(page,'TownTerrain',0,0,width,height);
 artwork(world,'TownArt',frames[0],0,0,width,height);
 const photo={garden:frames[1],fishing:frames[2],market:frames[3],night:frames[4],home:frames[5]};
 const read=()=>parse(sys.localStorage.getItem(mergeSaveKey),Date.now());
 const snapshot=()=>read().week??newWeek();
 let activity:(()=>void)|undefined,opening=false;
 async function enter(place:Place){
  if(opening||activity)return;
  const gate=venueGate(place,readHomeTime().day,snapshot());if(gate){notify(gate+'后开放');return;}
  opening=true;
  const leave=()=>{activity=undefined;if(page.isValid)refresh();};
  try{
   activity=place==='night'?await openNightKitchen(page,art,notify,leave,go):await openActivity(page,place,art,notify,leave,platform,go);
   if(activity&&(place!=='night'||snapshot().choices.length>=7))placeLesson(page,place,art.get('sheet')!);
  }
  catch(e){notify(e instanceof Error?e.message:String(e));}
  finally{opening=false;}
 }
 const zones:{id:Place|'home';x:number;y:number;w:number;h:number;sign:Node}[]=[];
 const refreshers:((day:number,w:ReturnType<typeof snapshot>)=>void)[]=[];
 for(const id of ['garden','fishing','market','home','night'] as const){
  const [cx,cy,fw,fh]=footprints[id],x=(cx-.5)*width,y=(.5-cy)*height;
  const building=artwork(world,'TownBuilding-'+id,photo[id],x,y,fw*width,fh*height);
  const sign=plate(world,'TownSign-'+id,art.get('sheet')!,x,y-fh*height/2+8,198,79);
  const text=label(sign,id==='home'?'我的家':places[id].name,0,0,150,48,24);
  if(id!=='home'){
   const lock=artwork(sign,'Lock',art.get('lock')!,-69,0,32,34);
   const status=label(sign,'',0,-16,177,30,20,'#654828');
   refreshers.push((day,w)=>{
    const blocked=!!venueGate(id,day,w),hint=blocked?'':placeStatus(id,day,w)||'早餐档帮厨';
    text.string=venueName(id,day,w);
    building.getComponent(Sprite)!.grayscale=blocked;lock.active=blocked;
    sign.getComponent(Sprite)!.grayscale=blocked;
    text.node.setPosition(blocked?12:0,blocked?0:13);
    status.string=hint;
   });
  }
  zones.push({id,x,y:y-10,w:fw*width,h:fh*height+40,sign});
 }
 const hand=uiNode(page,'MapPan',0,0,720,1280);
 let panX=0,panY=0,centerX=0,centerY=0;
 const limit=(v:number,mid:number,margin:number)=>Math.min(mid+margin,Math.max(mid-margin,v));
 const fitMap=()=>{
  const canvas=page.scene?.getComponentInChildren(Canvas);if(!canvas)return;
  const size=view.getVisibleSize(),scale=page.worldScale;
  const w=size.width*canvas.node.worldScale.x/scale.x,h=size.height*canvas.node.worldScale.y/scale.y;
  const center=page.getComponent(UITransform)!.convertToNodeSpaceAR(canvas.node.worldPosition);
  const magnification=Math.max(1,w/width,h/height);
  world.setScale(magnification,magnification,1);
  panX=Math.max(0,(width*magnification-w)/2);panY=Math.max(0,(height*magnification-h)/2);
  centerX=center.x;centerY=center.y;
  world.setPosition(limit(world.position.x,centerX,panX),limit(world.position.y,centerY,panY));
  hand.setPosition(centerX,centerY);hand.getComponent(UITransform)!.setContentSize(w,h);
 };
 page.on(Node.EventType.PARENT_CHANGED,fitMap);page.on(Node.EventType.TRANSFORM_CHANGED,fitMap);
 view.on('canvas-resize',fitMap);view.on('design-resolution-changed',fitMap);
 let lastX=0,lastY=0,travel=0,pointer=-1;
 hand.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{if(pointer!==-1)return;pointer=e.getID()!;const p=touchLocal(page,e);lastX=p.x;lastY=p.y;travel=0;});
 hand.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>{
  if(e.getID()!==pointer)return;
  const p=touchLocal(page,e),dx=p.x-lastX,dy=p.y-lastY;
  travel+=Math.hypot(dx,dy);lastX=p.x;lastY=p.y;
  world.setPosition(limit(world.position.x+dx,centerX,panX),limit(world.position.y+dy,centerY,panY));
 });
 hand.on(Node.EventType.TOUCH_CANCEL,()=>{pointer=-1;});
 hand.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{
  if(e.getID()!==pointer)return;pointer=-1;if(travel>12)return;
  const p=touchLocal(world,e);
  const z=zones.find(a=>{const t=a.sign.getComponent(UITransform)!;return Math.abs(p.x-a.sign.position.x)<=t.width/2&&Math.abs(p.y-a.sign.position.y)<=t.height/2;})
   ??[...zones].reverse().find(a=>Math.abs(a.x-p.x)<=a.w/2&&Math.abs(a.y-p.y)<=a.h/2);
  if(z){playUIFeedback();if(z.id==='home')home();else enter(z.id);}
 });
 const title=artwork(page,'TownTitle',art.get('header')!,0,553,290,74);
 const date=label(title,'',0,0,265,60,28);date.isBold=true;
 function refresh(){const {day}=readHomeTime(),w=snapshot();date.string='河岸小镇 · 第'+day+'天';refreshers.forEach(fn=>fn(day,w));}
 refresh();const timer=setInterval(refresh,1500);
 illustratedButton(page,'TownBulletin','街坊差事',-106,-555,'compact',()=>go('demo-select'));
 illustratedButton(page,'OutingReturn','回家',106,-555,'compact',home);
 if(arrival)await enter(arrival);
 return {node:page,dispose:()=>{clearInterval(timer);view.off('canvas-resize',fitMap);view.off('design-resolution-changed',fitMap);activity?.();}};
}
