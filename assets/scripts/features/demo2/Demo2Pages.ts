import {registerCollectionRound,settleCollectionRound} from '../kitchen/SharedEnergy';
import {levelSelection} from '../kitchen/LevelSelection';
import{Node,Graphics,Label,Color,Button,UITransform,UIOpacity,Vec3,tween,Tween,sys,isValid}from'cc';
import{UIService,uiNode}from'../../framework/cocos/UIService';import type{PageView}from'../../framework/cocos/UIService';
import{root,rect,label,action,pageArt,pageHeading,choicePanel,clear,palette}from'../kitchen/KitchenUI';import{markFormalControls}from'../kitchen/BattleUI';
import{breakfastImage,breakfastSurface}from'../kitchen/BreakfastArt';import{animationPlayer,playKitchenClip}from'../kitchen/KitchenAnimationLibrary';import{序列帧播放器}from'../../framework/cocos/序列帧播放器';import{KitchenSound}from'../kitchen/KitchenSound';
import{Demo2Art}from'./Demo2Art';import{Demo2BoardView,poly}from'./Demo2BoardView';import{COLORS,FOOD_KEYS,footprintBounds,gridPoint,boardMetrics}from'./Presentation';
import{LEVELS}from'./Levels';import{Session}from'./Session';import{applyAction}from'./Rules';import{Demo2Store}from'./Demo2Store';import type{Action,Level,Order,State,Color as PlateColor}from'./Types';
import {Demo2Customers,Demo2Countdown} from './Demo2Flow';
const CUSTOMER_SPECIES=['dog','rabbit','bear'];
export function registerDemo2Pages(ui:UIService):void{
 let selected=LEVELS[0],extremeTab=false;const store=new Demo2Store(sys.localStorage),go=(id:string)=>{void ui.go(id).catch(e=>ui.popup('Demo2尚未打开',String(e)));};
 ui.register('demo2-select',()=>{
  let cleared:number[]=[];try{cleared=store.load().cleared;}catch(e){ui.notify(String(e));}
  const levels=LEVELS.filter(l=>extremeTab?l.id>=12:l.id<12),current=levels.find(l=>!cleared.includes(l.id));
  return levelSelection('Demo2SelectPage','packing',levels.map(l=>({number:l.id,cleared:cleared.includes(l.id),current:l===current,
   run:()=>{selected=l;go('demo2');}})),()=>go('demo-select'),{tab:{title:extremeTab?'极限借盒':'常规练习',run:()=>{extremeTab=!extremeTab;go('demo2-select');}}});
 });
 registerCollectionRound(ui,'demo2','demo2-select',async()=>{const art=new Demo2Art();await art.load();try{return createDemo2Play(ui,selected,art,store,()=>go('demo2'),()=>go('demo2-select'),()=>{const next=LEVELS.find(l=>l.id===selected.id+1);if(next){selected=next;extremeTab=next.id>=12;go('demo2');}else go('demo2-select');});}catch(e){art.dispose();throw e;}});
}
function createDemo2Play(ui:UIService,level:Level,art:Demo2Art,store:Demo2Store,retry:()=>void,select:()=>void,next:()=>void):PageView{
 const n=root('Demo2PlayPage');markFormalControls(n);breakfastImage(n,'Demo2BattleBackdrop','v9/backgrounds/battle',0,0,720,1280).setSiblingIndex(1);
 const sound=new KitchenSound(),session=new Session(level),actors:序列帧播放器[]=[],tweens=new Set<Tween<Node>>(),timers=new Set<ReturnType<typeof setTimeout>>();let ended=false;const now=()=>typeof performance!=='undefined'?performance.now():Date.now(),clock=new Demo2Countdown(level.timeLimitSeconds??300,now()),queue=new Demo2Customers(level.orders,level.customerSlots);let dead=false,paused=false,modal:Node|null=null;
 const metrics=boardMetrics(level.width,level.height),unit=metrics.cell;rect(n,'Demo2Workbench',0,-125,704,800,'#4D6254',22);
 const guests:{x:number;player:序列帧播放器;species:string;orders:Order[]}[]=[];const orderGuest=new Map<string,number>();
 const hud=uiNode(n,'Demo2HUD',0,0,720,1280);
 const banner=(name:string,title:string,x:number,y:number,w:number)=>{breakfastImage(hud,name,'v9/ui/banner',x,y,w,78);const l=label(hud,title,x,y,w-28,48,27,'#754321');l.isBold=true;return l;};
 banner('Demo2LevelBadge','Demo2 · 第'+level.id+'关',-180,578,300);const count=banner('Demo2OrderCount','订单 0/'+level.orders.length,155,578,280);
 const unlimited=label(hud,'05:00',-65,526,380,34,25,'#845B39');unlimited.node.name='Demo2TimeRemaining';
 breakfastImage(hud,'Demo2GuestCountIcon','v18/ui/customer_silhouette',163,526,34,34);
 const guestCount=label(hud,'',221,526,98,34,20,'#845B39');guestCount.node.name='Demo2GuestsRemaining';
 for(let i=0;i<3;i++){const x=level.customerSlots===1?0:(i-1)*224,species=CUSTOMER_SPECIES[i],actor=uiNode(n,'Demo2Customer-'+i,x,445,148,148),player=animationPlayer(actor,148,148),orders=queue.fill(i).orders;actors.push(player);guests.push({x,player,species,orders});orders.forEach(o=>orderGuest.set(o.id,i));void playKitchenClip(player,'customers/'+species+'/idle',true);}
 const smokePlayers=guests.map((g,i)=>{const node=uiNode(n,'Demo2Smoke-'+i,g.x,445,160,160),player=animationPlayer(node,160,160);node.active=false;actors.push(player);return player;});
 const inFlight=[0,0,0];
 const orderLayer=uiNode(n,'Demo2Orders',0,0,720,1280);
 function orderIcon(parent:Node,order:Order,x:number,y:number,unit=26):Node{const b=footprintBounds(order.shape),node=uiNode(parent,'Demo2OrderIcon-'+order.id,x,y,b.w*unit,b.h*unit);poly(node,order.shape,unit,COLORS[order.color]);for(let i=0;i<order.foods.length;i++){const f=order.foods[i],fb=footprintBounds(f.shape),fx=(f.x+fb.w/2-b.w/2)*unit,fy=(b.h/2-f.y-fb.h/2)*unit;art.image(node,'Demo2OrderFood-'+i,FOOD_KEYS[f.kind],fx,fy,fb.w*unit*.94,fb.h*unit*.94);}return node;}
 function syncReady():void{session.state.activeOrderIds=queue.active(session.state.delivered);}
 function renderOrders():void{count.string='订单 '+session.state.delivered.length+'/'+level.orders.length;guestCount.string=String(queue.remainingCustomers);}
 const pendingWaits=new Set<()=>void>();
 async function wait(seconds:number,onTick?:(t:number)=>void):Promise<boolean>{return new Promise(resolve=>{let elapsed=0,last=now(),timer:ReturnType<typeof setTimeout>;const stop=()=>{clearTimeout(timer);pendingWaits.delete(stop);resolve(false);};pendingWaits.add(stop);const tick=()=>{if(dead||ended){stop();return;}const t=now();if(!paused)elapsed+=(t-last)/1000;last=t;onTick?.(Math.min(1,elapsed/seconds));if(elapsed>=seconds){pendingWaits.delete(stop);resolve(true);return;}timer=setTimeout(tick,16);};tick();});}
 async function clip(i:number,key:string):Promise<boolean>{if(dead||ended)return false;const result=playKitchenClip(guests[i].player,'customers/'+guests[i].species+'/'+key,key==='idle');if(paused)guests[i].player.pause();return result;}
 async function smoke(i:number,key:string):Promise<void>{const p=smokePlayers[i];p.node.active=true;const playing=playKitchenClip(p,'fx/smoke_'+key,false,.5);if(paused)p.pause();await playing;if(!dead)p.node.active=false;}
 async function appear(i:number):Promise<void>{const slot=queue.slots[i],gen=slot.generation,guest=guests[i];guest.orders=slot.orders;if(level.customerSlots===1&&slot.orders.length)guest.species=CUSTOMER_SPECIES[(slot.generation-1)%3];guest.player.node.active=!!slot.orders.length;if(!slot.orders.length)return;slot.orders.forEach(o=>orderGuest.set(o.id,i));
 await Promise.all([clip(i,'appear'),smoke(i,'appear')]);if(dead||ended)return;void clip(i,'idle');const card=art.image(orderLayer,'Demo2OrderCard-'+i,slot.orders.length===1?'order-bubble-single':'order-bubble-double',guest.x,335,slot.orders.length===1?118:212,118);clearIcons(card);slot.orders.forEach((o,j)=>orderIcon(card,o,slot.orders.length===1?0:(j-.5)*96,-7,Math.min(36,70/Math.max(footprintBounds(o.shape).w,footprintBounds(o.shape).h))));card.active=true;card.setScale(.8,.8,1);if(!await wait(.25,t=>{const q=.8+.2*Math.sin(t*Math.PI/2);card.setScale(q,q,1);}))return;card.setScale(1,1,1);queue.ready(i,gen);syncReady();}
 function clearIcons(card:Node):void{for(const c of [...card.children])if(c.name!=='ArtVisual'){c.removeFromParent();c.destroy();}}
 async function leave(i:number):Promise<void>{if(inFlight[i]>0||!queue.beginLeave(i,session.state.delivered))return;syncReady();const gen=queue.slots[i].generation,card=orderLayer.getChildByName('Demo2OrderCard-'+i);if(!await wait(.35,t=>{if(card){card.setScale(1-t*.15,1-t*.15,1);const op=card.getComponent(UIOpacity)||card.addComponent(UIOpacity);op.opacity=255*(1-t);}}))return;if(card){card.active=false;card.setScale(1,1,1);card.getComponent(UIOpacity)!.opacity=255;}await clip(i,'celebrate');if(dead||ended)return;await Promise.all([clip(i,'disappear'),smoke(i,'disappear')]);if(dead||ended)return;guests[i].player.node.active=false;queue.finishLeave(i,gen);renderOrders();if(!session.state.won){queue.fill(i);renderOrders();void appear(i);}else if(queue.slots.every(s=>s.phase==='empty'))finishWin();}

 renderOrders();syncReady();
 const board=new Demo2BoardView(n,level,art,session.state,perform);board.node.setSiblingIndex(n.children.length-1);
 const chef=uiNode(n,'Demo2Hamster',-280,-521,102,102),chefPlayer=animationPlayer(chef,102,102);actors.push(chefPlayer);void playKitchenClip(chefPlayer,'hamster/idle_empty',true);
 for(let i=0;i<3;i++)void appear(i);
 rect(n,'Demo2InstructionBacking',-10,-510,390,28,'#FFF1D5',12);
 const instruction=label(n,'拖动色块 · 长按取出食物',-10,-510,380,28,17,'#704421');
 rect(n,'Demo2FeedbackBacking',100,-540,460,26,'#FFF1D5',12);
 const feedback=label(n,level.customerSlots===1?'单客窗口：候场盒暂不可交，先收纳腾位':level.id>=12?'满盘无空地：先借盒收纳，腾位后取出重组':'只接受已入场客人的订单；空餐盒不能回收',100,-540,450,26,16,'#704421');
 const undo=action(n,'撤回',-205,-592,110,110,()=>{if(paused||dead||ended||session.state.won||checkTime())return;if(session.undo()){sound.play('undo');syncReady();board.render(session.state);renderOrders();feedback.string='已撤回移动 / 装盘';}else ui.notify('没有可撤回的移动；已出餐不能撤回。');});breakfastSurface(undo,'v13/ui/undo_button');for(const l of undo.getComponentsInChildren(Label))l.node.active=false;
 action(n,'重试本关',0,-594,230,66,()=>{if(!dead&&!ended)retry();},'#827B68');action(n,'关卡列表',224,-594,210,66,select,'#827B68');
 const pause=action(n,'',305,520,64,64,()=>{if(dead||paused||ended||session.state.won||checkTime())return;clock.setRunning(false,now());paused=true;board.setEnabled(false);actors.forEach(p=>p.pause());tweens.forEach(t=>t.pause());sound.pause();modal=choicePanel(n,'休息一下','暂停期间不扣时间。完成当前客人的订单后，新客人会入场。',[{title:'继续试玩',run:()=>{modal=null;clock.setRunning(!session.state.won,now());paused=false;board.setEnabled(true);actors.forEach(p=>p.resume());tweens.forEach(t=>t.resume());sound.resume();}},{title:'重试本关',run:retry},{title:'返回选关',run:select}],false,{formal:true});});pause.name='Demo2PauseButton';breakfastSurface(pause,'v13/ui/pause_button');
 const later=(fn:()=>void,delay:number)=>{const t=setTimeout(()=>{timers.delete(t);if(!dead)fn();},delay);timers.add(t);};
 const animateDelivery=(before:State,id:string,returned:boolean)=>{const e=before.entities.find(x=>x.id===id);if(!e)return;const b=footprintBounds(e.shape),p=gridPoint(e.x,e.y,level.width,level.height,unit),fx=uiNode(n,'Demo2DeliveryEffect',p.x+(b.w-1)*unit/2,metrics.y+p.y-(b.h-1)*unit/2,b.w*unit,b.h*unit);poly(fx,e.shape,unit*.65,e.color?COLORS[e.color]:'#A0A5AA',returned);for(const f of before.foods.filter(f=>f.carrierId===id)){const fb=footprintBounds(f.shape);art.image(fx,'DeliveryFood',FOOD_KEYS[f.kind],(f.x-e.x+fb.w/2-b.w/2)*unit*.65,(b.h/2-(f.y-e.y+fb.h/2))*unit*.65,fb.w*unit*.62,fb.h*unit*.62);}
 const deliveredId=session.state.delivered.find(id=>!before.delivered.includes(id)),guest=guests[orderGuest.get(deliveredId||'')||0];const destination=returned?new Vec3(240,-521,0):new Vec3(guest.x,335,0);const anim=tween(fx).to(.5,{position:destination,scale:new Vec3(.15,.15,1)},{easing:'quadIn'}).call(()=>{tweens.delete(anim);if(isValid(fx))fx.destroy();});tweens.add(anim);anim.start();};
 function perform(a:Action):void{if(dead||paused||ended||session.state.won||checkTime())return;syncReady();const before=session.state,result=applyAction(level,before,a);if(result.state===before){sound.play('blocked');feedback.string='无法到达：请检查通路、落点形状和订单';return;}session.move(a);board.render(session.state);renderOrders();
  if(result.events.includes('delivered')){sound.play('order_done');animateDelivery(before,a.entityId,false);syncReady();feedback.string='出餐成功！';const id=session.state.delivered.find(id=>!before.delivered.includes(id))!,i=queue.slotFor(id);inFlight[i]++;void (async()=>{if(!await wait(.52))return;const icon=orderLayer.getChildByName('Demo2OrderCard-'+i)?.getChildByName('Demo2OrderIcon-'+id);if(icon){const check=breakfastImage(icon,'Demo2OrderCheck','ui/order_check',0,0,48,48);check.setScale(.6,.6,1);if(!await wait(.2,t=>{const q=.6+.4*Math.sin(t*Math.PI/2);check.setScale(q,q,1);}))return;check.setScale(1,1,1);}inFlight[i]--;await leave(i);})();}
  else{sound.pickup();feedback.string='移动完成；长按食物可重新装盘';}
  if(session.state.won){settleCollectionRound(n,true);clock.setRunning(false,now());board.setEnabled(false);}

 }
 function finishWin():void{if(dead||ended)return;ended=true;sound.play('win');try{store.win(level.id);}catch(e){ui.notify('通关有效，存档失败：'+String(e));}void playKitchenClip(chefPlayer,'hamster/win',false);modal=choicePanel(n,'下班啦！','完成全部 '+level.orders.length+' 份订单',[{title:level.id===LEVELS.length?'返回关卡':'下一关',run:next},{title:'重玩本关',run:retry},{title:'关卡列表',run:select}],false,{formal:true});}
 function checkTime():boolean{if(ended)return true;const remaining=clock.remaining(now()),seconds=Math.ceil(remaining);unlimited.string='剩余 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');unlimited.color=new Color().fromHEX(seconds<=60?'#D54F43':'#845B39');if(remaining>0||session.state.won)return false;ended=true;settleCollectionRound(n,false);board.setEnabled(false);actors.forEach(p=>p.stop());tweens.forEach(t=>t.stop());sound.play('blocked');modal=choicePanel(n,'时间到啦！','再整理一下思路，重新开工吧。',[{title:'重试本关',run:retry},{title:'关卡列表',run:select}],false,{formal:true});return true;}
 const clockTimer=setInterval(()=>{if(!dead&&!paused)checkTime();},100);sound.play('start');
 return{node:n,dispose:()=>{if(dead)return;dead=true;pendingWaits.forEach(stop=>stop());pendingWaits.clear();clearInterval(clockTimer);board.dispose();timers.forEach(clearTimeout);timers.clear();tweens.forEach(t=>t.stop());tweens.clear();actors.forEach(p=>p.stop());sound.dispose();art.dispose();}};
}
