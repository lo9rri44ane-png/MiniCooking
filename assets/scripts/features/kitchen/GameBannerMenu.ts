import {addPrintBackground} from '../../framework/cocos/PrintBackground';
import {sharedEnergy} from './SharedEnergy';
import {artwork,selectFrames,hit,plate,pageBack} from './LevelSelection';
import {Button,EventTouch,Mask,Node,ScrollView,UITransform,Vec2,Vec3} from 'cc';
import {uiNode,playUIFeedback} from '../../framework/cocos/UIService';
import {energyWidget,label,rect,root} from './KitchenUI';

const games=[
 ['restaurant','餐厅闯关','滑动备菜 · 完成订单','kitchen-select'],
 ['packing','装盘收纳','移动餐盒 · 搭配食材','demo2-select'],
 ['harvest','仓鼠囤粮','收集谷物 · 装满粮仓','harvest'],
 ['jigsaw','仓鼠拼拼屋','滑动拼图 · 收集奖杯','jigsaw-select'],
] as const;

export async function gameBannerMenu(go:(id:string)=>void,offset:number,save:(y:number)=>void,openSettings:(page:Node)=>void){
 const art=await selectFrames(['header','nut','sheet','banner-hot','settings','select-back',...games.map(([key])=>'banner-'+key)]);
 const page=root('DemoSelect');
 addPrintBackground(page);
 energyWidget(page,sharedEnergy,-256,561,151,art.get('header'),art.get('nut'));
 const title=artwork(page,'CollectionTitle',art.get('header')!,0,561,330,80);
 label(title,'小游戏合集',0,0,250,56,35,'#56351F').isBold=true;
 hit(artwork(page,'OpenSettings',art.get('settings')!,205,561,70,70),()=>openSettings(page));
 pageBack(page,'HomeReturn',art.get('select-back')!,()=>go('home'));
 const width=638,height=992,gap=22,pad=18,listY=-59;
 plate(page,'BannerListSurface',art.get('sheet')!,0,listY,674,height);
 const heights=games.map(([key])=>{
  const size=art.get('banner-'+key)!.originalSize;return width*size.height/size.width;
 });
 const total=2*pad+heights.reduce((a,b)=>a+b,0)+(games.length-1)*gap,extent=total-height;
 const view=uiNode(page,'BannerViewport',0,listY,width+8,height);
 view.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
 const content=uiNode(view,'BannerList',0,height/2,width,total);
 content.getComponent(UITransform)!.setAnchorPoint(.5,1);
 const scroll=view.addComponent(ScrollView);scroll.content=content;scroll.horizontal=false;
 scroll.vertical=true;scroll.elastic=false;scroll.inertia=true;scroll.cancelInnerEvents=true;
 let rowTop=-pad;
 games.forEach(([key,,,route],i)=>{
  const cardHeight=heights[i];
  const card=uiNode(content,'Banner-'+key,0,rowTop-cardHeight/2,width,cardHeight);
  artwork(card,'BannerArt',art.get('banner-'+key)!,0,0,width,cardHeight);
  if(key==='harvest')artwork(card,'HotTag',art.get('banner-hot')!,width/2-67,cardHeight/2-14,134,50);
  rowTop-=cardHeight+gap;
  card.addComponent(Button);card.on(Button.EventType.CLICK,()=>{playUIFeedback();go(route);});
 });
 if(extent<=0){scroll.vertical=false;return {node:page,dispose:()=>save(0)};}
 const track=uiNode(page,'BannerScrollHandle',331,listY,44,height);
 rect(track,'ScrollRail',0,0,7,height,'#ACC2E4',3);
 const thumbHeight=height*height/total;
 const thumb=rect(track,'ScrollThumb',0,0,10,thumbHeight,'#506AA5',5);
 const travel=height-thumbHeight;
 function sync(){const y=Math.max(0,Math.min(extent,scroll.getScrollOffset().y));thumb.setPosition(0,travel/2-travel*y/extent);save(y);}
 const set=(y:number)=>{scroll.stopAutoScroll();scroll.scrollToOffset(new Vec2(0,Math.max(0,Math.min(extent,y))),0);sync();};
 const local=(e:EventTouch)=>{const p=e.getUILocation();return track.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x,p.y)).y;};
 let grab=0;
 function move(e:EventTouch){set((travel/2-local(e)+grab)*extent/travel);}
 track.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{const d=local(e)-thumb.position.y;grab=Math.abs(d)<=thumbHeight/2?d:0;move(e);});
 track.on(Node.EventType.TOUCH_MOVE,move);
 view.on('scrolling',sync);
 page.once(Node.EventType.PARENT_CHANGED,()=>set(offset));
 thumb.setPosition(0,travel/2-travel*offset/extent);


 return {node:page,dispose:sync};
}
