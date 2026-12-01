import {sharedEnergy} from './SharedEnergy';
import {artwork,selectFrames,hit} from './LevelSelection';
import {Button,EventTouch,Label,Mask,Node,resources,ScrollView,Sprite,SpriteFrame,UITransform,Vec2,Vec3} from 'cc';
import {uiNode,playUIFeedback} from '../../framework/cocos/UIService';
import {energyWidget,action,label,pageArt,pageHeading,rect,root} from './KitchenUI';

const games=[
 ['restaurant','餐厅闯关','滑动备菜 · 完成订单','kitchen-select'],
 ['packing','装盘收纳','移动餐盒 · 搭配食材','demo2-select'],
 ['harvest','仓鼠囤粮','收集谷物 · 装满粮仓','harvest'],
 ['bubble','泡泡囤粮','瞄准发射 · 消除泡泡','bubble-select'],
 ['jigsaw','仓鼠拼拼屋','滑动拼图 · 收集奖杯','jigsaw-select'],
] as const;

export async function gameBannerMenu(go:(id:string)=>void,offset:number,save:(y:number)=>void,openSettings:(page:Node)=>void){
 const art=await selectFrames(['chestnut-energy','background','collection-title','settings',...games.map(([key])=>'banner-'+key)]);
 const page=root('DemoSelect');artwork(page,'SelectBackdrop',art.get('background')!,0,0,720,1280);
 energyWidget(page,sharedEnergy,-256,561,151,art.get('chestnut-energy'));
 artwork(page,'CollectionTitle',art.get('collection-title')!,0,561,330,80);
 hit(artwork(page,'OpenSettings',art.get('settings')!,292,554,78,78),()=>openSettings(page));
 const width=608,height=1040,cardHeight=208,gap=18,pad=8;
 const total=2*pad+games.length*cardHeight+(games.length-1)*gap,extent=total-height;
 const view=uiNode(page,'BannerViewport',-8,-34,width,height);
 view.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
 const content=uiNode(view,'BannerList',0,height/2,width,total);
 content.getComponent(UITransform)!.setAnchorPoint(.5,1);
 const scroll=view.addComponent(ScrollView);scroll.content=content;scroll.horizontal=false;
 scroll.vertical=true;scroll.elastic=false;scroll.inertia=true;scroll.cancelInnerEvents=true;
 games.forEach(([key,title,description,route],i)=>{
  const card=uiNode(content,'Banner-'+key,0,-pad-cardHeight/2-i*(cardHeight+gap),width,cardHeight);
  artwork(card,'BannerArt',art.get('banner-'+key)!,0,0,width,cardHeight);
  card.addComponent(Button);card.on(Button.EventType.CLICK,()=>{playUIFeedback();go(route);});
 });
 const track=uiNode(page,'BannerScrollHandle',324,-34,44,height);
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
