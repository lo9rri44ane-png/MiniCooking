import {BlockInputEvents,Label,Node,SpriteFrame,resources,sys,tween,Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {parse} from '../merge/MergeRules';
import {newWeek} from './FirstWeek';
import {readHomeTime} from './HomeClock';
import {label} from './KitchenUI';
import {KitchenSound} from './KitchenSound';
import {artwork,hit,plate} from './LevelSelection';
import {showReceived} from './RewardSheet';
import {crops,good,goods,salePrice,type Crop} from './TownGoods';
import {caught,fishLimit,places,plots,ripeDay,work,type Activity,type Place} from './TownRules';

export async function openActivity(parent:Node,place:Place,skin:Map<string,SpriteFrame>,notify:(s:string)=>void,onClose:()=>void){
 const bg='home/outing/'+place;
 const keys=[bg,'home/outing/seedling','home/outing/float','home/social/item-7','merge/peanut',...Object.values(goods).map(g=>g.icon)];
 const frames=new Map(await Promise.all(keys.map(async key=>{
  const frame=await new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/'+key+'/spriteFrame',SpriteFrame,(e,f)=>e?no(e):ok(f)));
  return [key,frame] as const;
 })));
 if(!parent.isValid)return;
 const page=uiNode(parent,'TownVisit-'+place,0,0,720,1280);page.addComponent(BlockInputEvents);
 artwork(page,'LocationArt',frames.get(bg)!,0,0,720,1280);
 const sound=new KitchenSound();
 const read=()=>parse(sys.localStorage.getItem(mergeSaveKey),Date.now());
 let content:Node,plot=0,seed:Crop='菜园青菜',gold=false,day=readHomeTime().day;
 let updateRod=()=>{};
 let phase:'idle'|'cast'|'bite'|'reel'='idle',timer:ReturnType<typeof setTimeout>|undefined;
 const header=plate(page,'LocationHeader',skin.get('header')!,0,550,312,74);
 label(header,places[place].name,0,0,274,60,35).isBold=true;
 function control(host:Node,id:string,title:string,x:number,y:number,width:number,run:()=>void,primary=true){
  const n=plate(host,id,skin.get(primary?'primary':'header')!,x,y,width,65);
  label(n,title,0,0,width-15,54,25,primary?'#FFFFFF':'#63452D').isBold=true;hit(n,run);return n;
 }
 const dayBadge=plate(page,'LocalDay',skin.get('header')!,-240,550,152,58);
 const date=label(dayBadge,'',0,0,136,48,23);
 control(page,'LeavePlace','地图',259,550,133,close,false);
 function close(){
  clearTimeout(timer);clearInterval(clock);sound.dispose();
  page.removeFromParent();page.destroy();onClose();
 }
 function commit(action:Activity){
  try{
   const account=read(),result=work(account.week??newWeek(),account.peanuts,readHomeTime().day,action);
   sys.localStorage.setItem(mergeSaveKey,JSON.stringify({...account,week:result.week,peanuts:result.peanuts}));
   sound.play(Object.keys(result.rewards).some(k=>k.startsWith('★'))?'unlock':action.kind==='water'?'bubble':'check');
   render();
   const items=Object.entries(result.rewards).map(([name,amount])=>({name,amount,icon:frames.get(good(name)?.icon??'merge/peanut')!}));
   if(items.length)showReceived(page,items,skin.get('sheet')!,skin.get('header')!,skin.get('primary')!);
  }catch(e){notify(e instanceof Error?e.message:String(e));}
 }
 function cast(){
  const w=read().week??newWeek();
  if(caught(w,readHomeTime().day)>=fishLimit){notify('今天已收竿，明天再来');return;}
  if(phase==='cast'){notify('等浮漂沉下再提竿');return;}
  if(phase==='reel')return;
  if(phase==='bite'){
   clearTimeout(timer);phase='reel';sound.play('step');updateRod();
   timer=setTimeout(()=>{phase='idle';commit({kind:'catch'});},700);return;
  }
  phase='cast';sound.play('bubble');updateRod();
  timer=setTimeout(()=>{phase='bite';sound.play('bubble');updateRod();timer=setTimeout(escapeFish,7500);},1500+Math.random()*1200);
 }
 function escapeFish(){phase='idle';updateRod();notify('鱼游走了，可以再抛一次');}
 function render(){
  if(content){content.removeFromParent();content.destroy();}
  content=uiNode(page,'ActivityControls',0,0,720,1280);
  const account=read(),w=account.week??newWeek();
  date.string='第 '+day+' 天';
  const panel=plate(content,'WorkBench',skin.get('sheet')!,0,place==='market'?-256:-435,665,place==='market'?675:337);
  if(place==='garden'){
   const beds=plots(w),selected=beds[plot],ready=selected&&ripeDay(selected)<=day;
   beds.forEach((p,i)=>{
    const x=(i-1)*192,y=i===1?-132:-40;
    const ripe=p&&ripeDay(p)<=day;
    const frame=p?(ripe?crops[p.crop].icon:'home/outing/seedling'):'home/social/item-7';
    const marker=artwork(content,'Plant-'+i,frames.get(frame)!,x,y,ripe?112:82,ripe?112:82);
    const select=()=>{plot=i;render();};hit(marker,select);
    control(content,'Plot-'+i,p?(ripe?'可收获':p.watered===undefined?'待浇水':'生长中'):'空菜畦',x,y-74,153,select,i===plot);
   });
   const title=selected?selected.crop+' · '+(ready?'成熟':selected.watered===undefined?'需要浇水':'第 '+ripeDay(selected)+' 天成熟'):'选择种子';
   label(panel,title,0,112,600,55,30).isBold=true;
   if(!selected){
    (Object.keys(crops) as Crop[]).forEach((k,i)=>{
     const x=(i-1)*200;
     const card=plate(panel,'Seed-'+i,skin.get(k===seed?'primary':'header')!,x,28,185,76);
     artwork(card,'CropIcon',frames.get(crops[k].icon)!,-53,0,52,52);
     label(card,k==='菜园青菜'?'青菜':k,26,0,117,52,24,k===seed?'#FFFFFF':'#63452D');hit(card,()=>{seed=k;render();});
    });
    const spec=crops[seed];
    label(panel,(spec.cost?spec.cost+' 花生':'免费种子')+'  ·  '+spec.days+' 天成熟  ·  收 '+spec.yield+' 份',0,-40,595,44,23);
    control(panel,'GardenAction','播种',0,-108,226,()=>commit({kind:'plant',plot,crop:seed}));
   }else{
    artwork(panel,'SelectedCrop',frames.get(crops[selected.crop].icon)!,-84,12,75,75);
    label(panel,'预计收获 ×'+crops[selected.crop].yield,58,12,245,50,25);
    if(ready||selected.watered===undefined)control(panel,'GardenAction',ready?'收获':'浇水',0,-100,236,()=>commit({kind:ready?'harvest':'water',plot}));
    else label(panel,'已浇水，可以去照看别的菜畦',0,-96,570,52,24);
   }
  }else if(place==='fishing'){
   const left=fishLimit-caught(w,day);
   const bob=artwork(content,'Bobber',frames.get('home/outing/float')!,29,-173,48,67);
   tween(bob).repeatForever(tween().by(.45,{position:new Vec3(0,6,0)}).by(.45,{position:new Vec3(0,-6,0)})).start();
   label(panel,'今日可带回 '+left+' / '+fishLimit+' 尾',0,105,560,60,31).isBold=true;
   const status={idle:left?'抛竿入水，留意浮漂':'鱼篓满了，明天再来',cast:'留意浮漂，等鱼咬钩',bite:'浮漂沉了，快提竿！',reel:'鱼上钩了，正在收线！'};
   const message=label(panel,'',0,18,588,60,27);
   const action=control(panel,left?'FishingAction':'FishingBack','',0,-95,230,left?cast:close);
   const caption=action.getChildByName('Label')!.getComponent(Label)!;
   updateRod=()=>{
    bob.active=phase!=='idle';bob.setScale(phase==='bite'?.8:1,phase==='bite'?.8:1,1);
    message.string=status[phase];caption.string=left?({idle:'抛竿',cast:'等候',bite:'提竿',reel:'收线中'})[phase]:'返回地图';
   };
   updateRod();
  }else{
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
 const clock=setInterval(()=>{const next=readHomeTime().day;if(next!==day){day=next;render();}},500);
 render();return close;
}
