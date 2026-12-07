import {addPrintBackground} from '../../framework/cocos/PrintBackground';
import {sharedEnergy} from './SharedEnergy';
import {touchLocal} from '../../framework/cocos/ScreenBackdrop';
import {artwork,selectFrames,hit,plate,pageBack} from './LevelSelection';
import {Button,EventTouch,Mask,Node,ScrollView,Sprite,sys,UITransform,Vec2} from 'cc';
import {uiNode,playUIFeedback} from '../../framework/cocos/UIService';
import {energyWidget,label,rect,root} from './KitchenUI';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {parse} from '../merge/MergeRules';
import {newWeek} from './FirstWeek';
import {readHomeTime} from './HomeClock';
import {stationGate,townStations,venueName} from './TownStationRules';

export async function gameBannerMenu(go:(id:string)=>void,offset:number,save:(y:number)=>void,openSettings:(page:Node)=>void,notify:(s:string)=>void){
 const art=await selectFrames(['header','nut','sheet','settings',...townStations.map(s=>'banner-'+s.key)]);
 const page=root('DemoSelect');
 addPrintBackground(page);
 energyWidget(page,sharedEnergy,-256,561,151,art.get('header'),art.get('nut'));
 const title=artwork(page,'CollectionTitle',art.get('header')!,-34,561,252,77);
 label(title,'街坊差事',0,0,219,52,30,'#56351F').isBold=true;
 const settings=uiNode(page,'OpenSettings',140,561,80,80);
 artwork(settings,'SettingsGear',art.get('settings')!,0,0,64,64);
 hit(settings,()=>openSettings(page));
 pageBack(page,'HomeReturn',()=>go('home-outing'));
 const width=638,height=992,gap=22,pad=18,listY=-59;
 plate(page,'BannerListSurface',art.get('sheet')!,0,listY,674,height);
 const heights=townStations.map(station=>{
  const size=art.get('banner-'+station.key)!.originalSize;return width*size.height/size.width;
 });
 const total=2*pad+heights.reduce((a,b)=>a+b,0)+(townStations.length-1)*gap,extent=total-height;
 const view=uiNode(page,'BannerViewport',0,listY,width+8,height);
 view.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
 const content=uiNode(view,'BannerList',0,height/2,width,total);
 content.getComponent(UITransform)!.setAnchorPoint(.5,1);
 const scroll=view.addComponent(ScrollView);scroll.content=content;scroll.horizontal=false;
 scroll.vertical=true;scroll.elastic=false;scroll.inertia=true;scroll.cancelInnerEvents=true;
 let rowTop=-pad;
 const week=()=>parse(sys.localStorage.getItem(mergeSaveKey),Date.now()).week??newWeek();
 let day=readHomeTime().day;
 const current=week(),refreshers:((onDay:number,w:ReturnType<typeof week>)=>void)[]=[];
 townStations.forEach((station,i)=>{
  const cardHeight=heights[i];
  const card=uiNode(content,'Banner-'+station.key,0,rowTop-cardHeight/2,width,cardHeight);
  const cover=artwork(card,'BannerArt',art.get('banner-'+station.key)!,0,0,width,cardHeight);
  label(card,station.title,-158,17,278,62,38,'#513622').isBold=true;
  const note=label(card,'',-158,-32,282,40,21,'#67533b');
  const refresh=(onDay:number,w:ReturnType<typeof week>)=>{
   const reason=stationGate(station,onDay,w);
   cover.getComponent(Sprite)!.grayscale=!!reason;
   note.string=reason?(onDay<station.day?'第 '+station.day+' 天开放':'等待街坊来信'):venueName(station.place,onDay,w)+' · '+station.mentor;
  };
  refresh(day,current);refreshers.push(refresh);
  rowTop-=cardHeight+gap;
  card.addComponent(Button);card.on(Button.EventType.CLICK,()=>{
   playUIFeedback();const gate=stationGate(station,readHomeTime().day,week());
   if(gate){notify(gate+'后开放');return;}
   go('town-'+station.place);
  });
 });
 const timer=setInterval(()=>{const next=readHomeTime().day;if(next!==day){day=next;const w=week();refreshers.forEach(refresh=>refresh(day,w));}},1000);
 if(extent<=0){scroll.vertical=false;return {node:page,dispose:()=>{clearInterval(timer);save(0);}};}
 const track=uiNode(page,'BannerScrollHandle',331,listY,44,height);
 rect(track,'ScrollRail',0,0,7,height,'#DBCCA7',3);
 const thumbHeight=height*height/total;
 const thumb=rect(track,'ScrollThumb',0,0,10,thumbHeight,'#8B9776',5);
 const travel=height-thumbHeight;
 function sync(){const y=Math.max(0,Math.min(extent,scroll.getScrollOffset().y));thumb.setPosition(0,travel/2-travel*y/extent);save(y);}
 const set=(y:number)=>{scroll.stopAutoScroll();scroll.scrollToOffset(new Vec2(0,Math.max(0,Math.min(extent,y))),0);sync();};
 const local=(e:EventTouch)=>touchLocal(track,e).y;
 let grab=0;
 function move(e:EventTouch){set((travel/2-local(e)+grab)*extent/travel);}
 track.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{const d=local(e)-thumb.position.y;grab=Math.abs(d)<=thumbHeight/2?d:0;move(e);});
 track.on(Node.EventType.TOUCH_MOVE,move);
 view.on('scrolling',sync);
 page.once(Node.EventType.PARENT_CHANGED,()=>set(offset));
 thumb.setPosition(0,travel/2-travel*offset/extent);


 return {node:page,dispose:()=>{clearInterval(timer);sync();}};
}
