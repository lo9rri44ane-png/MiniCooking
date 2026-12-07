import {Node,resources,Sprite,SpriteFrame} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {artwork,hit} from './LevelSelection';
import {label} from './KitchenUI';
import {stationGate,townStations,type TownStation} from './TownStationRules';
import type {Week} from './FirstWeek';
import type {Place} from './TownRules';
import {placeLesson} from './LifeGuide';

export type TownWork=(route:string)=>void;
export async function loadStationArt(place:Place){
 const stations=townStations.filter(s=>s.place===place);
 const entries=await Promise.all(stations.map(async station=>{
  const path='art/latest/'+station.art+'/spriteFrame';
  const frame=resources.get(path,SpriteFrame)??await new Promise<SpriteFrame>((ok,no)=>resources.load(path,SpriteFrame,(e,f)=>e?no(e):ok(f)));
  return [station,frame] as const;
 }));
 return entries;
}
export function showWorkstations(host:Node,entries:ReadonlyArray<readonly [TownStation,SpriteFrame]>,paper:SpriteFrame,now:()=>{day:number;week:Week},launch:TownWork,notify:(s:string)=>void){
 const {day,week}=now();
 entries.forEach(([station,frame],index)=>{
  const x=entries.length===1?-222:(index-.5)*346;
  const y=station.place==='market'?362:station.place==='garden'?339:320;
  const post=uiNode(host,'Station-'+station.key,x,y,174,125);
  const prop=artwork(post,'StationObject',frame,0,23,83,77);
  const tag=artwork(post,'StationSign',paper,0,-37,176,53);
  const title=label(tag,station.title,0,0,145,42,24,'#4E3828');title.isBold=true;
  const gate=stationGate(station,day,week);
  post.active=!gate;
  prop.getComponent(Sprite)!.grayscale=!!gate;tag.getComponent(Sprite)!.grayscale=!!gate;
  hit(post,()=>{
   const current=now(),reason=stationGate(station,current.day,current.week);
   if(reason){notify(reason+'后开放');return;}
   placeLesson(host,station.key,paper,()=>launch(station.route));
  });
 });
}
