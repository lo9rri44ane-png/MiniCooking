import {rewardSheet,showReceived} from '../kitchen/RewardSheet';
import {chapter} from '../kitchen/FirstWeek';
import {Label,Color,EventTouch,Graphics,Node,resources,Sprite,SpriteFrame,sys,Tween,tween,UIOpacity,UITransform,Vec3} from 'cc';
import {UIService,uiNode} from '../../framework/cocos/UIService';
import {addPrintBackground} from '../../framework/cocos/PrintBackground';
import {artwork,hit,plate} from '../kitchen/LevelSelection';
import {label,root} from '../kitchen/KitchenUI';
import {KitchenSound} from '../kitchen/KitchenSound';
import {readHomeTime} from '../kitchen/HomeClock';
import * as rules from './MergeRules';
import type {Item,State} from './MergeRules';

import {peanutWallet,mergeSaveKey as saveKey} from './PeanutWallet';
import {neighbor,neighbors,readSocial,socialKey} from '../kitchen/HomeSocialRules';
const pitch=91;
const food={
 bread:['小面团','发酵面团','奶油吐司','夹心面包','野餐面包篮'],
 berry:['草莓','草莓切片','草莓果泥','草莓果酱','果酱礼篮']
};
const tool=(i:Item)=>i.kind==='oven'||i.kind==='basket';
const source=(i:Item):Item=>({kind:i.kind==='berry'||i.kind==='basket'?'basket':'oven',tier:1});
const output=(i:Item,tier=1):Item=>({kind:i.kind==='oven'?'bread':'berry',tier});
const path=(i:Item)=>'merge/'+i.kind+(tool(i)?'':i.tier);
const title=(i:Item)=>i.kind==='oven'?'家用烤箱':i.kind==='basket'?'采果篮':food[i.kind][i.tier-1];
const xy=(i:number)=>new Vec3((i%7-3)*pitch,239-Math.floor(i/7)*pitch,0);
const same=(a:Item|null,b:Item)=>a?.kind===b.kind&&a.tier===b.tier;
export const mergeFrames=['home/social/energy','round-hud/sheet','round-hud/primary','round-hud/secondary','round-hud/close','select/select-back','select/check','ui/shared/header','merge/rabbit','merge/bear','round-hud/joy',
 ...['frame','crate','tile-a','tile-b','oven','basket','peanut'].map(k=>'merge/'+k),...Object.entries(food).flatMap(([k,f])=>f.map((_,i)=>'merge/'+k+(i+1)))];

export function registerMerge(ui:UIService){
 ui.register('merge-play',async()=>{
  const now=Date.now(),raw=sys.localStorage.getItem(saveKey);
  let state=raw?rules.parse(raw,now):rules.initial(now);
  const social=readSocial(sys.localStorage.getItem(socialKey));
  const offers=social.offers??(social.offerDay?[social.offerDay]:[]);
  function checkTask(s:State){
   const day=offers.find(d=>!(s.givenTasks??[s.lastTaskDay]).includes(d));
   return day?rules.offerTask(s,day,neighbor(day)==='rabbit'?'berry':'bread'):s;
  }
  state=checkTask(state);
  const frames=new Map(await Promise.all(mergeFrames.map(async k=>{
   const resource='art/latest/'+k+'/spriteFrame';
   const f=resources.get(resource,SpriteFrame)??await new Promise<SpriteFrame>((yes,no)=>resources.load(resource,SpriteFrame,(e,v)=>e?no(e):yes(v)));
   return [k,f] as const;
  })));
  const page=root('MergePage'),sound=new KitchenSound();
  addPrintBackground(page);
  const image=(parent:Node,id:string,key:string,x:number,y:number,w:number,h=w)=>artwork(parent,id,frames.get(key)!,x,y,w,h);
  const panel=(parent:Node,id:string,x:number,y:number,w:number,h:number,skin='round-hud/sheet')=>plate(parent,id,frames.get(skin)!,x,y,w,h);
  const txt=(p:Node,v:string,x:number,y:number,w:number,h:number,size:number,color='#62452F')=>label(p,v,x,y,w,h,size,color);
  function button(p:Node,id:string,value:string,x:number,y:number,w:number,run:()=>void,secondary=false){
   const n=panel(p,id,x,y,w,62,secondary?'round-hud/secondary':'round-hud/primary');
   txt(n,value,0,0,w-12,52,26,secondary?'#684322':'#FFFFFF').isBold=true;hit(n,run);return n;
  }
  function clear(n:Node){for(const c of [...n.children]){c.removeFromParent();c.destroy();}}
  function artItem(p:Node,i:Item,x:number,y:number,w:number,id='Piece'){
   const n=image(p,id,path(i),x,y,w);
   if(tool(i)&&(id==='HeldItem'||p.name.startsWith('Cell-'))){
    const badge=image(n,'ProductionEnergy','home/social/energy',-w*.29,w*.28,w*.43);
    const active=state.energy>0&&!state.cells[id==='HeldItem'?origin:Number(p.name.slice(5))]?.ice&&rules.remaining(i,Date.now())>0;
    badge.getComponent(Sprite)!.grayscale=!active;
    if(active)tween(badge).repeatForever(tween().to(.68,{scale:new Vec3(1.16,1.16,1)}).to(.68,{scale:Vec3.ONE})).start();
   }
   if(tool(i)&&i.tier>1)txt(n,'Ⅱ',w*.28,-w*.29,w*.4,23,21,'#67390D').isBold=true;
   return n;
  }
  const clock=panel(page,'Calendar',-203,580,226,68,'ui/shared/header'),energy=panel(page,'Energy',3,580,148,68,'ui/shared/header');
  const {node:money,amount:moneyText}=peanutWallet(page,frames.get('ui/shared/header')!,frames.get('merge/peanut')!,164,580);
  const timeText=txt(clock,'',0,0,215,53,22),energyText=txt(energy,'',20,0,94,52,22);

  image(energy,'EnergyIcon','home/social/energy',-40,0,40);
  hit(image(page,'MergeBack','select/select-back',305,580,64),()=>void ui.go('home'));
  const ordersRoot=uiNode(page,'Orders',0,0,720,1280);
  panel(page,'BoardBacking',0,-79.5,665,754);
  const board=uiNode(page,'MergeBoard',0,0,680,800);
  const info=panel(page,'Info',0,-539,669,130),details=uiNode(info,'InfoContent',0,0,660,124);
  const fx=uiNode(page,'Effects',0,0,720,1280);
  let selected=-1,lastTap=-1,lastTime=0,modal:Node|null=null,dead=false;
  let finger:number|null=null,start=new Vec3(),origin=-1,ghost:Node|null=null;
  function hud(){
   const t=readHomeTime();timeText.string='第'+t.day+'天  '+t.time;energyText.string=String(state.energy);moneyText.string=String(state.peanuts);
  }
  function apply(act:()=>State){
   try{const next=checkTask(act());sys.localStorage.setItem(saveKey,JSON.stringify(next));state=next;return true;}
   catch(e){ui.notify(e instanceof Error?e.message:String(e));return false;}
  }
  function bounce(n:Node){Tween.stopAllByTarget(n);n.setScale(.87,.87,1);tween(n).to(.12,{scale:new Vec3(1.05,1.05,1)}).to(.09,{scale:Vec3.ONE}).start();}
  function fly(key:string,a:Vec3,b:Vec3,w:number,delay=0){
   const n=image(fx,'Fly',key,a.x,a.y,w);
   tween(n).delay(delay).to(.31,{position:b,scale:new Vec3(.72,.72,1)},{easing:'sineInOut'}).call(()=>n.destroy()).start();
  }
  const book=button(page,'DiscoveryBook','图鉴',227,-602,178,showBook);
  function showBook(){
   if(state.pending)return;
   const n=dialog('discovery','料理图鉴',820);
   hit(image(n,'Close','round-hud/close',247,356,53),close);
   (['oven','bread','basket','berry'] as const).forEach((kind,row)=>{
    const y=229-row*142;
    txt(n,({oven:'烤箱',bread:'烘焙',basket:'采果篮',berry:'草莓'})[kind],-213,y,103,63,22);
    for(let tier=1;tier<=rules.maxTier(kind);tier++){
     const item={kind,tier},slot=panel(n,'Entry-'+kind+tier,-120+(tier-1)*89,y,83,108);
     if(tier>state.discovered[kind]){txt(slot,'？',0,0,68,60,26);continue;}
     artItem(slot,item,0,15,56);
     const claimed=state.claims?.includes(kind+'-'+tier);
     txt(slot,claimed?'已领取':'领 '+tier,0,-31,79,31,19,claimed?'#886E58':'#00847B');
     if(!claimed)hit(slot,()=>{if(apply(()=>rules.claimDiscovery(state,item))){sound.play('check');draw();showBook();}});
    }
   });
  }
  function clockText(i:Item){const sec=Math.max(0,Math.ceil(((i.until??0)-Date.now())/1000));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
  function refillDialog(slot:number){
   const n=dialog('refill','工具加速',400);txt(n,'立即补满产量？',0,49,420,65,32);
   image(n,'Cost','merge/peanut',-26,-25,46);txt(n,String(rules.REFILL_PRICE),23,-25,70,52,28);
   button(n,'Cancel','稍后',-117,-121,180,close,true);button(n,'ConfirmRefill','加速',117,-121,180,()=>{
    if(apply(()=>rules.refill(state,slot,Date.now()))){close();draw();sound.play('unlock');ui.notify('工具已就绪');}
   });
  }
  let toolInfo:Label|null=null;
  function drawInfo(){
   toolInfo=null;
   const available=(['bread','berry','oven','basket'] as const).reduce((n,k)=>n+state.discovered[k],0)-(state.claims?.length??0);
   book.getComponentInChildren(Label)!.string=available?'图鉴 · 可领取':'料理图鉴';
   clear(details);
   const c=state.cells[selected];
   if(!c){txt(details,'选中棋子查看详情',0,0,540,90,27);return;}
   if(c.unlock>state.level){image(details,'Lock','merge/crate',-249,0,86);txt(details,'料理 Lv.'+c.unlock+' 开放这片区域',30,0,448,90,26);return;}
   const i=c.item;if(!i){txt(details,'空格 · 可以放入食材',0,0,500,70,23);return;}
   artItem(details,i,-260,0,90);
   txt(details,title(i)+'  Lv.'+i.tier,-38,24,340,44,27).isBold=true;
   const left=rules.remaining(i,Date.now());
   toolInfo=txt(details,c.ice?'拖入相同种类、同等级棋子解冻':tool(i)?(left?'双击生产　'+left+'/'+rules.capacity(i):'冷却　'+clockText(i)):'拖到同级棋子上合成',-38,-22,350,45,20);
   if(tool(i)&&!c.ice&&!left){button(details,'Refill','加速',232,0,112,()=>refillDialog(selected));return;}
   button(details,'OpenDetail','详情',232,0,112,()=>showDetail(i));
  }
  hit(info,()=>{const c=state.cells[selected];if(!modal&&c?.item&&c.unlock<=state.level)showDetail(c.item);});
  function drawOrders(){
   clear(ordersRoot);
   const l=panel(ordersRoot,'CookingLevel',-228,412,192,125,'ui/shared/header');
   txt(l,'料理 Lv.'+state.level,0,18,190,46,25).isBold=true;
   txt(l,state.done.length+' / '+rules.orders(state.level).length,0,-26,160,38,22);
   if(state.task){
    const t=state.task,card=panel(ordersRoot,'NeighborRequest',-228,341,192,73);
    txt(card,neighbors[neighbor(t.day)].name+'的委托',0,17,169,28,19).isBold=true;
    artItem(card,t.item,-51,-13,35);image(card,'Pay','merge/peanut',-2,-13,27);
    txt(card,'+'+t.pay,29,-13,48,27,18);
    if(rules.taskSlot(state)>=0)image(card,'Ready','select/check',67,-12,28);
    hit(card,()=>{if(modal||!apply(()=>rules.giveTask(state)))return;draw();sound.play('order_done');ui.notify('已交付邻居委托');});
   }
   rules.activeOrders(state).forEach((index,j)=>{
    const x=-24+j*205,o=rules.orders(state.level)[index],ok=rules.ready(state,index);
    image(ordersRoot,'Guest-'+j,(index+state.level)%2===0?'merge/bear':'merge/rabbit',x,467,148,137);
    const card=panel(ordersRoot,'Order-'+index,x,354,194,104);
    o.needs.forEach((i,k)=>artItem(card,i,(k-(o.needs.length-1)/2)*Math.min(48,148/o.needs.length),18,Math.min(48,148/o.needs.length)));
    image(card,'Pay','merge/peanut',-22,-28,29);txt(card,String(o.pay),12,-28,63,32,23);
    if(ok)image(card,'Ready','select/check',72,-24,38);
    hit(card,()=>{if(modal)return;if(!ok){ui.notify('收齐订单中的食物即可交付');return;}
     const prev=state;if(!apply(()=>rules.deliver(state,index)))return;
     draw();for(const [k,c] of prev.cells.entries())if(c.item&&!state.cells[k].item)fly(path(c.item),xy(k),new Vec3(x,354),55);
     for(let t=0;t<3;t++)fly('merge/peanut',new Vec3(x,335),money.position.clone(),32,.24+t*.06);
     sound.play('order_done');if(state.pending)tween(page).delay(.7).call(pendingPopup).start();
    });
   });
  }
  function drawBoard(){
   clear(board);
   state.cells.forEach((c,i)=>{
    const q=xy(i),locked=c.unlock>state.level;
    const n=uiNode(board,'Cell-'+i,q.x,q.y,pitch,pitch);
    image(n,'Tile',i%2?'merge/tile-a':'merge/tile-b',0,0,91,91);
    if(locked){image(n,'Crate','merge/crate',0,9,53);txt(n,'Lv.'+c.unlock,0,-25,70,24,18,'#69482F').isBold=true;}
    else{if(c.item)artItem(n,c.item,0,0,73);if(c.ice)image(n,'Ice','merge/frame',0,0,90);}
    if(i===selected){const ring=uiNode(n,'Selection',0,0,pitch,pitch).addComponent(Graphics);ring.lineWidth=4;ring.strokeColor=new Color(219,135,45);ring.roundRect(-42,-42,84,84,11);ring.stroke();}
   });
  }
  function draw(){hud();drawOrders();drawBoard();drawInfo();}
  const input=uiNode(page,'BoardInput',0,-79.5,637,728);
  const local=(e:EventTouch)=>{const p=e.getUILocation();return page.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x,p.y));};
  function indexAt(p:Vec3){const x=Math.round(p.x/pitch)+3,y=Math.round((239-p.y)/pitch);return x>=0&&x<7&&y>=0&&y<8?y*7+x:-1;}
  function cancel(){if(ghost){ghost.destroy();ghost=null;}finger=null;origin=-1;}
  input.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{if(modal||state.pending||finger!==null)return;start=local(e);origin=indexAt(start);finger=e.getID();});
  input.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>{if(e.getID()!==finger||origin<0)return;
   const p=local(e),c=state.cells[origin];if(!c.item||c.ice||c.unlock>state.level)return;
   if(!ghost&&Vec3.distance(p,start)>10)ghost=artItem(fx,c.item,p.x,p.y,81,'HeldItem');
   ghost?.setPosition(p);
  });
  input.on(Node.EventType.TOUCH_CANCEL,cancel);
  input.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{
   if(e.getID()!==finger)return;const p=local(e),from=origin,to=indexAt(p),drag=Vec3.distance(p,start)>12;cancel();
   if(from<0||to<0)return;
   if(drag){
    lastTap=-1;if(from===to)return;const before=state,c=before.cells[to];
    if(!apply(()=>rules.move(state,from,to)))return;
    selected=to;draw();const result=state.cells[to].item;
    bounce(board.children[to]);sound.play(c.ice?'unlock':'pickup2');
    if(c.ice){const at=xy(to);for(const side of [-1,1]){const shard=image(fx,'Melt','merge/frame',at.x,at.y,78);tween(shard).to(.24,{position:new Vec3(at.x+side*29,at.y+21),angle:side*12,scale:new Vec3(.57,.57,1)}).call(()=>shard.destroy()).start();const a=shard.addComponent(UIOpacity);tween(a).to(.24,{opacity:0}).start();}ui.notify('冰封格已解锁');}
    if(result&&tool(result)&&before.cells[from].item&&c.item&&same(before.cells[from].item,c.item)&&result.tier>c.item.tier)showTool(result);
    return;
   }
   selected=to;const c=state.cells[to],now=Date.now();
   if(lastTap===to&&now-lastTime<=400&&c.item&&tool(c.item)){
    lastTap=-1;if(!c.ice&&rules.remaining(c.item,now)===0){refillDialog(to);return;}const old=state;if(!apply(()=>rules.produce(state,to,now,Math.random(),chapter(readHomeTime().day).weather.includes('雨'))))return;
    draw();const placed=state.cells.findIndex((a,i)=>a.item&&!old.cells[i].item);if(placed>=0){fly(path(state.cells[placed].item!),xy(to),xy(placed),56);bounce(board.children[placed]);}
    sound.play('bubble');
   }else{lastTap=to;lastTime=now;drawBoard();drawInfo();sound.play('click');}
  });
  function close(){if(modal){modal.removeFromParent();modal.destroy();modal=null;}lastTap=-1;}
  function dialog(id:string,heading:string,h:number){
   close();const popup=rewardSheet(page,'Popup-'+id,heading,h,frames.get('round-hud/sheet')!,frames.get('ui/shared/header')!);
   modal=popup.overlay;return popup.sheet;
  }
  function showDetail(i:Item){
   const n=dialog('detail',title(i)+' · Lv.'+i.tier,620);
   hit(image(n,'Close','round-hud/close',250,266,55),close);
   txt(n,'系列图鉴',0,181,330,40,25);
   const levels=rules.maxTier(i.kind);
   for(let t=1;t<=levels;t++){const x=(t-(levels+1)/2)*92;
    if(t<=state.discovered[i.kind])artItem(n,{...i,tier:t},x,111,70);else txt(n,'？',x,111,73,73,32);
    txt(n,'Lv.'+t,x,60,80,30,19);
   }
   txt(n,'可产出',-170,-4,153,40,24).isBold=true;txt(n,'生产工具',144,-4,160,40,24).isBold=true;
   if(tool(i))for(let t=1;t<=Math.min(2,i.tier);t++)artItem(n,output(i,t),-165+(t-1)*59,-71,55);
   else txt(n,'暂无',-166,-68,140,45,23);
   if(!tool(i)){const t=source(i);artItem(n,t,142,-65,61);txt(n,'高级成品由同级合成',137,-128,240,38,19);}
   else txt(n,'暂无',144,-68,140,45,23);
   const slot=selected;const cell=state.cells[slot];
   const preparing=cell&&!cell.ice&&!tool(i)&&i.tier===2&&state.week&&state.week.choices.length>=4&&state.week.choices.length<7;
   if(preparing)button(n,'PackSupper','为开业留一份',129,-222,233,()=>{if(apply(()=>rules.packSupper(state,slot))){close();draw();showReceived(page,[{name:i.kind==='bread'?'开业面团':'开业莓片',amount:1,icon:frames.get(path(i))!}],frames.get('round-hud/sheet')!,frames.get('ui/shared/header')!,frames.get('round-hud/primary')!);}});
   if(cell&&!cell.ice&&!tool(i))button(n,'Sell','出售 · '+2**(i.tier-1)+' 花生',preparing?-128:0,-222,235,()=>{if(apply(()=>rules.sell(state,slot))){close();sound.play('check');draw();}},true);
  }
  function showTool(i:Item){
   const n=dialog('tool','新工具',570);artItem(n,i,0,91,150);txt(n,title(i)+' · Lv.'+i.tier,0,-9,430,56,32).isBold=true;
   txt(n,'可产出',0,-66,330,42,23);for(let t=1;t<=Math.min(i.tier,2);t++)artItem(n,output(i,t),(t-(Math.min(i.tier,2)+1)/2)*84,-125,64);
   sound.play('unlock');txt(n,'点击屏幕继续',0,-215,320,50,23);
   hit(uiNode(modal!,'ModalContinue',0,0,720,1280),close);
  }
  function pendingPopup(){
   if(state.pending==='reward'){
    const n=dialog('reward','等级升级奖励',490),r=rules.reward(state.level);
    image(n,'RewardPeanut','merge/peanut',0,61,90);txt(n,'料理 Lv.'+state.level+' 订单已完成',0,-10,480,50,28).isBold=true;
    txt(n,'花生 +'+r.peanuts+'     生产体力 +'+r.energy,0,-75,500,48,25);
    button(n,'ModalContinue','领取奖励',0,-165,250,()=>{if(apply(()=>rules.claim(state))){sound.play('win');draw();pendingPopup();}});
   }else if(state.pending==='level'){
    const n=dialog('level','新的料理等级',475);image(n,'Chef','round-hud/joy',0,59,142);
    txt(n,'料理 Lv.'+state.level,0,-35,435,61,35).isBold=true;
    const opened=state.cells.filter(c=>c.unlock===state.level).length;
    txt(n,rules.orders(state.level).length+' 份新订单'+(opened?'  ·  开放 '+opened+' 个格子':''),0,-94,525,44,23);
    button(n,'ModalContinue','开始接单',0,-155,238,()=>{if(apply(()=>rules.acknowledge(state))){close();sound.play('start');draw();}});
   }
  }
  sys.localStorage.setItem(saveKey,JSON.stringify(state));draw();if(state.pending)pendingPopup();
  let lastSecond=Date.now();
  const timer=setInterval(()=>{if(dead)return;const empty=state.energy===0;const next=rules.regen(state,Date.now());if(next!==state&&!apply(()=>next))return;const now=Date.now();if((empty&&state.energy>0)||state.cells.some(c=>c.item?.until&&c.item.until>lastSecond&&c.item.until<=now)){drawBoard();drawInfo();}else if(toolInfo&&(state.cells[selected]?.item?.until??0)>now)toolInfo.string='冷却　'+clockText(state.cells[selected].item!);lastSecond=now;hud();},1000);
  return {node:page,dispose:()=>{dead=true;clearInterval(timer);cancel();sound.dispose();}};
 });
}
