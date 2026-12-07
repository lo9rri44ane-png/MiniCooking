import {rewardSheet,showReceived} from '../kitchen/RewardSheet';
import {cast,weatherForDay} from '../kitchen/FirstWeek';
import {placeLesson} from '../kitchen/LifeGuide';
import type {Lesson} from '../kitchen/LifeGuideRules';
import {Label,Color,EventTouch,game,Game,Graphics,Node,resources,Sprite,SpriteFrame,sys,Tween,tween,UIOpacity,UITransform,Vec3} from 'cc';
import {UIService,uiNode} from '../../framework/cocos/UIService';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {coverScreen,touchLocal} from '../../framework/cocos/ScreenBackdrop';
import {artwork,hit,plate} from '../kitchen/LevelSelection';
import {label,root} from '../kitchen/KitchenUI';
import {KitchenSound} from '../kitchen/KitchenSound';
import {readHomeTime} from '../kitchen/HomeClock';
import * as rules from './MergeRules';
import type {BoardStep,Cell,Item,OrderId,State} from './MergeRules';

import {peanutWallet,mergeSaveKey as saveKey} from './PeanutWallet';
import {neighbor,neighbors,readSocial,socialKey} from '../kitchen/HomeSocialRules';
const pitch=91;
const food={
 bread:['小面团','发酵面团','奶油吐司','夹心面包','野餐面包篮'],
 berry:['草莓','草莓切片','草莓果泥','草莓果酱','果酱礼篮'],
 rice:['一勺蒸米','青菜饭团','竹叶饭包','双层餐盒','长桌蒸席']
};
const tool=(i:Item)=>rules.isTool(i.kind);
const output=(i:Item,tier=1):Item=>({kind:rules.outputKind(i.kind),tier});
const path=(i:Item)=>'merge/'+i.kind+(i.kind==='oven'||i.kind==='basket'?'':i.tier);
const title=(i:Item)=>i.kind==='oven'?'家用烤箱':i.kind==='basket'?'采果篮':i.kind==='steamer'?'竹蒸笼':food[i.kind][i.tier-1];
const xy=(i:number)=>new Vec3((i%7-3)*pitch,239-Math.floor(i/7)*pitch,0);
const same=(a:Item|null,b:Item)=>a?.kind===b.kind&&a.tier===b.tier;
export const mergeFrames=['home/social/energy','round-hud/sheet','round-hud/primary','round-hud/secondary','round-hud/close','select/select-back','select/check','ui/shared/header','merge/rabbit','merge/bear','round-hud/joy',
 ...['worktop','guide','order-slip','frame','crate','tile-a','tile-b','oven','basket','peanut','steamer1','steamer2','lunch-parcel'].map(k=>'merge/'+k),
 ...cast.map((_,i)=>'home/social/item-'+(7+i)),...Object.entries(food).flatMap(([k,f])=>f.map((_,i)=>'merge/'+k+(i+1)))];

export function registerMerge(ui:UIService){
 ui.register('merge-play',async()=>{
  const frames=new Map(await Promise.all(mergeFrames.map(async k=>{
   const resource='art/latest/'+k+'/spriteFrame';
   const f=resources.get(resource,SpriteFrame)??await new Promise<SpriteFrame>((yes,no)=>resources.load(resource,SpriteFrame,(e,v)=>e?no(e):yes(v)));
   return [k,f] as const;
  })));
  let stored=sys.localStorage.getItem(saveKey);
  let state=rules.parse(stored,Date.now());
  const social=readSocial(sys.localStorage.getItem(socialKey));
  const offers=social.offers??(social.offerDay?[social.offerDay]:[]);
  function checkTask(s:State){
   const day=offers.find(d=>!(s.givenTasks??[s.lastTaskDay]).includes(d));
   return day?rules.offerTask(s,day,neighbor(day)==='rabbit'?'berry':'bread'):s;
  }
  state=checkTask(state);
  const page=root('MergePage'),sound=new KitchenSound();
  const image=(parent:Node,id:string,key:string,x:number,y:number,w:number,h=w)=>artwork(parent,id,frames.get(key)!,x,y,w,h);
  coverScreen(image(page,'BakeryWorktop','merge/worktop',0,0,720,1280));
  const panel=(parent:Node,id:string,x:number,y:number,w:number,h:number,skin='round-hud/sheet')=>plate(parent,id,frames.get(skin)!,x,y,w,h);
  const txt=(p:Node,v:string,x:number,y:number,w:number,h:number,size:number,color='#62452F')=>label(p,v,x,y,w,h,size,color);
  function button(p:Node,id:string,value:string,x:number,y:number,run:()=>void,kind:'primary'|'secondary'|'compact'='primary'){
   return illustratedButton(p,id,value,x,y,kind,run);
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
  const clock=panel(page,'Calendar',-244,580,200,66,'ui/shared/header'),energy=panel(page,'Energy',-66,580,138,66,'ui/shared/header');
  const {node:money,amount:moneyText}=peanutWallet(page,frames.get('ui/shared/header')!,frames.get('merge/peanut')!,88,580);
  const timeText=txt(clock,'',0,0,190,53,22),energyText=txt(energy,'',18,0,83,52,22);

  image(energy,'EnergyIcon','home/social/energy',-40,0,40);
  illustratedNav(page,'MergeBack','家园',267,580,()=>void ui.go('home'));
  const ordersRoot=uiNode(page,'Orders',0,0,720,1280);
  panel(page,'BoardBacking',0,-79.5,665,754);
  const board=uiNode(page,'MergeBoard',0,0,680,800);
  const tiles=state.cells.map((_,i)=>{
   const p=xy(i),n=uiNode(board,'Cell-'+i,p.x,p.y,pitch,pitch);
   image(n,'Tile',i%2?'merge/tile-a':'merge/tile-b',0,0,pitch);
   return {node:n,cell:null as Cell|null,locked:false,charged:false};
  });
  const marks=uiNode(page,'BoardHints',0,0,680,800);
  const info=image(page,'Info','merge/guide',0,-547,674,150),details=uiNode(info,'InfoContent',0,0,660,140);
  const fx=uiNode(page,'Effects',0,0,720,1280);
  let selected=-1,lastTap=-1,lastTime=0,modal:Node|null=null,dead=false;
  let focus:OrderId|undefined,step:BoardStep|null=null;
  let finger:number|null=null,start=new Vec3(),origin=-1,ghost:Node|null=null;
  function hud(){
   const t=readHomeTime();timeText.string='第'+t.day+'天  '+t.time;energyText.string=String(state.energy);moneyText.string=String(state.peanuts);
  }
  function apply(act:()=>State){
   try{
    const latest=sys.localStorage.getItem(saveKey);
    if(latest!==stored){
     state=checkTask(rules.parse(latest,Date.now()));stored=latest;
     close();selected=-1;focus=undefined;draw();pendingPopup();
     ui.notify('料理台进度已更新，请再操作一次');return false;
    }
    const next=checkTask(act()),raw=JSON.stringify(next);
    sys.localStorage.setItem(saveKey,raw);state=next;stored=raw;return true;
   }
   catch(e){ui.notify(e instanceof Error?e.message:String(e));return false;}
  }
  function bounce(n:Node){Tween.stopAllByTarget(n);n.setScale(.87,.87,1);tween(n).to(.12,{scale:new Vec3(1.05,1.05,1)}).to(.09,{scale:Vec3.ONE}).start();}
  function fly(key:string,a:Vec3,b:Vec3,w:number,delay=0){
   const n=image(fx,'Fly',key,a.x,a.y,w);
   tween(n).delay(delay).to(.31,{position:b,scale:new Vec3(.72,.72,1)},{easing:'sineInOut'}).call(()=>n.destroy()).start();
  }
  function teach(id:Lesson,next:()=>void){
   placeLesson(page,id,frames.get('round-hud/sheet')!,()=>{
    stored=sys.localStorage.getItem(saveKey);state=checkTask(rules.parse(stored,Date.now()));next();
   });
  }
  const book=button(info,'DiscoveryBook','料理图鉴',235,0,()=>teach('discovery',showBook),'compact');
  function showBook(){
   if(state.pending)return;
   const n=dialog('discovery','料理图鉴',820);
   hit(image(n,'Close','round-hud/close',247,356,53),close);
   rules.kinds.forEach((kind,row)=>{
    const y=249-row*101;
    txt(n,({oven:'烤箱',bread:'烘焙',basket:'采果篮',berry:'草莓',steamer:'蒸笼',rice:'蒸饭'})[kind],-213,y,103,63,22);
    for(let tier=1;tier<=rules.maxTier(kind);tier++){
     const item={kind,tier},slot=image(n,'Entry-'+kind+tier,'merge/tile-a',-120+(tier-1)*89,y,85);
     if(tier>state.discovered[kind]){txt(slot,'？',0,0,68,60,26);continue;}
     artItem(slot,item,0,11,51);
     const claimed=state.claims?.includes(kind+'-'+tier);
     if(claimed)txt(slot,'已领取',0,-24,79,27,17,'#886E58');
     else{
      image(slot,'Pay','merge/peanut',-18,-24,22);txt(slot,'+'+tier,12,-24,41,27,19,'#326743');
      hit(slot,()=>{if(apply(()=>rules.claimDiscovery(state,item))){sound.play('check');draw();showBook();ui.notify(title(item)+'发现奖励，花生 +'+tier);}});
     }
    }
   });
  }
  function clockText(until:number){const sec=Math.max(0,Math.ceil((until-Date.now())/1000));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
  function raining(){return weatherForDay(readHomeTime().day).includes('雨');}
  function customer(id:OrderId){
   if(id==='lunch')return state.steam?.order?cast[state.steam.order.guest][0]:'街坊';
   if(id==='neighbor')return neighbors[neighbor(state.task!.day)].name;
   return (id+state.level)%2===0?'小熊':'小兔';
  }
  function orderNeeds(id:OrderId){return id==='lunch'?rules.lunchNeeds(state.steam?.order):id==='neighbor'?[state.task!.item]:rules.orders(state)[id].needs;}
  function describe(s:BoardStep){
   switch(s.action){
    case 'lunchNote':return '饭团做好了，点「街坊饭单」接单';
    case 'merge':{
     const item=state.cells[s.from].item!;
     return state.cells[s.to].ice?'把'+title(item)+'拖到冰封的同款上':'把两份'+title(item)+'拖在一起';
    }
    case 'produce':{const i=state.cells[s.slot].item!;return '双击'+title(i)+'，产出'+title(output(i));}
    case 'deliver':return s.order==='lunch'?'食材齐了，点「街坊饭单」包装':'食材齐了，点'+customer(s.order)+'单上的「交付」';
    case 'rest':return title(state.cells[s.slot].item!)+'还需 '+clockText(state.cells[s.slot].item!.until!)+'，也可用花生加速';
    case 'energy':return clockText(state.energyAt+rules.ENERGY_INTERVAL)+' 后恢复 1 点体力，可先合成';
    case 'sell':return '点亮起的食物，在「详情」出售可腾出一格';
   }
  }
  function guideItem(s:BoardStep){
   if(s.action==='lunchNote')return {kind:'rice' as const,tier:2};
   if(s.action==='energy')return null;
   if(s.action==='deliver')return orderNeeds(s.order)[0];
   return state.cells[s.action==='merge'?s.from:s.slot].item;
  }
  function supperKey(i:Item){
   const w=state.week;
   if(i.kind==='rice'&&i.tier===3&&w&&w.choices.length>=5&&w.choices.length<7&&!w.stock)return '开业干粮';
   if((i.kind!=='bread'&&i.kind!=='berry')||i.tier!==2||!w||w.choices.length<4||w.choices.length>=7)return null;
   return i.kind==='bread'?'开业面团':'开业莓片';
  }
  function refillDialog(slot:number){
   const n=dialog('refill','工具加速',400);txt(n,'立即补满产量？',0,49,420,65,32);
   image(n,'Cost','merge/peanut',-26,-25,46);txt(n,String(rules.REFILL_PRICE),23,-25,70,52,28);
   button(n,'Cancel','稍后',-120,-121,close,'secondary');button(n,'ConfirmRefill','加速',120,-121,()=>{
    if(apply(()=>rules.refill(state,slot,Date.now()))){close();draw();sound.play('unlock');ui.notify('工具已就绪');}
   });
  }
  let toolInfo:Label|null=null;
  function drawInfo(){
   toolInfo=null;
   const available=rules.kinds.reduce((n,k)=>n+state.discovered[k],0)-(state.claims?.length??0);
   book.getComponentInChildren(Label)!.string=available?'图鉴领奖':'料理图鉴';
   book.active=state.done.length>0||state.level>1||!!state.claims?.length;
   clear(details);
   const c=state.cells[selected];
   const hasItem=c?.unlock<=state.level&&!!c.item;
   book.setPosition(235,hasItem?-31:0);
   const heading=(value:string)=>txt(details,value,-40,22,370,44,26).isBold=true;
   const copy=(value:string)=>txt(details,value,-40,-20,377,55,22);
   if(c?.unlock>state.level){
    image(details,'Lock','merge/crate',-263,0,80);heading('料理 Lv.'+c.unlock+' 开放');
    copy('完成整批订单并领取升级奖励');return;
   }
   if(!hasItem){
    const suggested=step&&guideItem(step);
    if(suggested)artItem(details,suggested,-263,0,76);
    else image(details,'GuideIcon','home/social/energy',-263,0,52);
    const needed=focus===undefined?null:orderNeeds(focus).map(title).join('、');
    heading(needed??(state.level===1?'第一批客人':'今日料理台'));
    toolInfo=copy(step?describe(step):'完成本批订单，领取升级奖励');return;
   }
   const i=c.item!,left=rules.remaining(i,Date.now());
   artItem(details,i,-263,0,82);heading(title(i)+'  Lv.'+i.tier);
   let detail:string;
   if(c.ice)detail='拖入同种同级的棋子解冻';
   else if(tool(i))detail=left?'双击生产　余 '+left+'/'+rules.capacity(i):'冷却　'+clockText(i.until!);
   else if(supperKey(i)&&!state.week!.bag[supperKey(i)!])detail='可在详情里为开业留一份';
   else detail=i.tier===rules.maxTier(i.kind)?'已达最高阶，可交付或出售':'拖到同级棋子上合成';
   if(step&&(focus!==undefined||state.level===1)&&!c.ice&&!(tool(i)&&left===0))detail=describe(step);
   toolInfo=copy(detail);
   if(tool(i)&&!c.ice&&!left){button(details,'Refill','加速',235,31,()=>refillDialog(selected),'compact');return;}
   button(details,'OpenDetail','详情',235,31,()=>showDetail(i),'compact');
  }
  hit(info,()=>{const c=state.cells[selected];if(!modal&&c?.item&&c.unlock<=state.level)showDetail(c.item);});
  function focusOrder(id:OrderId){
   if(modal||state.pending)return;
   focus=id;selected=-1;lastTap=-1;draw();
  }
  function submit(id:number|'neighbor',x:number,y:number){
   if(modal)return;
   const previous=state,who=customer(id);
   if(!apply(()=>id==='neighbor'?rules.giveTask(state):rules.deliver(state,id)))return;
   focus=undefined;selected=-1;lastTap=-1;draw();
   for(const [k,c] of previous.cells.entries())if(c.item&&!state.cells[k].item)fly(path(c.item),xy(k),new Vec3(x,y),55);
   for(let t=0;t<3;t++)fly('merge/peanut',new Vec3(x,y-15),money.position.clone(),32,.22+t*.07);
   sound.play('order_done');
   ui.notify(who+'收下了食材，花生 +'+(state.peanuts-previous.peanuts));
   const lastOfBatch=state.pending==='reward';
   tween(page).delay(.67).call(()=>{if(!dead)bounce(money);}).start();
   if(lastOfBatch)tween(page).delay(1.4).call(()=>{if(!dead&&state.pending==='reward')pendingPopup();}).start();
  }
  function drawCard(id:number|'neighbor',x:number,y:number){
   const neighborCard=id==='neighbor',name=neighborCard?'NeighborCard':'OrderCard-'+id;
   const needs=orderNeeds(id),pay=neighborCard?state.task!.pay:rules.orders(state)[id].pay;
   const stock=rules.orderStock(state,needs),ready=stock.every(row=>row.slots.length>=row.required);
   const card=image(ordersRoot,name,'merge/order-slip',x,y,196,neighborCard?107:112);
   hit(card,()=>focusOrder(id));
   if(neighborCard)txt(card,customer(id)+'的委托',0,34,172,29,19).isBold=true;
   const lineY=neighborCard?8:22;
   stock.forEach((row,k)=>{
    const cx=(k-(stock.length-1)/2)*83;
    artItem(card,row.item,cx-19,lineY,neighborCard?35:45);
    txt(card,row.slots.length+'/'+row.required,cx+21,lineY,48,35,20,row.slots.length>=row.required?'#16745E':'#70482B');
   });
   image(card,'Pay','merge/peanut',-62,-26,29);txt(card,'+'+pay,-27,-26,51,32,22);
   const idText=neighborCard?'NeighborRequest':'Order-'+id;
   const action=uiNode(card,idText,43,-25,92,44);
   txt(action,ready?'交付':'查看 ›',ready?12:0,0,76,35,22,ready?'#326743':'#795231').isBold=true;
   hit(action,()=>ready?submit(id,x,y):focusOrder(id));
   if(ready){
    image(action,'Ready','select/check',-23,0,25);
   }
  }
  function drawOrders(){
   clear(ordersRoot);
   const l=image(ordersRoot,'CookingLevel','merge/order-slip',-228,state.task?464:412,192,state.task?97:112);
   const lunches=state.level>=2&&!!state.week?.choices.length;
   txt(l,'料理 Lv.'+state.level,0,lunches?21:13,176,34,25).isBold=true;
   txt(l,state.done.length+' / '+rules.orders(state).length,lunches?-52:0,-18,lunches?66:160,32,lunches?18:22);
   if(lunches){
    const text=rules.steamerGift(state)?(state.steam?'领回礼':'领蒸笼'):'街坊饭单';
    const tab=uiNode(l,'SteamNote',25,-17,107,40);
    txt(tab,text+' ›',0,0,107,35,20,'#23644A').isBold=true;
    const visit=()=>teach('steamer',showSteam);hit(l,visit);hit(tab,visit);
   }
   if(state.task)drawCard('neighbor',-228,354);
   rules.activeOrders(state).forEach((index,j)=>{
    const x=-24+j*205;
    image(ordersRoot,'Guest-'+j,(index+state.level)%2===0?'merge/bear':'merge/rabbit',x,467,148,137);
    drawCard(index,x,354);
   });
  }
  function outline(slot:number,id:string,color:Color,width:number){
   const p=xy(slot),n=uiNode(marks,id,p.x,p.y,pitch,pitch),g=n.addComponent(Graphics);
   g.lineWidth=width;g.strokeColor=color;g.roundRect(-42,-42,84,84,11);g.stroke();return n;
  }
  function drawBoard(){
   state.cells.forEach((c,i)=>{
    const t=tiles[i],n=t.node,locked=c.unlock>state.level;
    const charged=!!(c.item&&tool(c.item)&&!c.ice&&state.energy>0&&rules.remaining(c.item,Date.now())>0);
    if(t.cell===c&&t.locked===locked&&t.charged===charged)return;
    for(const content of n.children.slice(1)){content.removeFromParent();content.destroy();}
    t.cell=c;t.locked=locked;t.charged=charged;
    n.getChildByName('Tile')!.getComponent(Sprite)!.color=locked?new Color(222,216,199):Color.WHITE;
    if(locked){image(n,'Crate','merge/crate',0,8,50);txt(n,'Lv.'+c.unlock,0,-25,70,24,18,'#69482F').isBold=true;}
    else{if(c.item)artItem(n,c.item,0,0,73);if(c.ice)image(n,'Ice','merge/frame',0,0,90);}
   });
   clear(marks);
   const guiding=step&&(selected<0||focus!==undefined||state.level===1);
   if(focus!==undefined){
    for(const row of rules.orderStock(state,orderNeeds(focus)))for(const slot of row.slots)outline(slot,'OrderIngredient',new Color(26,143,109),4);
   }
   if(guiding&&step){
    const teal=new Color(13,136,107),amber=new Color(220,133,36);
    if(step.action==='merge'){
     outline(step.from,'HintSource',amber,5);outline(step.to,'HintTarget',teal,5);
     const a=xy(step.from),b=xy(step.to),direction=b.clone().subtract(a).normalize();
     const arrow=txt(marks,'➜',a.x+direction.x*46,a.y+direction.y*46,53,44,36,'#006C60');arrow.isBold=true;
     arrow.node.name='HintArrow';arrow.enableOutline=true;arrow.outlineColor=new Color(255,248,215);arrow.outlineWidth=3;
     arrow.node.angle=Math.atan2(direction.y,direction.x)*180/Math.PI;
     const at=arrow.node.position.clone(),ahead=at.clone().add(direction.multiplyScalar(8));
     tween(arrow.node).repeatForever(tween().to(.5,{position:ahead}).to(.5,{position:at})).start();
    }else if('slot' in step)outline(step.slot,'HintSource',teal,5);
   }
   if(selected>=0)outline(selected,'Selection',new Color(219,135,45),4);
  }
  function viewBoard(){step=rules.nextStep(state,Date.now(),focus);drawBoard();drawInfo();}
  function draw(){hud();drawOrders();viewBoard();}
  const input=uiNode(page,'BoardInput',0,-79.5,637,728);
  const local=(e:EventTouch)=>touchLocal(page,e);
  function indexAt(p:Vec3){const x=Math.round(p.x/pitch)+3,y=Math.round((239-p.y)/pitch);return x>=0&&x<7&&y>=0&&y<8?y*7+x:-1;}
  function cancel(){
   if(ghost){
    ghost.removeFromParent();ghost.destroy();ghost=null;
    const piece=tiles[origin]?.node.getChildByName('Piece');if(piece)piece.active=true;
   }
   finger=null;origin=-1;
  }
  const onHide=()=>{cancel();lastTap=-1;};
  game.on(Game.EVENT_HIDE,onHide);
  input.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{if(modal||state.pending||finger!==null)return;start=local(e);origin=indexAt(start);finger=e.getID();});
  input.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>{if(e.getID()!==finger||origin<0)return;
   const p=local(e),c=state.cells[origin];if(!c.item||c.ice||c.unlock>state.level)return;
   if(!ghost&&Vec3.distance(p,start)>10){
    ghost=artItem(fx,c.item,p.x,p.y,81,'HeldItem');
    const piece=tiles[origin].node.getChildByName('Piece');if(piece)piece.active=false;
   }
   ghost?.setPosition(p);
  });
  input.on(Node.EventType.TOUCH_CANCEL,(e:EventTouch)=>{if(e.getID()===finger)onHide();});
  input.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{
   if(e.getID()!==finger)return;const p=local(e),from=origin,to=indexAt(p),drag=Vec3.distance(p,start)>12;cancel();
   if(from<0||to<0)return;
   if(drag){
    lastTap=-1;if(from===to)return;const before=state,c=before.cells[to];
    if(!apply(()=>rules.move(state,from,to)))return;
    selected=to;draw();const result=state.cells[to].item;
    bounce(tiles[to].node);const merged=c.item&&same(before.cells[from].item,c.item)&&result&&result.tier>c.item.tier;
    if(c.ice){
     const at=xy(to);
     for(const side of [-1,1]){const shard=image(fx,'Melt','merge/frame',at.x,at.y,78);tween(shard).to(.24,{position:new Vec3(at.x+side*29,at.y+21),angle:side*12,scale:new Vec3(.57,.57,1)}).call(()=>shard.destroy()).start();const a=shard.addComponent(UIOpacity);tween(a).to(.24,{opacity:0}).start();}
    }
    if(merged&&result){
     if(tool(result))showTool(result,before.discovered[result.kind]);
     else{sound.play(c.ice?'unlock':'pickup3');if(c.ice||before.discovered[result.kind]<result.tier)ui.notify((c.ice?'解冻合成':'新发现')+' · '+title(result)+' Lv.'+result.tier);}
    }else sound.play('pickup1');
    return;
   }
   selected=to;const c=state.cells[to],now=Date.now();
   if(lastTap===to&&now-lastTime<=400&&c.item&&tool(c.item)){
    lastTap=-1;if(!c.ice&&rules.remaining(c.item,now)===0){refillDialog(to);return;}
    const old=state;
    if(!apply(()=>rules.produce(state,to,now,Math.random(),raining()))){selected=-1;viewBoard();return;}
    draw();const placed=state.cells.findIndex((a,i)=>a.item&&!old.cells[i].item);
    if(placed>=0){fly(path(state.cells[placed].item!),xy(to),xy(placed),56);bounce(tiles[placed].node);}
    bounce(energy);
    sound.play('bubble');
   }else{lastTap=to;lastTime=now;if(!c.item)focus=undefined;viewBoard();sound.play('click');}
  });
  function close(){if(modal){modal.removeFromParent();modal.destroy();modal=null;}lastTap=-1;}
  function dialog(id:string,heading:string,h:number){
   close();
   const previousNotice=ui.overlays.getChildByName('FeedbackNotice');
   if(previousNotice){previousNotice.removeFromParent();previousNotice.destroy();}
   const popup=rewardSheet(page,'Popup-'+id,heading,h,frames.get('round-hud/sheet')!,frames.get('ui/shared/header')!);
   modal=popup.overlay;return popup.sheet;
  }
  function showSteam(){
   if(state.pending||!state.week?.choices.length||state.level<2)return;
   const day=readHomeTime().day,book=state.steam,offer=rules.lunchOffer(state,day),gift=rules.steamerGift(state);
   const n=dialog('steam','街坊饭单',656);
   hit(image(n,'Close','round-hud/close',245,273,52),close);
   const story=(s:string,y:number)=>txt(n,s,0,y,475,80,25);
   const caption=(s:string,y:number)=>{const l=txt(n,s,0,y,480,52,30);l.isBold=true;};
   function received(items:{name:string;amount:number;key:string}[]){
    showReceived(page,items.map(v=>({name:v.name,amount:v.amount,icon:frames.get(v.key)!})),
     frames.get('round-hud/sheet')!,frames.get('ui/shared/header')!,frames.get('round-hud/primary')!);
   }
   function takeTool(){
    if(!apply(()=>rules.receiveSteamer(state)))return;
    close();selected=-1;focus=state.discovered.rice<2?'lunch':undefined;draw();sound.play('unlock');
    received([{name:'竹蒸笼',amount:1,key:'merge/steamer1'}]);
   }
   const prepare=()=>{close();selected=-1;focus='lunch';draw();};
   if(!book){
    artItem(n,{kind:'steamer',tier:1},0,100,142);
    caption('绵绵送来了竹蒸笼',1);
    story('在料理台蒸两份米，合出青菜饭团，\n就能给街坊准备换班的午饭。',-82);
    button(n,'ReceiveSteamer','收下蒸笼',0,-231,takeTool);return;
   }
   if(state.discovered.rice<2){
    artItem(n,{kind:'rice',tier:1},-93,94,101);artItem(n,{kind:'rice',tier:2},93,94,103);
    txt(n,'→',0,94,54,51,29);caption('先做第一只青菜饭团',-6);
    story('双击竹蒸笼两次，把两份蒸米拖在一起。',-90);
    button(n,'PrepareLunch','去做饭团',0,-231,prepare);return;
   }
   if(!offer){
    image(n,'LunchParcel','merge/lunch-parcel',0,103,132);
    caption('今天的饭包已经送到',1);
    story(gift?'街坊回赠了另一只竹蒸笼。拖到第一只上，可以升级并补满产量。':'明天再来看看下一位邻居的饭单。',-90);
    button(n,gift?'ReceiveSteamer':'SteamDone',gift?'收下回礼':'收好饭单',0,-231,gift?takeTool:close);return;
   }
   const packed=!!state.week.bag[rules.lunchParcel],name=cast[offer.guest][0];
   caption(name+'的换班饭',174);
   const reward=rules.lunchPay(offer);
   if(packed){
    image(n,'LunchParcel','merge/lunch-parcel',0,67,123);
    story('饭包已装进背包。送给'+name+'，可得 '+reward+' 花生，\n亲密度 +1，记当天的帮厨实践。',-79);
   }else{
    const stock=rules.orderStock(state,rules.lunchNeeds(offer));
    stock.forEach((row,i)=>{
     const x=(i-.5)*199;artItem(n,row.item,x,69,99);
     txt(n,title(row.item),x,-2,190,40,24).isBold=true;
     txt(n,'现货 '+row.slots.length+' / 1',x,-48,175,40,22,row.slots.length?'#23644A':'#80532E');
    });
    story('第 '+offer.day+' 天的饭单　·　报酬 '+reward+' 花生',-128);
   }
   const ready=rules.orderStock(state,rules.lunchNeeds(offer)).every(row=>row.slots.length>=row.required);
   const primaryX=gift?122:0;
   if(gift)button(n,'ReceiveSteamer','收下回礼',-122,-231,takeTool,'secondary');
   if(!book.order){button(n,'SignLunch','接下饭单',primaryX,-231,()=>{if(apply(()=>rules.signLunch(state,readHomeTime().day))){draw();showSteam();}});return;}
   if(!packed&&!ready){button(n,'PrepareLunch','照单备料',primaryX,-231,prepare);return;}
   if(!packed){button(n,'WrapLunch','装进背包',primaryX,-231,()=>{
    if(!apply(()=>rules.wrapLunch(state)))return;
    close();selected=-1;focus=undefined;draw();sound.play('check');
    received([{name:rules.lunchParcel,amount:1,key:'merge/lunch-parcel'}]);
   });return;}
   button(n,'HandLunch','送给'+name,primaryX,-231,()=>{
    const previous=state.week!;
    if(!apply(()=>rules.handLunch(state,readHomeTime().day)))return;
    close();selected=-1;focus=undefined;draw();sound.play('order_done');
    const keepsake=cast[offer.guest][3],items=[{name:'花生',amount:reward,key:'merge/peanut'}];
    if((state.week!.bag[keepsake]??0)>(previous.bag[keepsake]??0))items.push({name:keepsake,amount:1,key:'home/social/item-'+(7+offer.guest)});
    const practiced=(state.week!.life?.practice.cook?.count??0)>(previous.life?.practice.cook?.count??0);
    received(items);ui.notify(name+'亲密度 +1'+(practiced?'，帮厨实践 +1 天':''));
   });
  }
  function showDetail(i:Item,back?:()=>void){
   const n=dialog('detail',title(i)+' · Lv.'+i.tier,620);
   if(back)hit(image(n,'DetailsBack','select/select-back',-250,266,52),back);
   hit(image(n,'Close','round-hud/close',250,266,55),close);
   txt(n,'系列图鉴',0,181,330,40,25);
   const levels=rules.maxTier(i.kind);
   for(let t=1;t<=levels;t++){const x=(t-(levels+1)/2)*92;
    const entry=artItem(n,{...i,tier:t},x,111,70);
    if(t>state.discovered[i.kind]){const sprite=entry.getComponent(Sprite)!;sprite.grayscale=true;sprite.color=new Color(109,95,79);}
    txt(n,'Lv.'+t,x,60,80,30,19);
   }
   txt(n,'可产出',-170,-4,153,40,24).isBold=true;txt(n,'生产工具',144,-4,160,40,24).isBold=true;
   if(tool(i)){
    const chance=rules.secondTierChance(i,raining());
    artItem(n,output(i),chance?-176:-150,-70,56);
    if(chance)artItem(n,output(i,2),-108,-70,56);
    txt(n,chance?'二阶概率 '+Math.round(chance*100)+'%':'每次产出一份',-148,-129,254,35,20);
    txt(n,'暂无',144,-68,140,45,23);
   }else{
    txt(n,'暂无',-166,-68,140,45,23);
    const kind=rules.sourceKind(i.kind);
    const source=state.cells.filter(c=>!c.ice&&c.unlock<=state.level&&c.item?.kind===kind)
     .map(c=>c.item!).sort((a,b)=>b.tier-a.tier)[0];
    if(source){
     const view=button(n,'ViewProducer',title(source),142,-73,()=>showDetail(source,()=>showDetail(i)),'compact');
     const caption=view.getComponentInChildren(Label)!;caption.node.setPosition(17,0);caption.node.getComponent(UITransform)!.setContentSize(103,44);
     artItem(view,source,-50,0,36);
     const direct=rules.secondTierChance(source,raining())>0?'Lv.1、2':'Lv.1';
     txt(n,'直接产出 '+direct,142,-132,260,36,20);
    }else txt(n,'暂无',144,-68,140,45,23);
   }
   const slot=selected,cell=state.cells[slot],owned=!back&&cell&&!cell.ice&&same(cell.item,i);
   const key=owned?supperKey(i):null,preparing=key&&!state.week!.bag[key];
   if(preparing&&key)button(n,'PackSupper',key==='开业干粮'?'备开业干粮':'为开业留一份',129,-222,()=>{if(apply(()=>key==='开业干粮'?rules.packOpeningRice(state,slot):rules.packSupper(state,slot))){close();draw();showReceived(page,[{name:key,amount:1,icon:frames.get(path(i))!}],frames.get('round-hud/sheet')!,frames.get('ui/shared/header')!,frames.get('round-hud/primary')!);}});
   if(owned&&!tool(i))button(n,'Sell','出售 · '+2**(i.tier-1)+' 花生',preparing?-128:0,-222,()=>{if(apply(()=>rules.sell(state,slot))){close();sound.play('check');draw();}},'secondary');
  }
  function showTool(i:Item,previousTier:number){
   const n=dialog('tool','新工具',570);artItem(n,i,0,91,150);txt(n,title(i)+' · Lv.'+i.tier,0,-9,430,56,32).isBold=true;
   const rain=raining(),count=rules.secondTierChance(i,rain)>0?2:1;
   txt(n,'可产出',0,-66,330,42,23);for(let t=1;t<=count;t++)artItem(n,output(i,t),(t-(count+1)/2)*98,-125,64);
   if(count===2&&previousTier<i.tier&&!rules.secondTierChance({...i,tier:i.tier-1},rain))txt(n,'新',96,-110,43,35,23,'#B75B1D').isBold=true;
   sound.play('unlock');txt(n,'点击屏幕继续',0,-215,320,50,23);
   hit(uiNode(modal!,'ModalContinue',0,0,720,1280),close);
  }
  function pendingPopup(){
   if(state.pending==='reward'){
    const n=dialog('reward','等级升级奖励',490),r=rules.reward(state.level);
    txt(n,'料理 Lv.'+state.level+' 订单已完成',0,95,480,52,28).isBold=true;
    image(n,'RewardPeanut','merge/peanut',-100,7,74);image(n,'RewardEnergy','home/social/energy',100,7,70);
    txt(n,'花生 +'+r.peanuts,-100,-69,174,47,25);txt(n,'生产体力 +'+r.energy,100,-69,191,47,25);
    button(n,'ModalContinue','领取奖励',0,-165,()=>{if(apply(()=>rules.claim(state,Date.now(),raining()))){sound.play('win');draw();pendingPopup();}});
   }else if(state.pending==='level'){
    const n=dialog('level','新的料理等级',475);image(n,'Chef','round-hud/joy',0,59,142);
    txt(n,'料理 Lv.'+state.level,0,-35,435,61,35).isBold=true;
    const opened=state.cells.filter(c=>c.unlock===state.level).length;
    txt(n,rules.orders(state).length+' 份新订单'+(opened?'  ·  开放 '+opened+' 个格子':''),0,-94,525,44,23);
    button(n,'ModalContinue','开始接单',0,-155,()=>{if(apply(()=>rules.acknowledge(state))){close();sound.play('start');draw();}});
   }
  }
  const initialRaw=JSON.stringify(state);
  if(initialRaw!==stored){sys.localStorage.setItem(saveKey,initialRaw);stored=initialRaw;}
  draw();if(state.pending)pendingPopup();else if(state.week?.choices.length)teach('workbench',()=>{});
  let lastSecond=Date.now();
  const timer=setInterval(()=>{
   if(dead)return;
   const empty=state.energy===0,now=Date.now(),next=rules.regen(state,now);
   if(next!==state&&!apply(()=>next))return;
   if((empty&&state.energy>0)||state.cells.some(c=>c.item?.until&&c.item.until>lastSecond&&c.item.until<=now))viewBoard();
   else if(toolInfo&&(state.cells[selected]?.item?.until??0)>now)toolInfo.string='冷却　'+clockText(state.cells[selected].item!.until!);
   else if(toolInfo&&(step?.action==='rest'||step?.action==='energy')&&(selected<0||focus!==undefined||state.level===1))toolInfo.string=describe(step);
   lastSecond=now;hud();
  },1000);
  return {node:page,dispose:()=>{dead=true;clearInterval(timer);game.off(Game.EVENT_HIDE,onHide);cancel();sound.dispose();}};
 });
}
