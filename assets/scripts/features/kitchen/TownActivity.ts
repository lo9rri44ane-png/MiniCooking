import type {PlatformAdapter} from '../../framework/platform/PlatformAdapter';
import {BlockInputEvents,isValid,Label,Node,SpriteFrame,UITransform,resources,sys,tween,Tween,Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {parse} from '../merge/MergeRules';
import {newWeek,weatherForDay} from './FirstWeek';
import {readHomeTime} from './HomeClock';
import {label} from './KitchenUI';
import {KitchenSound} from './KitchenSound';
import {loadStationArt,showWorkstations,type TownWork} from './TownWorkstations';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {coverScreen} from '../../framework/cocos/ScreenBackdrop';
import {artwork,hit,plate} from './LevelSelection';
import {showReceived} from './RewardSheet';
import {preloadRewardButton,rewardButton} from './RewardButton';
import {crops,good,goods,salePrice,type Crop} from './TownGoods';
import {caught,dailyFishLimit,seedCost,orderTip,places,plots,ripeDay,work,type Activity,type Place} from './TownRules';

const watchingTip=new WeakSet<PlatformAdapter>();
const marketViews=new Set<()=>void>();

export async function openActivity(parent:Node,place:Exclude<Place,'night'>,skin:Map<string,SpriteFrame>,notify:(s:string)=>void,onClose:()=>void,platform:PlatformAdapter,launch:TownWork){
 const bg='home/outing/'+place;
 const stock=place==='garden'?Object.values(crops):place==='fishing'?[goods['河鲜'],goods['锦鲤']]:Object.values(goods);
 const props=place==='garden'?['home/outing/seedling']:place==='fishing'?['home/outing/float','home/outing/rod']:['merge/basket','home/social/rabbit'];
 const keys=[bg,'merge/peanut',...props,...stock.map(g=>g.icon)];
 const [entries,stationArt]=await Promise.all([Promise.all(keys.map(async key=>{
  const frame=await new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/'+key+'/spriteFrame',SpriteFrame,(e,f)=>e?no(e):ok(f)));
  return [key,frame] as const;
 })),loadStationArt(place)]);
 const frames=new Map(entries);
 if(place==='market'&&platform.canShowRewardedAd)await preloadRewardButton();
 if(!parent.isValid)return;
 const page=uiNode(parent,'TownVisit-'+place,0,0,720,1280);page.addComponent(BlockInputEvents);
 const backdrop=artwork(page,'LocationArt',frames.get(bg)!,0,0,720,1280);
 coverScreen(backdrop);
 const sound=new KitchenSound();
 const read=()=>parse(sys.localStorage.getItem(mergeSaveKey),Date.now());
 let content:Node,plot=0,seed:Crop='菜园青菜',gold=false,day=readHomeTime().day;
 let order:string[]|null=null,packed=0;
 let updateRod=()=>{};
 let phase:'idle'|'cast'|'bite'|'reel'='idle',timer:ReturnType<typeof setTimeout>|undefined;
 const header=artwork(page,'LocationHeader',skin.get('header')!,0,550,312,78);
 label(header,places[place].name,0,0,274,60,35).isBold=true;
 function scenePoint(holder:Node,u:number,v:number){
  const tr=backdrop.getComponent(UITransform)!;
  const align=()=>holder.setPosition(backdrop.position.x+(u-.5)*tr.width,backdrop.position.y+(.5-v)*tr.height);
  align();backdrop.on(Node.EventType.SIZE_CHANGED,align);backdrop.on(Node.EventType.TRANSFORM_CHANGED,align);
  holder.once(Node.EventType.NODE_DESTROYED,()=>{
   if(isValid(backdrop,true)){backdrop.off(Node.EventType.SIZE_CHANGED,align);backdrop.off(Node.EventType.TRANSFORM_CHANGED,align);}
  });
 }
 function control(host:Node,id:string,title:string,x:number,y:number,width:number,run:()=>void,primary=true){
  const kind=width>=200?(primary?'primary':'secondary'):'compact';
  const n=illustratedButton(host,id,title,x,y,kind,run);
  if(id.startsWith('Plot-')&&primary)artwork(n,'SelectedPlot',skin.get('check')!,57,17,24,24);
  return n;
 }
 const dayBadge=artwork(page,'LocalDay',skin.get('header')!,-252,550,172,62);
 const date=label(dayBadge,'',0,0,136,48,23);
 illustratedNav(page,'LeavePlace','地图',255,550,close);
 const workArea=uiNode(page,'ActivityWorkArea',0,0,720,1280);
 function close(){
  cleanup();
  page.removeFromParent();page.destroy();onClose();
 }
 function commit(action:Activity){
  try{
   if(action.kind==='serve'&&watchingTip.has(platform)){notify('上一篮的小费正在结算');return;}
   const account=read(),result=work(account.week??newWeek(),account.peanuts,readHomeTime().day,action);
   sys.localStorage.setItem(mergeSaveKey,JSON.stringify({...account,week:result.week,peanuts:result.peanuts}));
   if(action.kind==='serve'){order=null;packed=0;}
   if(!page.isValid||!page.parent){
    if(action.kind==='tip')notify('集市小费 +'+result.rewards['花生']+' 花生');
    return;
   }
   sound.play(Object.keys(result.rewards).some(k=>k.startsWith('★'))?'unlock':action.kind==='water'?'bubble':'check');
   render();
   const items=Object.entries(result.rewards).map(([name,amount])=>({name,amount,icon:frames.get(good(name)?.icon??'merge/peanut')!}));
   const receipt=()=>{if(items.length&&page.isValid&&page.parent)showReceived(page,items,skin.get('sheet')!,skin.get('header')!,skin.get('primary')!);};
   if(action.kind==='catch'&&items.length){
    const landed=artwork(page,'LandedCatch',items[0].icon,29,-116,105,94);
    landed.setScale(.5,.5,1);landed.angle=-18;
    tween(landed).to(.24,{position:new Vec3(2,11,0),scale:Vec3.ONE,angle:11},{easing:'quadOut'})
     .to(.29,{position:new Vec3(-132,-145,0),scale:new Vec3(.82,.82,1),angle:-7},{easing:'quadIn'})
     .call(()=>{phase='idle';updateRod();landed.destroy();receipt();}).start();
   }else{
    if(action.kind==='plant'||action.kind==='water'){
     const marker=content.getChildByPath('Bed-'+action.plot+'/Plant-'+action.plot);
     if(marker){marker.setScale(.77,.77,1);tween(marker).to(.3,{scale:Vec3.ONE},{easing:'backOut'}).start();}
    }
    receipt();
   }
  }catch(e){if(action.kind==='catch'){phase='idle';updateRod();}notify(e instanceof Error?e.message:String(e));}
 }
 async function doubleTip(receiptDay:number){
  if(watchingTip.has(platform))return;
  try{
   const receipt=read().week?.stall;
   if(!receipt||receipt.day!==receiptDay||receipt.claimed)return;
   watchingTip.add(platform);
   marketViews.forEach(update=>update());
   const result=await platform.showRewardedAd();
   if(!result.ok||result.status!=='completed'){notify(result.status==='cancelled'?'已保留原小费':'广告暂不可用');return;}
   commit({kind:'tip',receiptDay});
  }catch(e){notify(e instanceof Error?e.message:'暂时无法领取小费');}
  finally{watchingTip.delete(platform);marketViews.forEach(update=>update());}
 }
 function cast(){
  const w=read().week??newWeek();
  if(caught(w,readHomeTime().day)>=dailyFishLimit(w)){notify('今天已收竿，明天再来');return;}
  if(phase==='cast'){notify('等浮漂沉下再提竿');return;}
  if(phase==='reel')return;
  if(phase==='bite'){
   clearTimeout(timer);phase='reel';sound.play('step');updateRod();
   commit({kind:'catch'});return;
  }
  phase='cast';sound.play('bubble');updateRod();
  timer=setTimeout(()=>{phase='bite';sound.play('bubble');updateRod();timer=setTimeout(escapeFish,7500);},1500+Math.random()*1200);
 }
 function escapeFish(){phase='idle';updateRod();notify('鱼游走了，可以再抛一次');}
 function render(){
  if(content){content.removeFromParent();content.destroy();}
  content=uiNode(workArea,'ActivityControls',0,0,720,1280);
  const account=read(),w=account.week??newWeek();
  if(!order)showWorkstations(content,stationArt,skin.get('header')!,()=>({day:readHomeTime().day,week:read().week??newWeek()}),launch,notify);
  date.string='第 '+day+' 天';
  const panel=plate(content,'WorkBench',skin.get('sheet')!,0,place==='market'?-256:-435,665,place==='market'?675:337);
  if(place==='garden'){
   const beds=plots(w,day),selected=beds[plot],ready=selected&&ripeDay(selected)<=day;
   beds.forEach((p,i)=>{
    const bed=uiNode(content,'Bed-'+i,0,0,160,130);
    scenePoint(bed,[.178,.50,.825][i],i===1?.588:.493);
    const ripe=p&&ripeDay(p)<=day;
    const marker=p?artwork(bed,'Plant-'+i,frames.get(ripe?crops[p.crop].icon:'home/outing/seedling')!,0,12,ripe?100:72,ripe?100:72)
      :uiNode(bed,'Plant-'+i,0,12,135,100);
    const select=()=>{plot=i;render();};hit(marker,select);
    control(bed,'Plot-'+i,p?(ripe?'可收获':p.watered===undefined?'待浇水':'生长中'):'空菜畦',0,-52,153,select,i===plot);
   });
   const title=selected?selected.crop+' · '+(ready?'成熟':selected.watered===undefined?'需要浇水':'第 '+ripeDay(selected)+' 天成熟'):weatherForDay(day).includes('雨')?'选择种子 · 雨水润土':'选择种子';
   label(panel,title,0,112,600,55,30).isBold=true;
   if(!selected){
    (Object.keys(crops) as Crop[]).forEach((k,i)=>{
     const x=(i-1)*200;
     const card=artwork(panel,'Seed-'+i,skin.get('secondary')!,x,28,185,70);
     artwork(card,'CropIcon',frames.get(crops[k].icon)!,-55,0,42,42);
     label(card,k==='菜园青菜'?'青菜':k,10,0,92,43,24,'#4E3828');
     if(k===seed)artwork(card,'SelectedSeed',skin.get('check')!,66,13,22,21);
     hit(card,()=>{seed=k;render();});
    });
    const spec=crops[seed],cost=seedCost(w,seed);
    label(panel,(cost?cost+' 花生':'免费种子')+'  ·  '+spec.days+' 天成熟  ·  收 '+spec.yield+' 份',0,-40,595,44,23);
    control(panel,'GardenAction','播种',0,-108,226,()=>commit({kind:'plant',plot,crop:seed}));
   }else{
    artwork(panel,'SelectedCrop',frames.get(crops[selected.crop].icon)!,-84,12,75,75);
    label(panel,'预计收获 ×'+crops[selected.crop].yield,58,12,245,50,25);
    if(ready||selected.watered===undefined)control(panel,'GardenAction',ready?'收获':'浇水',0,-100,236,()=>commit({kind:ready?'harvest':'water',plot}));
    else label(panel,'已浇水，可以去照看别的菜畦',0,-96,570,52,24);
   }
  }else if(place==='fishing'){
   const limit=dailyFishLimit(w),left=Math.max(0,limit-caught(w,day));
   const rod=artwork(content,'FishingRod',frames.get('home/outing/rod')!,-190,-144,183,195);
   const bob=artwork(content,'Bobber',frames.get('home/outing/float')!,29,-116,42,58);
   tween(bob).repeatForever(tween().by(.45,{position:new Vec3(0,6,0)}).by(.45,{position:new Vec3(0,-6,0)})).start();
   label(panel,'今日可带回 '+left+' / '+limit+' 尾',0,105,560,60,31).isBold=true;
   const status={idle:left?(weatherForDay(day).includes('雨')?'今天有雨，锦鲤会靠岸':'抛竿入水，留意浮漂'):'鱼篓满了，明天再来',cast:'留意浮漂，等鱼咬钩',bite:'浮漂沉了，快提竿！',reel:'鱼上钩了，正在收线！'};
   const message=label(panel,'',0,18,588,60,27);
   const action=control(panel,left?'FishingAction':'FishingBack','',0,-95,230,left?cast:close);
   const caption=action.getChildByName('Label')!.getComponent(Label)!;
   updateRod=()=>{
    bob.active=phase!=='idle';bob.setScale(phase==='bite'?.8:1,phase==='bite'?.8:1,1);
    Tween.stopAllByTarget(rod);tween(rod).to(.22,{angle:phase==='cast'?-15:phase==='bite'?-24:phase==='reel'?14:2},{easing:'sineOut'}).start();
    message.string=status[phase];caption.string=left?({idle:'抛竿',cast:'等候',bite:'提竿',reel:'收线中'})[phase]:'返回地图';
   };
   updateRod();
  }else{
   const regular=Object.keys(goods).filter(k=>w.bag[k]>0);
   const receipt=w.stall;
   if(order){
    if(!order.length){
     label(panel,'选一份主打货品',0,240,490,64,34).isBold=true;
     artwork(panel,'Guest',frames.get('home/social/rabbit')!,0,115,140,145);
     regular.forEach((name,i)=>{
      const x=((i%3)-1)*170,y=-15-Math.floor(i/3)*100;
      const item=artwork(panel,'Offer-'+name,frames.get(good(name)!.icon)!,x,y,78,78);
      label(panel,name,x,y-48,158,32,20);
      hit(item,()=>{
       const stock=[name,...regular.filter(k=>k!==name)];
       order=[];
       for(let round=0;round<3;round++)for(const k of stock)if(order.length<3&&w.bag[k]>round)order.push(k);
       render();
      });
     });
     control(panel,'CancelOrder','收摊',0,-260,160,()=>{order=null;render();},false);
     return;
    }
    const current=order[packed];
    artwork(panel,'Customer',frames.get('home/social/rabbit')!,-189,186,120,145);
    artwork(panel,'ShoppingBasket',frames.get('merge/basket')!,0,180,154,142);
    label(panel,'预订篮  '+packed+' / '+order.length,0,274,370,58,30).isBold=true;
    if(current)artwork(panel,'Wanted',frames.get(goods[current as keyof typeof goods].icon)!,171,180,102,102);
    label(panel,current?'装入 '+current:'货已装齐',0,66,540,52,30);
    regular.forEach((name,i)=>{
     const x=((i%3)-1)*172,y=-24-Math.floor(i/3)*84;
     const n=artwork(panel,'Pack-'+name,frames.get(good(name)!.icon)!,x,y,82,82);
     hit(n,()=>{
      if(name!==current){notify('这一份需要'+(current??'先交付'));return;}
      packed++;sound.pickup();render();
      const basket=content.getChildByName('WorkBench')?.getChildByName('ShoppingBasket');
      if(basket){basket.setScale(.86,.86,1);tween(basket).to(.23,{scale:Vec3.ONE},{easing:'backOut'}).start();}
     });
    });
    if(!current)control(panel,'ServeOrder','交付 · 小费 +'+orderTip(w,order.length),0,-210,310,()=>{
     commit({kind:'serve',items:order!});
    });
    control(panel,'CancelOrder','收摊',0,-282,156,()=>{order=null;packed=0;render();},false);
    return;
   }
   if(receipt&&!receipt.claimed&&platform.canShowRewardedAd&&!watchingTip.has(platform)){
    const button=rewardButton(content,0,194,(platform.testRewards?'测试领取 +':'小费 +')+receipt.tip,()=>void doubleTip(receipt.day));
    button.name='MarketTip';
   }
   if(receipt?.day!==day&&!watchingTip.has(platform))control(content,'StartStall','接待预订客',0,105,260,()=>{
    if(!regular.length){notify('先带一份普通收获来摆摊');return;}
    order=[];packed=0;

    render();
   });
   const filter=()=>{gold=!gold;render();};
   label(panel,'我的货摊',-175,271,230,58,33).isBold=true;
   control(panel,'MarketGrade',gold?'★ 金星':'普通品质',181,270,180,filter,false);
   const purse=artwork(panel,'WalletIcon',frames.get('merge/peanut')!,-244,202,44,44);
   label(panel,String(account.peanuts),purse.position.x+80,202,110,45,25);
   Object.entries(goods).forEach(([base,g],i)=>{
    const name=(gold?'★':'')+base,n=w.bag[name]||0,y=126-i*88;
    artwork(panel,'Goods-'+i,frames.get(g.icon)!,-244,y,64,64);
    label(panel,name,-105,y+12,204,42,26).isBold=true;
    label(panel,'库存 '+n,-109,y-20,200,33,19);
    control(panel,'Sell-'+i,(n?'出售 · ':'')+salePrice(name)+' 花生',162,y,213,()=>commit({kind:'sell',name}),!!n);
   });
  }
 }
 const refreshMarket=()=>{if(page.isValid&&page.parent)render();};
 const clock=setInterval(()=>{const next=readHomeTime().day;if(next!==day){day=next;render();}},500);
 let cleaned=false;
 function cleanup(){if(cleaned)return;cleaned=true;clearTimeout(timer);clearInterval(clock);sound.dispose();marketViews.delete(refreshMarket);}
 if(place==='market')marketViews.add(refreshMarket);
 page.once(Node.EventType.NODE_DESTROYED,cleanup);
 render();return close;
}
