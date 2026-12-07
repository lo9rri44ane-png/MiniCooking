import {registerCollectionRound,settleCollectionRound} from '../kitchen/SharedEnergy';
import {plate,levelSelection} from '../kitchen/LevelSelection';
import {settleRiverGame} from '../kitchen/RiverGameLink';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {coverScreen} from '../../framework/cocos/ScreenBackdrop';
import {rewardSheet} from '../kitchen/RewardSheet';
import{game,Game,Node,Color,UIOpacity,Vec3,tween,Tween,sys,isValid}from'cc';
import{UIService,uiNode}from'../../framework/cocos/UIService';import type{PageView}from'../../framework/cocos/UIService';
import{root,label}from'../kitchen/KitchenUI';
import{animationPlayer,playKitchenClip}from'../kitchen/KitchenAnimationLibrary';import{序列帧播放器}from'../../framework/cocos/序列帧播放器';import{KitchenSound}from'../kitchen/KitchenSound';
import{Demo2Art}from'./Demo2Art';import{Demo2BoardView,drawTray}from'./Demo2BoardView';import{FOOD_KEYS,footprintBounds,gridPoint,boardMetrics,openingStep}from'./Presentation';
import{LEVELS}from'./Levels';import{Session}from'./Session';import{applyAction}from'./Rules';import{Demo2Store}from'./Demo2Store';import type{Action,Level,Order,State}from'./Types';
import {Demo2Customers,Demo2Countdown} from './Demo2Flow';
const CUSTOMER_SPECIES=['dog','rabbit','bear'];
export function registerDemo2Pages(ui:UIService):void{
 let selected=LEVELS[0],extremeTab=false;const store=new Demo2Store(sys.localStorage),go=(id:string)=>{void ui.go(id).catch(e=>ui.popup('装盘收纳暂时无法打开',String(e)));};
 ui.register('demo2-select',()=>{
  let cleared:number[]=[];try{cleared=store.load().cleared;}catch(e){ui.notify(String(e));}
  const levels=LEVELS.filter(l=>extremeTab?l.id>=12:l.id<12),current=levels.find(l=>!cleared.includes(l.id));
  return levelSelection('Demo2SelectPage','packing',levels.map(l=>({number:l.id,cleared:cleared.includes(l.id),current:l===current,
   run:()=>{selected=l;go('demo2');}})),()=>go('town-market'),{tab:{title:extremeTab?'满盘借盒　12–19':'装盘出餐　1–11',run:()=>{extremeTab=!extremeTab;go('demo2-select');}}});
 });
 registerCollectionRound(ui,'demo2','demo2-select',async()=>{const art=new Demo2Art();await art.load();try{return createDemo2Play(ui,selected,art,store,()=>go('demo2'),()=>go('demo2-select'),()=>{const next=LEVELS.find(l=>l.id===selected.id+1);if(next){selected=next;extremeTab=next.id>=12;go('demo2');}else go('demo2-select');});}catch(e){art.dispose();throw e;}});
}
function createDemo2Play(ui:UIService,level:Level,art:Demo2Art,store:Demo2Store,retry:()=>void,select:()=>void,next:()=>void):PageView{
 const n=root('Demo2PlayPage');coverScreen(art.image(n,'LunchShopWindow','window',0,0,720,1280).getChildByName('ArtVisual')!);
 const sound=new KitchenSound(),session=new Session(level),actors:序列帧播放器[]=[],tweens=new Set<Tween<Node>>();let ended=false;
 const now=()=>typeof performance!=='undefined'?performance.now():Date.now(),clock=new Demo2Countdown(level.timeLimitSeconds??300,now()),queue=new Demo2Customers(level.orders,level.customerSlots);
 let dead=false,paused=false,modal:Node|null=null,receipt='',updateGuide=()=>{};
 const metrics=boardMetrics(level.width,level.height),unit=metrics.cell;
 const guests:{x:number;player:序列帧播放器;species:string;orders:Order[]}[]=[];const orderGuest=new Map<string,number>();
 const hud=uiNode(n,'Demo2HUD',0,0,720,1280);
 const heading=plate(hud,'Demo2LevelBadge',art.frame('header'),-237,575,216,70);
 label(heading,'第'+level.id+'关 · '+level.name,0,0,198,54,23,'#62452F').isBold=true;
 const orderCount=plate(hud,'Demo2OrderCount',art.frame('header'),-50,575,146,70);
 const count=label(orderCount,'',0,11,138,29,22,'#62452F');count.isBold=true;
 const guestCount=label(orderCount,'',0,-13,134,24,17,'#74543B');guestCount.node.name='Demo2GuestsRemaining';
 const timeBox=plate(hud,'PackingClock',art.frame('header'),103,575,145,70);
 const unlimited=label(timeBox,'剩余 5:00',0,0,136,55,23,'#62452F');unlimited.node.name='Demo2TimeRemaining';
 illustratedNav(hud,'PackingLevels','选关',263,575,()=>{if(!paused&&!ended&&!session.state.won)select();});
 for(let i=0;i<3;i++){const x=level.customerSlots===1?0:(i-1)*224,species=CUSTOMER_SPECIES[i],actor=uiNode(n,'Demo2Customer-'+i,x,445,148,148),player=animationPlayer(actor,148,148),orders=queue.fill(i).orders;actors.push(player);guests.push({x,player,species,orders});orders.forEach(o=>orderGuest.set(o.id,i));void playKitchenClip(player,'customers/'+species+'/idle',true);}
 const smokePlayers=guests.map((g,i)=>{const node=uiNode(n,'Demo2Smoke-'+i,g.x,445,160,160),player=animationPlayer(node,160,160);node.active=false;actors.push(player);return player;});
 const inFlight=[0,0,0];
 const orderLayer=uiNode(n,'Demo2Orders',0,0,720,1280);
 function orderIcon(parent:Node,order:Order,x:number,y:number,unit=26):Node{const b=footprintBounds(order.shape),node=drawTray(art,parent,'Demo2OrderIcon-'+order.id,x,y,order.shape,unit,order.color);for(let i=0;i<order.foods.length;i++){const f=order.foods[i],fb=footprintBounds(f.shape),fx=(f.x+fb.w/2-b.w/2)*unit,fy=(b.h/2-f.y-fb.h/2)*unit;art.image(node,'Demo2OrderFood-'+i,FOOD_KEYS[f.kind],fx,fy,fb.w*unit*.9,fb.h*unit*.9);}return node;}
 function syncReady():void{session.state.activeOrderIds=queue.active(session.state.delivered);updateGuide();}
 function renderOrders():void{count.string='订单 '+session.state.delivered.length+'/'+level.orders.length;guestCount.string='还有 '+queue.remainingCustomers+' 位客人';}
 const pendingWaits=new Set<()=>void>();
 async function wait(seconds:number,onTick?:(t:number)=>void):Promise<boolean>{return new Promise(resolve=>{let elapsed=0,last=now(),timer:ReturnType<typeof setTimeout>;const stop=()=>{clearTimeout(timer);pendingWaits.delete(stop);resolve(false);};pendingWaits.add(stop);const tick=()=>{if(dead||ended){stop();return;}const t=now();if(!paused)elapsed+=(t-last)/1000;last=t;onTick?.(Math.min(1,elapsed/seconds));if(elapsed>=seconds){pendingWaits.delete(stop);resolve(true);return;}timer=setTimeout(tick,16);};tick();});}
 async function clip(i:number,key:string):Promise<boolean>{if(dead||ended)return false;const result=playKitchenClip(guests[i].player,'customers/'+guests[i].species+'/'+key,key==='idle');if(paused)guests[i].player.pause();return result;}
 async function smoke(i:number,key:string):Promise<void>{const p=smokePlayers[i];p.node.active=true;const playing=playKitchenClip(p,'fx/smoke_'+key,false,.5);if(paused)p.pause();await playing;if(!dead)p.node.active=false;}
 async function appear(i:number):Promise<void>{const slot=queue.slots[i],gen=slot.generation,guest=guests[i];guest.orders=slot.orders;if(level.customerSlots===1&&slot.orders.length)guest.species=CUSTOMER_SPECIES[(slot.generation-1)%3];guest.player.node.active=!!slot.orders.length;if(!slot.orders.length)return;slot.orders.forEach(o=>orderGuest.set(o.id,i));
 await Promise.all([clip(i,'appear'),smoke(i,'appear')]);if(dead||ended)return;void clip(i,'idle');const card=art.image(orderLayer,'Demo2OrderCard-'+i,slot.orders.length===1?'order-bubble-single':'order-bubble-double',guest.x,335,slot.orders.length===1?148:214,101);clearIcons(card);slot.orders.forEach((o,j)=>orderIcon(card,o,slot.orders.length===1?0:(j-.5)*91,6,Math.min(38,66/Math.max(footprintBounds(o.shape).w,footprintBounds(o.shape).h))));card.active=true;card.setScale(.8,.8,1);if(!await wait(.25,t=>{const q=.8+.2*Math.sin(t*Math.PI/2);card.setScale(q,q,1);}))return;card.setScale(1,1,1);queue.ready(i,gen);syncReady();}
 function clearIcons(card:Node):void{for(const c of [...card.children])if(c.name!=='ArtVisual'){c.removeFromParent();c.destroy();}}
 async function leave(i:number):Promise<void>{if(inFlight[i]>0||!queue.beginLeave(i,session.state.delivered))return;syncReady();const gen=queue.slots[i].generation,card=orderLayer.getChildByName('Demo2OrderCard-'+i);if(!await wait(.35,t=>{if(card){card.setScale(1-t*.15,1-t*.15,1);const op=card.getComponent(UIOpacity)||card.addComponent(UIOpacity);op.opacity=255*(1-t);}}))return;if(card){card.active=false;card.setScale(1,1,1);card.getComponent(UIOpacity)!.opacity=255;}await clip(i,'celebrate');if(dead||ended)return;await Promise.all([clip(i,'disappear'),smoke(i,'disappear')]);if(dead||ended)return;guests[i].player.node.active=false;queue.finishLeave(i,gen);renderOrders();if(!session.state.won){queue.fill(i);renderOrders();void appear(i);}else if(queue.slots.every(s=>s.phase==='empty'))finishWin();}

 renderOrders();syncReady();
 const board=new Demo2BoardView(n,level,art,session.state,perform);board.node.setSiblingIndex(n.children.length-1);
 const instructions=art.image(n,'PackingGuide','guide',0,-525,660,87);
 const chef=uiNode(instructions,'Demo2Hamster',-262,0,84,84),chefPlayer=animationPlayer(chef,84,84);actors.push(chefPlayer);void playKitchenClip(chefPlayer,'hamster/idle_empty',true);
 const feedback=label(instructions,'',37,0,522,66,24,'#62452F');
 const colorNames={red:'红',yellow:'黄',blue:'蓝',green:'绿'};
 const foodNames:Record<string,string>={bread:'面包',omelette:'玉子烧',fish:'三文鱼',waffle:'华夫饼'};
 const direction={left:'左侧',right:'右侧',top:'上方',bottom:'下方'};
 updateGuide=()=>{
  const state=session.state,coach=openingStep(level,state);
  board.showOpeningCue(coach?.action.entityId);
  if(coach){
   const color=colorNames[coach.color]+'色';
   feedback.string=coach.stage==='serve'?'把装好的'+color+'餐盒拖到'+direction[coach.side]+'同色出口':(coach.lift?'长按取出':'把')+foodNames[coach.kind]+'拖进'+color+'餐盒';
   return;
  }
  const lock=level.lockedAreas?.find(area=>state.delivered.filter(id=>!area.color||level.orders.find(o=>o.id===id)?.color===area.color).length<area.requiredDeliveries);
  if(lock){feedback.string='交付 '+lock.requiredDeliveries+' 份'+(lock.color?colorNames[lock.color]+'色':'')+'餐盒，打开备餐区';return;}
  if(level.customerSlots===1){const remaining=queue.slots[0].orders.filter(o=>!state.delivered.includes(o.id)).length;feedback.string=remaining?'先送出眼前客人的'+(remaining===1?'这盒':'两盒')+'，候场食材可以暂存':'下一位客人正在进店';return;}
  if(level.id>=12&&!state.delivered.length){feedback.string='台面放满了，先把食物借放进餐盒腾位';return;}
  feedback.string=state.delivered.length?'餐盒从同色出口送出，长按盒内食物可取出':'照订单图样装盒，再从同色出口送出';
 };
 updateGuide();
 for(let i=0;i<3;i++)void appear(i);
 const undo=illustratedButton(n,'PackingUndo','撤回',-195,-598,'compact',()=>{
  if(paused||dead||ended||session.state.won||checkTime())return;
  if(session.undo()){sound.play('undo');board.render(session.state);syncReady();renderOrders();}
  else ui.notify('本次出餐后还没有可撤回的移动');
 });
 undo.getChildByName('Label')!.setPosition(14,0);art.image(undo,'UndoIcon','undo',-39,0,24,25);
 illustratedButton(n,'PackingRetry','重试本关',0,-598,'compact',()=>{if(!paused&&!ended&&!session.state.won)retry();});
 function pauseRound(){
  if(dead||paused||ended||session.state.won||checkTime())return;
  clock.setRunning(false,now());paused=true;board.setEnabled(false);actors.forEach(p=>p.pause());tweens.forEach(t=>t.pause());sound.pause();
  const {overlay,sheet}=rewardSheet(n,'PackingPause','暂停',290,art.frame('sheet'),art.frame('header'));modal=overlay;
  label(sheet,'已送出 '+session.state.delivered.length+' / '+level.orders.length+' 份餐盒',0,12,420,58,27,'#66482F');
  illustratedButton(sheet,'PauseSelect','退出',-120,-77,'secondary',select);
  illustratedButton(sheet,'PackingResume','继续',120,-77,'primary',()=>{
   modal?.removeFromParent();modal?.destroy();modal=null;
   clock.setRunning(true,now());paused=false;board.setEnabled(true);actors.forEach(p=>p.resume());tweens.forEach(t=>t.resume());sound.resume();
  });
 }
 illustratedButton(n,'Demo2PauseButton','暂停',195,-598,'compact',pauseRound);
 game.on(Game.EVENT_HIDE,pauseRound);
 const animateDelivery=(before:State,id:string,returned:boolean)=>{const e=before.entities.find(x=>x.id===id);if(!e)return;const b=footprintBounds(e.shape),p=gridPoint(e.x,e.y,level.width,level.height,unit),fx=drawTray(art,n,'Demo2DeliveryEffect',p.x+(b.w-1)*unit/2,metrics.y+p.y-(b.h-1)*unit/2,e.shape,unit*.65,e.color);for(const [index,f] of before.foods.filter(f=>f.carrierId===id).entries()){const fb=footprintBounds(f.shape);art.image(fx,'DeliveryFood-'+index,FOOD_KEYS[f.kind],(f.x-e.x+fb.w/2-b.w/2)*unit*.65,(b.h/2-(f.y-e.y+fb.h/2))*unit*.65,fb.w*unit*.62,fb.h*unit*.62);}
 const deliveredId=session.state.delivered.find(id=>!before.delivered.includes(id)),guest=guests[orderGuest.get(deliveredId||'')||0];const destination=returned?new Vec3(240,-521,0):new Vec3(guest.x,335,0);const anim=tween(fx).to(.5,{position:destination,scale:new Vec3(.15,.15,1)},{easing:'quadIn'}).call(()=>{tweens.delete(anim);if(isValid(fx))fx.destroy();});tweens.add(anim);anim.start();};
 function perform(a:Action):void{if(dead||paused||ended||session.state.won||checkTime())return;syncReady();const before=session.state,result=applyAction(level,before,a);if(result.state===before){sound.play('blocked');ui.notify('检查通路和落点，出餐要对上客人的图样');return;}session.move(a);board.render(session.state);renderOrders();syncReady();
  if(result.events.includes('delivered')){sound.play('order_done');animateDelivery(before,a.entityId,false);const id=session.state.delivered.find(id=>!before.delivered.includes(id))!,i=queue.slotFor(id);inFlight[i]++;void (async()=>{if(!await wait(.52))return;const icon=orderLayer.getChildByName('Demo2OrderCard-'+i)?.getChildByName('Demo2OrderIcon-'+id);if(icon){const check=art.image(icon,'Demo2OrderCheck','check',0,0,45,45);check.setScale(.6,.6,1);if(!await wait(.2,t=>{const q=.6+.4*Math.sin(t*Math.PI/2);check.setScale(q,q,1);}))return;check.setScale(1,1,1);}inFlight[i]--;await leave(i);})();}
  else sound.pickup();
  if(session.state.won){
   settleCollectionRound(n,true);clock.setRunning(false,now());board.setEnabled(false);
   try{
    store.win(level.id);
    receipt=settleRiverGame('trade',String(level.id));
   }catch(e){ui.notify('完成记录保存失败，'+String(e));}
  }

 }
 function resultSheet(won:boolean){
  const {overlay,sheet}=rewardSheet(n,won?'PackingWin':'PackingTimeout',won?'出餐完成':'时间到了',465,art.frame('sheet'),art.frame('header'));modal=overlay;
  art.image(sheet,'PackingResultHamster',won?'joy':'sad',0,52,168,128);
  label(sheet,won?'已送出全部 '+level.orders.length+' 份餐盒':'已送出 '+session.state.delivered.length+' / '+level.orders.length+' 份餐盒',0,-36,480,48,28,'#62452F').isBold=true;
  if(receipt)label(sheet,receipt,0,-88,495,54,23,'#267B64');
  illustratedButton(sheet,'PackingSelect','关卡列表',-119,-156,'secondary',select);
  const another=won&&level.id<LEVELS.length;
  illustratedButton(sheet,'PackingContinue',another?'下一关':'重玩本关',119,-156,'primary',another?next:retry);
 }
 function finishWin():void{
  if(dead||ended)return;ended=true;sound.play('win');void playKitchenClip(chefPlayer,'hamster/win',false);resultSheet(true);
 }
 function checkTime():boolean{if(ended)return true;const remaining=clock.remaining(now()),seconds=Math.ceil(remaining);unlimited.string='剩余 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');unlimited.color=new Color().fromHEX(seconds<=60?'#B24737':'#62452F');if(remaining>0||session.state.won)return false;ended=true;settleCollectionRound(n,false);board.setEnabled(false);actors.forEach(p=>p.stop());tweens.forEach(t=>t.stop());sound.play('blocked');resultSheet(false);return true;}
 const clockTimer=setInterval(()=>{if(!dead&&!paused)checkTime();},100);sound.play('start');
 return{node:n,dispose:()=>{if(dead)return;dead=true;game.off(Game.EVENT_HIDE,pauseRound);pendingWaits.forEach(stop=>stop());pendingWaits.clear();clearInterval(clockTimer);board.dispose();tweens.forEach(t=>t.stop());tweens.clear();actors.forEach(p=>p.stop());sound.dispose();art.dispose();}};
}
