import {good} from './TownGoods';
import {showReceived} from './RewardSheet';
import {canRest,cast,chapter,weatherForDay,chapters,collections,contactHour,mealToRecall,neighborSupper,newWeek,nightKitchenMemory,storyNeed,weekAction,weekGuide} from './FirstWeek';
import {Animation,instantiate,tween,Vec3,UIOpacity,UITransform,Label,Director,director,Sprite,BlockInputEvents,Color,Graphics,Node,resources,SpriteFrame,sys} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {coverScreen} from '../../framework/cocos/ScreenBackdrop';
import {artwork,hit} from './LevelSelection';
import {homePaper} from './HomePaper';
import {label} from './KitchenUI';
import {KitchenSound} from './KitchenSound';
import {openRiverLife} from './RiverLife';
import {stationMemory,mealCost} from './RiverLifeRules';
import {canInvite,friendMemory,friendship,houseFriends,roomMoment} from './HomeMemories';
import {readHomeTime,restUntilMorning} from './HomeClock';
import {appointment,Letter,neighbor,neighbors,postDay,readSocial,rememberRequest,Social,socialKey,openMailboxSchedule} from './HomeSocialRules';
import {mergeSaveKey,peanutWallet} from '../merge/PeanutWallet';
import {parse} from '../merge/MergeRules';
import {available,homeLessons,lessons,offeredAtHome,type HomeLesson} from './LifeGuideRules';
import {guideRead,rememberGuide} from './LifeGuide';

const faces=['rabbit','bear','otter','fox','magpie'].map(name=>'home/social/'+name);
const inventory=['旧钥匙','旧灯绳','录音封套','值班便签','透镜拓片','轮值底稿','夜厨房门牌','旧种子袋','借书卡','手绘水位尺','搪瓷杯','潮声磁带','当事人回执','听音会节目单','试灯记录','开业干粮'];
type Gift={name:string;amount:number;key:string};

export async function homeSocial(page:Node,art:Map<string,SpriteFrame>,notify:(message:string)=>void,openKitchen:()=>void){
 const frames=new Map<string,SpriteFrame>(),loading=new Map<string,Promise<SpriteFrame>>();
 function load(key:string):Promise<SpriteFrame>{
  const path='art/latest/'+key+'/spriteFrame';
  const ready=frames.get(key)??resources.get(path,SpriteFrame);
  if(ready){frames.set(key,ready);return Promise.resolve(ready);}
  let task=loading.get(key);
  if(!task){
   task=new Promise<SpriteFrame>((resolve,reject)=>resources.load(path,SpriteFrame,(error,frame)=>{
    loading.delete(key);
    if(error)reject(error);else{frames.set(key,frame);resolve(frame);}
   }));
   loading.set(key,task);
  }
  return task;
 }
 function picture(parent:Node,id:string,key:string,x:number,y:number,width:number,height:number){
  const ready=frames.get(key);
  if(ready)return artwork(parent,id,ready,x,y,width,height);
  const node=uiNode(parent,id,x,y,width,height),sprite=node.addComponent(Sprite);
  sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
  void load(key).then(frame=>{
   if(!node.isValid)return;
   const size=frame.originalSize,scale=Math.min(width/size.width,height/size.height);
   sprite.spriteFrame=frame;node.getComponent(UITransform)!.setContentSize(size.width*scale,size.height*scale);
  }).catch(()=>{if(node.isValid&&node.activeInHierarchy)notify('图片加载失败，重新打开可再试');});
  return node;
 }
 // Only the controls in the room are needed before the home can be shown.
 await Promise.all(['home/social/calendar','home/social/mailbox','home/social/pot','home/social/telephone','home/social/bag','merge/peanut'].map(load));
 const scene=uiNode(page,'HomeSocial',0,0,720,1280);
 const wallet=peanutWallet(scene,art.get('header')!,frames.get('merge/peanut')!,157,561);
 wallet.amount.string=String(parse(sys.localStorage.getItem(mergeSaveKey),Date.now()).peanuts);
 const calendar=picture(scene,'WallCalendar','home/social/calendar',55,441,111,132);
 const schedule=homePaper(calendar,'CalendarTab',art.get('sheet')!,0,-70,151,40);
 const calendarHint=label(schedule,'今日安排',0,0,138,35,19,'#634325');calendarHint.isBold=true;
 const mailbox=picture(scene,'RoomMailbox','home/social/mailbox',262,-266,129,169);
 const badge=uiNode(mailbox,'UnreadBadge',40,61,44,40),stamp=badge.addComponent(Graphics);
 stamp.fillColor=new Color().fromHEX('#BB6949');stamp.strokeColor=new Color().fromHEX('#71492C');stamp.lineWidth=3;
 stamp.circle(0,0,17);stamp.fill();stamp.circle(0,0,17);stamp.stroke();
 const unread=label(badge,'',0,0,45,36,23,'#FFFFFF');
 const knock=homePaper(scene,'DoorKnock',art.get('sheet')!,244,-115,190,68);
 label(knock,'叩叩！开门',0,0,178,58,25,'#734829').isBold=true;
 const sound=new KitchenSound();
 let knockEcho:ReturnType<typeof setTimeout>|undefined;
 let data=readSocial(sys.localStorage.getItem(socialKey));
 let layer:Node|null=null,typing:ReturnType<typeof setInterval>|undefined;
 let view='',month=0,selected=1,mailPage=0,readingMemory=false;
 let hidden:Node[]=[],waitingForFurniture=false;
 let pendingReceipts=0;
 function save(next:Social){if(next===data)return;sys.localStorage.setItem(socialKey,JSON.stringify(next));data=next;}
 function close(){
  if(typing!==undefined)clearInterval(typing);typing=undefined;
  if(layer){layer.removeFromParent();layer.destroy();layer=null;}view='';waitingForFurniture=false;
  for(const n of hidden)if(n.isValid)n.active=true;hidden=[];
 }
 function control(parent:Node,id:string,title:string,x:number,y:number,w:number,act:()=>void){
  if(['BackToMail','BagBack','RiverPhoneBack'].includes(id))return illustratedNav(parent,id,title.replace('返回',''),x,y,act);
  return illustratedButton(parent,id,title,x,y,w<=145?'small':w<210?'compact':'primary',act);
 }
 function modal(id:string,title:string,height:number,closable=true){
  close();view=id;layer=uiNode(page,'HomeModal-'+id,0,0,720,1280);layer.addComponent(BlockInputEvents);
  const shade=layer.addComponent(Graphics);shade.fillColor=new Color(46,32,21,145);shade.rect(-2048,-2048,4096,4096);shade.fill();
  const narrow=id==='Market'||id==='MealAction',width=narrow?532:646;
  const panel=homePaper(layer,'Paper',art.get('sheet')!,0,0,width,height);
  const mark:Record<string,string>={Calendar:'calendar',Letter:'envelope',Mailbox:'mailbox',Phone:'telephone',Bag:'bag',Market:'pot',RiverLife:'item-5'};
  if(!narrow&&mark[id])picture(panel,'PaperMark','home/social/'+mark[id],-(width/2-77),height/2-63,64,70);
  label(panel,title,narrow&&closable?-65:0,height/2-62,narrow?265:339,70,35,'#56351F').isBold=true;
  panel.setScale(.94,.94,1);tween(panel).to(.16,{scale:Vec3.ONE},{easing:'quadOut'}).start();
  if(closable)illustratedNav(panel,'SocialClose','回家',width/2-107,height/2-62,close);return panel;
 }
 function account(){return parse(sys.localStorage.getItem(mergeSaveKey),Date.now());}
 const entrances=new Map<HomeLesson,{node:Node;marker:Node;open:()=>void}>();
 const guideLayer=uiNode(scene,'HomeGuidePointers',0,0,0,0);
 const guideSpace=guideLayer.getComponent(UITransform)!;
 const guidePosition=new Vec3();
 let lastInvitation='';
 function milestone(s:ReturnType<typeof account>){
  const w=s.week??newWeek();
  return [w.choices.length,w.dinner,w.groceries,s.level,s.done.length,Object.keys(w.calls).length].join('/');
 }
 function introduce(key:HomeLesson,open:()=>void,automatic=false){
  if(!available(account(),key,readHomeTime().day))return;
  if(guideRead(key)){open();return;}
  const [npc,heading,line]=lessons[key];
  const finish=(go:boolean)=>{
   lastInvitation=milestone(account());rememberGuide(key,lastInvitation);close();
   const entry=entrances.get(key);if(entry)entry.marker.active=false;
   if(go)open();else tick();
  };
  avg('Guide',npc,'npc',line,()=>finish(true),{heading,answers:[
   {text:automatic?'带我去':'进去看看',pick:()=>finish(true)},{text:'自己逛逛',pick:()=>finish(false)}
  ]});
 }
 function bind(key:HomeLesson,node:Node,open:()=>void){
  guideLayer.setSiblingIndex(scene.children.length-1);
  const anchor=uiNode(guideLayer,'GuideFor-'+node.name,0,0,0,0);
  anchor.active=false;
  // The backpack sits directly above the stove. Keep the entire pulse in the gap to its left.
  const side=key==='merge'||key==='wardrobe';
  const marker=artwork(anchor,'GuidePointer',art.get('page-next')!,side?-64:0,side?14:node.getComponent(UITransform)!.height/2+12,33,33);
  marker.angle=side?0:-90;marker.active=!guideRead(key);
  const outward=side?new Vec3(-7,0,0):new Vec3(0,7,0);
  tween(marker).repeatForever(tween().by(.55,{position:outward},{easing:'sineInOut'}).by(.55,{position:outward.clone().negative()},{easing:'sineInOut'})).start();
  entrances.set(key,{node,marker,open});node.active=offeredAtHome(account(),key,readHomeTime().day);
  hit(node,()=>introduce(key,open));
 }
 function runWeek(action:string,arg=0,reading?:{index:number;day:number}){
  const accountState=account(),w=accountState.week??newWeek(),t=readHomeTime();
  if(reading&&w.choices.length!==reading.index)throw Error('章节进度已更新，请回到家园');
  const result=weekAction(w,accountState.peanuts,reading?.day??t.day,Math.floor(t.minute/60),action,arg);
  sys.localStorage.setItem(mergeSaveKey,JSON.stringify({...accountState,week:result.week,peanuts:result.peanuts}));
  const gifts:Gift[]=[];
  for(const [name,total] of Object.entries(result.week.bag)){
   const amount=total-(w.bag[name]??0);if(amount>0)gifts.push({name,amount,key:bagKey(name)});
  }
  if(result.peanuts>accountState.peanuts)gifts.push({name:'花生',amount:result.peanuts-accountState.peanuts,key:'merge/peanut'});
  wallet.amount.string=String(result.peanuts);return {...result,gifts};
 }
 async function receive(gifts:Gift[]){
  if(!gifts.length)return;
  pendingReceipts++;
  try{
   const items=await Promise.all(gifts.map(async g=>({name:g.name,amount:g.amount,icon:await load(g.key)})));
   if(page.isValid&&page.activeInHierarchy)showReceived(page,items,art.get('sheet')!,art.get('header')!,art.get('primary')!);
  }catch{if(page.isValid&&page.activeInHierarchy)notify('物品已存入背包');}
  finally{pendingReceipts--;}
 }
 function icon(parent:Node,key:string,x:number,y:number,size:number){
  return picture(parent,key.slice(key.lastIndexOf('/')+1),key,x,y,size,size);
 }
 function priceAction(p:Node,id:string,verb:string,count:string,y:number,action:()=>void){
  const n=illustratedButton(p,id,'',0,y,'primary',action);
  label(n,verb,-45,0,102,48,25,'#583C28').isBold=true;
  icon(n,'merge/peanut',22,0,32);label(n,count,61,0,50,45,24,'#583C28').isBold=true;
 }
 function bagKey(name:string){
  if(name==='街坊饭包')return 'merge/lunch-parcel';
  if(name==='开业干粮')return 'merge/rice3';
  const index=inventory.indexOf(name);
  return index>=0?'home/social/item-'+index:good(name)?.icon??(name==='开业面团'?'merge/bread2':name==='开业莓片'?'merge/berry2':'merge/basket');
 }
 function itemIcon(p:Node,name:string,x:number,y:number,size:number){return picture(p,name,bagKey(name),x,y,size,size);
 }
 function mealIcon(day:number){return 'home/social/meal-'+Math.min(7,day);}
 function actorAt(parent:Node,id:string,x:number,y:number,scale:number){
  const hero=instantiate(feet.children[0]);hero.name=id;parent.addChild(hero);hero.setPosition(x,y);hero.setScale(scale,scale,1);
  hero.getChildByName('Front')!.active=true;hero.getChildByName('Back')!.active=false;hero.getComponent(Animation)!.play('IdleFront');
  return hero;
 }
 function perform(action:'buy'|'cook'|'eat'|'medicine'|'stock'){
  const a=account(),w=a.week??newWeek(),day=readHomeTime().day;
  const cost=action==='buy'?mealCost(w,chapter(day).cost):action==='medicine'?3:action==='stock'?6:0;
  if(a.peanuts<cost){notify('还差 '+(cost-a.peanuts)+' 花生');return;}
  const dish=mealIcon(w.plated||w.groceries||day);
  const p=modal('MealAction',({buy:'买菜',cook:'下锅',eat:'开饭',medicine:'服药休息',stock:'准备干粮'})[action],428,false);
  const cooking=action==='cook',eating=action==='eat';
  const station=uiNode(p,'MealStation',0,-25,185,185);
  if(eating||action==='medicine')actorAt(station,'AtTable',0,0,.55);
  else icon(station,cooking?'home/social/pot':'merge/basket',0,0,185);
  const status=label(p,'',0,-148,455,48,25);
  function hop(){tween(station).to(.13,{scale:new Vec3(1.08,.94,1)}).to(.15,{scale:Vec3.ONE}).start();}
  function toss(key:string,x:number,y:number){
   const n=icon(p,key,x,y,72);tween(n).to(.42,{position:new Vec3(0,4),scale:new Vec3(.52,.52,1)},{easing:'quadIn'}).call(()=>{n.destroy();hop();}).start();
  }
  function steam(){
   for(let j=0;j<3;j++){const puff=label(p,'～',(j-1)*37,51,62,50,36,'#F4F6E3').node;
    const opacity=puff.addComponent(UIOpacity);tween(puff).to(.72,{position:new Vec3((j-1)*56,144+j*9)}).start();tween(opacity).to(.72,{opacity:0}).call(()=>puff.destroy()).start();}
  }
  if(cooking){
   status.string='食材入锅';sound.play('cook_cut');toss('merge/basket',-163,136);
   tween(p).delay(.55).call(()=>{status.string='慢慢翻煮';sound.play('cook_mix');hop();steam();}).delay(.66).call(()=>{sound.play('cook_done');station.active=false;icon(p,dish,0,0,172);status.string='出锅装盘';}).delay(.55).call(commit).start();
  }else if(eating){
   const bowl=icon(p,dish,0,-115,120);status.string='趁热吃';sound.play('pickup1');
   tween(bowl).to(.35,{position:new Vec3(0,4),scale:new Vec3(.78,.78,1)}).call(hop).to(.25,{position:new Vec3(0,-64)}).to(.3,{position:new Vec3(0,4),scale:new Vec3(.4,.4,1)}).call(()=>{bowl.active=false;hop();sound.play('check');}).start();tween(p).delay(1.23).call(commit).start();
  }else{
   status.string=action==='buy'?'挑菜装篮':action==='medicine'?'喝水，休息片刻':'干粮入库';
   toss('merge/peanut',-139,81);sound.play('pickup2');
   tween(p).delay(.48).call(()=>{if(action==='stock')toss('merge/rice3',130,110);else hop();}).delay(.47).call(commit).start();
  }
  function commit(){
   try{
    const result=runWeek(action);kitchen();notify(result.message);void receive(result.gifts);
   }catch(error){kitchen();notify(error instanceof Error?error.message:String(error));}
  }
 }
 function kitchen(){
  const t=readHomeTime(),a=account(),w=a.week??newWeek(),dishDay=w.plated||w.groceries||t.day,c=chapter(dishDay);
  const hungry=w.dinner!==t.day,ill=w.choices.length===3&&t.day>=4&&!w.cured,stock=w.choices.length>=5&&w.choices.length<chapters.length&&!w.stock;
  const groceries=mealCost(w,c.cost),cost=hungry&&!w.groceries&&!w.plated?groceries:ill?3:stock?6:0;
  const short=cost>a.peanuts,rows=Number(hungry)+Number(ill)+Number(stock);
  const height=251+rows*77+(short?119:0),p=modal('Market','今天的厨房',height);
  let y=height/2-161;
  icon(p,mealIcon(dishDay),-118,y,87);
  label(p,hungry?c.meal:'今天已用餐',47,y,224,56,30);
  y-=88;
  if(hungry){
   if(w.plated)control(p,'EatMeal','开饭',0,y,272,()=>perform('eat'));
   else if(w.groceries)control(p,'MakeMeal','做饭',0,y,272,()=>perform('cook'));
   else priceAction(p,'MakeMeal','买菜',String(groceries),y,()=>perform('buy'));
   y-=77;
  }
  if(ill){priceAction(p,'BuyMedicine','买药','3',y,()=>perform('medicine'));y-=77;}
  if(stock){priceAction(p,'FundPantry','备货','6',y,()=>perform('stock'));y-=77;}
  if(short){
   label(p,'还差 '+(cost-a.peanuts)+' 花生',0,y+12,420,39,23);
   const shift=available(a,'shifts');
   if(shift)control(p,'MealShift','邻里委托',-115,y-43,188,()=>introduce('shifts',jobs));
   control(p,'EarnMealMoney','去料理台',shift?115:0,y-43,188,()=>introduce('merge',()=>{close();openKitchen();}));
  }
 }
 type Answer={text:string;pick:()=>void};
 function clearPortraitSpace(){
  const furniture=page.getChildByName('Furniture');waitingForFurniture=!furniture;
  if(!furniture)return;
  for(const id of ['Furniture-plant','Furniture-sofa']){
   const item=furniture.getChildByName(id);
   if(item?.active){hidden.push(item);item.active=false;}
  }
 }
 function avg(id:string,npc:number,speaker:'npc'|'me'|'narrator',line:string,next:()=>void,options:{answers?:Answer[];skip?:()=>void;target?:string;heading?:string;nightKitchen?:boolean}={}){
  close();view=id;
  hidden=page.children.filter(n=>n.active&&!['HomeRoom','RoomBleed','Furniture','Background'].includes(n.name));
  for(const n of hidden)n.active=false;
  if(!options.nightKitchen)clearPortraitSpace();
  layer=uiNode(page,'HomeModal-'+id,0,0,720,1280);layer.addComponent(BlockInputEvents);
  if(options.nightKitchen)coverScreen(picture(layer,'NightKitchenInterior','home/outing/night-counter',0,0,720,1280));
  const hero=actorAt(layer,'me',-176,-139,.94);
  const listening=new Color(216,205,192);
  if(speaker==='npc')for(const part of hero.getComponentsInChildren(Sprite))part.color=listening;
  const other=picture(layer,'npc',faces[npc],177,-139,279,293).getComponent(Sprite)!;
  other.node.setScale(-1,1,1);
  if(speaker==='me')other.color=listening;
  if(options.heading){
   const heading=homePaper(layer,'ChapterHeading',art.get('sheet')!,0,462,435,61);
   label(heading,options.heading,0,0,407,52,25,'#654225').isBold=true;
  }
  const box=homePaper(layer,'Dialogue',art.get('sheet')!,0,-443,685,312);
  const name=speaker==='me'?'我':speaker==='npc'?cast[npc][0]:'旁白';
  const tag=homePaper(box,'SpeakerName',art.get('sheet')!,speaker==='npc'?205:speaker==='me'?-205:0,144,178,58);
  label(tag,name,0,0,152,50,26).isBold=true;
  const words=label(box,'',0,4,584,175,29);words.node.name='StorySpeech';words.horizontalAlign=Label.HorizontalAlign.LEFT;words.isBold=false;
  const arrow=label(box,'▾',273,-105,50,40,24);arrow.node.name=options.target??'Advance';
  let pos=0,done=false,answered=false;
  function answer(action:()=>void){if(answered)return;answered=true;action();}
  function reveal(){if(done)return;done=true;clearInterval(typing);typing=undefined;words.string=line;
   if(options.answers){
    arrow.node.active=false;
    options.answers.forEach((a,i)=>illustratedButton(layer!,'StoryChoice'+i,a.text,(i-(options.answers!.length-1)/2)*251,151,'secondary',()=>answer(a.pick)));
   }
  }
  function advance(){if(!done){reveal();return;}if(!options.answers)answer(next);}
  typing=setInterval(()=>{words.string=line.slice(0,++pos);if(pos>=line.length)reveal();},35);
  hit(box,advance);
  const skip=options.skip;if(skip)control(layer,'SkipDialogue','跳过',262,565,129,()=>answer(skip));
 }
 function story(){
  const w=account().week??newWeek(),i=w.choices.length,c=chapter(i+1),day=readHomeTime().day;
  if(i>=chapters.length||storyNeed(w,day))return;
  const heading='第'+'一二三四五六七'[i]+'章 · '+c.title;
  const opening=[
   ['末班船刚离岸。候船室里还留着两只碗，一只干净，一只倒扣在炉边。','我以为这里早就关了。是谁一直在洗碗？'],
   ['昨晚漏雨，我拿三个锅接。天亮一看，中间那只锅还是空的。','那里以前挂着什么？墙上还留着一圈烟印。'],
   ['戴上耳机。这是末班船停航那天的码头。到这里，我每次都会按暂停。','你在等录音里的人亲自决定？'],
   ['你的手一直搁在炉沿上。先坐下。锅我看着，不会扑。','原来我一直在等别人告诉我，今天可以歇一会儿。'],
   ['你看这两张试灯图。一张是在船头画的，一张是在台阶底下画的。','站在厨房窗前，我居然以为这两处都够亮。'],
   ['昨晚我走回来两次。一次看炉火，一次看窗。其实我是不知道钥匙该给谁。','那就把关门这件小事，也写进约定里。'],
   ['麦克风已经开了。奇怪，今天大家进门都没说话，却没有一把椅子空着。','别急着关。你听，有人在给迟到的人留饭。']
  ][i];
  const echo=i===4?(w.choices[1]===0?'上回装的雨帽还护着灯绳。':'你看，我外套里还收着那截灯绳。'):i===6?(w.choices[5]===0?'今晚第一对轮班的人已经来了。':'第一张预约卡上写着两个人的名字。'):'';
  const lines=[echo+opening[0],opening[1],c.text];
  function choose(j:number){
   try{
    const result=runWeek('story',j,{index:i,day});
    const end=()=>{close();void receive(result.gifts);};
    const opened=i===chapters.length-1;
    avg('StoryResult',c.who,'narrator',result.message,end,{skip:end,target:'StoryDone',heading:opened?'渡口夜厨房 · 正式开业':heading,nightKitchen:opened});
    if(opened){
     sound.play('unlock');
     const plaque=itemIcon(layer!,'夜厨房门牌',0,311,162);
     plaque.setScale(.72,.72,1);tween(plaque).to(.38,{scale:Vec3.ONE},{easing:'backOut'}).start();
     const note=homePaper(layer!,'OpeningRecord',art.get('sheet')!,0,132,586,135);
     const memory=label(note,nightKitchenMemory(result.week),0,25,532,63,22);memory.isBold=false;
     label(note,'去「外出」里的渡口夜厨房接班',0,-37,530,40,23,'#176D65').isBold=true;
    }
   }catch(error){close();notify(error instanceof Error?error.message:String(error));}
  }
  function line(at:number){
   const answers=at===2?c.choices.map((text,j)=>({text,pick:()=>choose(j)})):undefined;
   const speaker=at===1?'me':i===0&&at===0?'narrator':'npc';
   avg('Story',c.who,speaker,lines[at],()=>line(at+1),{answers,target:'StoryNext',heading,nightKitchen:i===chapters.length-1});
  }
  line(0);
 }

 function inviteFriend(id:number,finish:()=>void){
  try{
   const result=runWeek('invite',id);
   const joined=()=>{finish();tick();};
   avg('Invite',id,'npc',result.message,joined,{skip:joined});
  }catch(error){finish();notify(error instanceof Error?error.message:String(error));}
 }
 function meetFriend(id:number){
  const w=account().week??newWeek(),day=readHomeTime().day,visit=w.home?.visit;
  if(visit?.day!==day||visit.npc!==id)return;
  const f=houseFriends[id];
  const memory=friendMemory(w,id);
  if(visit.shared){avg('Visit',id,'npc',memory||f.after,close,{skip:close});return;}
  const share=()=>{
   try{
    const result=runWeek('host',id),end=()=>{close();void receive(result.gifts);tick();};
    avg('Visit',id,'npc',result.message,end,{skip:end});
   }catch(error){close();notify(error instanceof Error?error.message:String(error));}
  };
  avg('Visit',id,'npc',memory+f.ask,close,{answers:[{text:f.verb,pick:share},{text:'让茶再泡一会儿',pick:close}]});
 }
 function phone(){
  const w=account().week??newWeek(),p=modal('Phone','渡口电话簿',870),t=readHomeTime(),hour=Math.floor(t.minute/60);
  cast.forEach((person,i)=>{
   const y=255-i*112;
   const portrait=picture(p,'Contact'+i,faces[i],-223,y,81,89);
   label(p,person[0]+' · '+person[1],-7,y+14,293,43,26).horizontalAlign=Label.HorizontalAlign.LEFT;
   const free=contactHour(i,t.day,hour);
   let note=w.calls[i]===t.day?'今天聊过了':'可以接听';
   if(canInvite(w,t.day,i))note=w.calls[i]===t.day?'点头像邀做客':'可邀来家坐坐';
   if(w.home?.visit?.day===t.day&&w.home.visit.npc===i)note=w.home.visit.shared?'一起喝过茶':'正在家做客';
   if(stationMemory(w,i))note='想聊上回的差事';
   if(mealToRecall(w,t.day,i))note='想聊上回那道菜';
   if(i===2&&w.choices.length>=5&&!w.bag['试灯记录'])note='等你试灯';
   if(i===4&&w.choices[2]===0&&!w.bag['当事人回执'])note='封存回执';
   if(i===1&&w.choices[2]===1&&!w.bag['听音会节目单'])note='听音会';
   const ingredient=neighborSupper(w,i);
   if(ingredient)note='可托付'+ingredient.slice(2);
   if(free!==hour)note=free+':00 后有空';
   const detail=label(p,friendship(w,i)+' ♥'+(w.bond[i]||0)+' · '+note,-7,y-27,307,37,20,'#70543F');
   detail.horizontalAlign=Label.HorizontalAlign.LEFT;detail.isBold=false;
   if(w.calls[i]===t.day&&canInvite(w,t.day,i))hit(portrait,()=>inviteFriend(i,close));
   const dial=icon(p,'home/social/telephone',195,y,67);dial.name='Dial'+i;hit(dial,()=>{
    const call=modal('Dialing',person[0],540);const handset=icon(call,'home/social/telephone',0,30,120);label(call,'呼叫中…',0,-112,300,50,25);
    sound.play('bubble');tween(handset).repeat(2,tween().to(.1,{angle:8}).to(.1,{angle:-7})).call(()=>{
     try{
      const result=runWeek('call',i),end=()=>{phone();void receive(result.gifts);};
      const item=neighborSupper(result.week,i);
      const request=()=>{
       try{
        const supply=runWeek('requestSupper',i,{index:result.week.choices.length,day:result.week.calls[i]});
        const finish=()=>{phone();void receive([...result.gifts,...supply.gifts]);};
        avg('Call',i,'npc',supply.message,finish,{skip:finish,target:'BackPhone'});
       }catch(error){end();notify(error instanceof Error?error.message:String(error));}
      };
      const inviting=canInvite(result.week,t.day,i);
      const invite=()=>inviteFriend(i,()=>{close();void receive(result.gifts);});
      const answers=item?[{text:'拜托留一份'+item.slice(2),pick:request},{text:'今天先聊到这儿',pick:end}]:
       inviting?[{text:'来家里坐坐',pick:invite},{text:'下回再约',pick:end}]:undefined;
      const narrator=result.gifts.some(g=>['当事人回执','听音会节目单','试灯记录'].includes(g.name));
      avg('Call',i,narrator?'narrator':'npc',result.message,end,{skip:end,target:'BackPhone',answers});
     }catch(error){
      avg('Call',i,'narrator',error instanceof Error?error.message:String(error),phone,{skip:phone,target:'BackPhone'});
     }
    }).start();
   });
  });
  label(p,'邻里值班赚餐费 · 第二章起 ♥3 可邀做客',0,-277,515,45,22,'#78543A');
  if(available(account(),'shifts'))control(p,'NeighborShifts','邻里委托',0,-346,242,()=>introduce('shifts',jobs));
 }
 function jobs(){
  let receipt:Gift[]=[];
  openRiverLife({teach:open=>introduce('career',open),modal,picture,control,back:phone,week:()=>account().week??newWeek(),day:()=>readHomeTime().day,notify,
   run:(action,arg)=>{receipt=runWeek(action,arg).gifts;},
   say:(npc,line,answers,end)=>{
    const finish=()=>{end();const items=receipt;receipt=[];void receive(items);};
    avg('RiverTalk',npc,'npc',line,finish,{answers,skip:answers?undefined:finish});
   }
  });
 }
 function bag(index=0){
  const w=account().week??newWeek(),p=modal('Bag','随身背包',836);
  const items=Object.entries(w.bag).filter(([,n])=>n>0);
  if(!items.length){icon(p,'home/social/bag',0,40,130);label(p,'背包是空的',0,-70,480,54,25);}
  items.slice(index*16,index*16+16).forEach(([k,n],i)=>{const x=(i%4-1.5)*146,y=258-Math.floor(i/4)*117;
   const obj=itemIcon(p,k,x,y,72);
   hit(obj,()=>{const q=modal('BagItem',k,540);const img=itemIcon(q,k,0,47,155);img.setScale(.76,.76,1);tween(img).to(.22,{scale:Vec3.ONE},{easing:'backOut'}).start();
    const set=collections.find(s=>s.items.includes(k));
    const detail=k==='夜厨房门牌'?nightKitchenMemory(w):k==='街坊饭包'?'在料理台包好的蒸饭和配菜。点料理等级旁的「街坊饭单」，交给托付的邻居领取报酬。':k==='开业干粮'?'竹叶包住的耐存米饭。第七章与开业面团、莓片一起备成渡口合锅。':set?'征集 · '+set.name:'持有 ×'+n;
    label(q,detail,0,-70,485,97,24);control(q,'BagBack','返回背包',0,-175,212,()=>bag(index));});
   label(p,k+(n>1?' ×'+n:''),x,y-53,143,38,20);});
  if(index>0)control(p,'BagPrevious','上一页',-120,-307,178,()=>bag(index-1));
  if((index+1)*16<items.length)control(p,'BagNext','下一页',120,-307,178,()=>bag(index+1));
 }
 function archive(message=''){
  const w=account().week??newWeek(),p=modal('Archive','渡口藏品征集',826);
  collections.forEach((set,i)=>{
   const y=229-i*225;
   label(p,set.name,0,y,515,56,31);set.items.forEach((k,j)=>{const x=(j-1)*133,n=itemIcon(p,k,x,y-65,62);n.getComponent(Sprite)!.grayscale=!(w.sets.includes(set.name)||w.bag[k]);label(p,k,x,y-108,128,30,18);});
   if(!w.sets.includes(set.name))priceAction(p,'Donate'+i,'上交','+'+set.pay,y-162,()=>{
    try{const result=runWeek('donate',i);archive();notify(result.message);sound.play('unlock');void receive(result.gifts);}
    catch(error){notify(error instanceof Error?error.message:String(error));}
   });
   else label(p,'已归档',0,y-162,230,45,22);
  });
  label(p,message,0,-225,530,65,23);
 }
 const entries=[['WeekPhone','telephone','电话',phone],['WeekBag','bag','背包',bag]] as const;
 entries.forEach(([id,key,title,act],i)=>{
  const n=homePaper(scene,id,art.get('sheet')!,124+i*109,-437,96,100);
  icon(n,'home/social/'+key,0,13,61);label(n,title,0,-31,86,30,20);bind(id==='WeekPhone'?'phone':'bag',n,act);
 });
 const need=homePaper(scene,'HamsterNeed',art.get('sheet')!,0,0,99,90);
 const thought=uiNode(need,'NeedIcon',0,11,54,54);
 let needKey='';
 tween(thought).repeatForever(tween().to(.72,{scale:new Vec3(1.08,1.08,1)}).to(.72,{scale:Vec3.ONE})).start();
 const reason=label(need,'饿了',0,-26,94,29,18);
 const feet=page.getChildByName('HamsterPosition')!;
 function follow(){
  need.setPosition(feet.position.x+45,feet.position.y+220);
  guideLayer.active=!view;
  if(!guideLayer.activeInHierarchy)return;
  for(const {node,marker} of entrances.values()){
   const anchor=marker.parent!;
   anchor.active=marker.active&&node.activeInHierarchy;
   if(anchor.active)anchor.setPosition(guideSpace.convertToNodeSpaceAR(node.worldPosition,guidePosition));
  }
 }
 follow();director.on(Director.EVENT_BEFORE_DRAW,follow);
 const corners=uiNode(scene,'RiverCorner',0,0,720,1280);
 corners.setSiblingIndex(0);
 let cornerStamp='';
 function showMoment(number:number){
  const w=account().week??newWeek(),moment=roomMoment(w,number);
  if(!moment)return;
  if(!guideRead('calendar')){
   avg('Keepsake',chapter(number).who,'me',moment.after,close,{heading:moment.name,skip:close});return;
  }
  selected=number;month=Math.floor((number-1)/28);readingMemory=true;showCalendar();
 }
 function furnishCorner(w:ReturnType<typeof newWeek>,day:number){
  const moment=roomMoment(w),visit=w.home?.visit?.day===day?w.home.visit:undefined;
  const stamp=[moment?.icon,w.choices[4],w.choices[6],visit?.npc,visit?.shared,!!w.home?.tea?.length].join('/');
  if(cornerStamp===stamp)return;cornerStamp=stamp;
  for(const n of [...corners.children]){n.removeFromParent();n.destroy();}
  if(moment){
   const box=uiNode(corners,'MemoryChest',-237,10,156,139);
   picture(box,'Memory-'+moment.chapter+'-'+moment.branch,moment.icon,0,0,143,136);
   hit(box,()=>showMoment(moment.chapter));
  }
  if(w.choices[4]!==undefined){
   const shore=w.choices[4]===0;
   const lamp=uiNode(corners,'HomeBeacon',shore?93:-119,shore?126:372,80,84);
   picture(lamp,'Lamp','home/social/beacon',0,0,47,62);
   hit(lamp,()=>showMoment(5));
  }
  const opening=w.choices[6];
  if(opening!==undefined){
   const plaque=uiNode(corners,'HomeOpeningPlaque',271,424,100,89);
   picture(plaque,'Plaque','home/social/item-6',0,0,78,75);
   hit(plaque,()=>avg('OpeningMemory',4,'narrator',chapter(7).after[opening],close,{heading:'门牌上的第一个晚上',nightKitchen:true,skip:close}));
  }
  if(visit||w.home?.tea?.length){
   const tray=picture(corners,'HomeTeaTray','home/social/tea-tray',200,-70,82,53);
   hit(tray,visit?()=>meetFriend(visit.npc):phone);
  }
  if(visit){
   const guest=uiNode(corners,'HomeGuest',238,93,141,164);
   const pose=picture(guest,'Guest-'+visit.npc,faces[visit.npc],0,0,130,149);pose.setScale(-1,1,1);
   const tag=homePaper(guest,'GuestName',art.get('sheet')!,0,-77,130,41);
   label(tag,cast[visit.npc][0]+(visit.shared?' · 茶友':' · 做客'),0,0,117,35,18,'#644530');
   hit(guest,()=>meetFriend(visit.npc));hit(tag,()=>meetFriend(visit.npc));
  }
 }
 function tendHome(){
  const w=account().week??newWeek(),t=readHomeTime(),moment=roomMoment(w,w.choices.length);
  const needMeal=w.dinner!==t.day,needCare=w.choices.length===3&&t.day>=4&&!w.cured;
  if(!moment||needMeal||needCare||w.choices.length===5&&t.day>=6&&!w.stock){kitchen();return;}
  if(w.home?.work?.day===t.day&&w.home.work.chapter===moment.chapter){showMoment(moment.chapter);return;}
  close();view='Housework';layer=uiNode(page,'HomeModal-Housework',0,0,720,1280);layer.addComponent(BlockInputEvents);
  hidden=[feet];feet.active=false;need.active=false;
  const actor=actorAt(layer,'WorkingHamster',feet.position.x,feet.position.y+90,.57);
  actor.setScale(-.57,.57,1);
  const message=homePaper(layer,'HouseworkName',art.get('sheet')!,-5,107,173,46);
  label(message,moment.verb,0,0,177,43,23,'#70482D').isBold=true;
  const item=icon(layer,moment.tool,-163,-48,63);item.active=false;
  const anim=actor.getComponent(Animation)!;anim.play('WalkFront');sound.play('step');
  tween(actor).to(.5,{position:new Vec3(-111,-7)},{easing:'quadOut'}).call(()=>{
   anim.play('IdleFront');item.active=true;sound.play('pickup1');
   tween(item).by(.22,{position:new Vec3(15,21),angle:7}).by(.22,{position:new Vec3(-12,-15),angle:-7}).repeat(2).start();
  }).delay(.92).call(()=>{
   try{const result=runWeek('housework',moment.chapter);close();tick();notify(result.message);}
   catch(error){close();notify(error instanceof Error?error.message:String(error));}
  }).start();
 }
 bind('meal',need,tendHome);
 const bed=uiNode(scene,'RestBed',-171,188,248,138);
 const pillow=homePaper(bed,'RestPrompt',art.get('sheet')!,0,23,169,44);
 label(pillow,'休息到明早',0,0,148,37,21,'#62452F').isBold=true;
 hit(bed,()=>{
  const t=readHomeTime(),w=account().week??newWeek();
  if(view||!canRest(w,t.day,Math.floor(t.minute/60)))return;
  try{
   const dawn=restUntilMorning(t.day);
   view='Rest';layer=uiNode(page,'HomeModal-Rest',0,0,720,1280);layer.addComponent(BlockInputEvents);
   const shade=layer.addComponent(Graphics);shade.fillColor=new Color(44,42,55,194);shade.rect(-2048,-2048,4096,4096);shade.fill();
   const morning=homePaper(layer,'Morning',art.get('sheet')!,0,50,365,80);
   label(morning,'第'+dawn.day+'天 · 清晨',0,0,335,65,32,'#614329').isBold=true;
   const fade=layer.addComponent(UIOpacity);fade.opacity=0;
   tween(fade).to(.25,{opacity:255}).delay(.56).to(.35,{opacity:0}).call(close).start();
   tick();
  }catch(error){close();notify(error instanceof Error?error.message:String(error));}
 });
 let lastRaw:string|null|undefined,cachedState=account(),life=newWeek(),peanuts=0;
 function showCalendar(){
  const today=readHomeTime().day,a=account(),w=a.week??newWeek(),p=modal('Calendar','家园日历',912);
  const seasons=['春','夏','秋','冬'];
  label(p,'第'+(Math.floor(month/4)+1)+'年 · '+seasons[month%4]+'月',0,310,368,64,31,'#6B462D').isBold=true;
  if(month>0)control(p,'PrevMonth','‹',-239,310,65,()=>{month--;selected=month*28+1;showCalendar();});
  control(p,'NextMonth','›',239,310,65,()=>{month++;selected=month*28+1;showCalendar();});
  Array.from('一二三四五六日').forEach((v,i)=>label(p,v,(i-3)*84,238,75,40,22,'#88664E'));
  for(let i=0;i<28;i++){
   const day=month*28+i+1,n=uiNode(p,'Date-'+day,(i%7-3)*84,183-Math.floor(i/7)*79,79,73);
   const drawn=n.addComponent(Graphics);drawn.fillColor=new Color().fromHEX(day===selected?'#D7E1C2':i%7>4?'#F7E8CA':'#FCF3DD');drawn.roundRect(-37,-34,74,68,8);drawn.fill();
   if(day===selected){drawn.strokeColor=new Color().fromHEX('#749472');drawn.lineWidth=3;drawn.roundRect(-37,-34,74,68,8);drawn.stroke();}
   const ink='#62452F';label(n,String(i+1),0,11,70,40,26,ink).isBold=true;
   if(day===today)label(n,'今天',0,-19,70,25,17,ink);
   else icon(n,appointment(day)?'home/social/'+neighbor(day):'home/social/envelope',0,-17,30);
   hit(n,()=>{selected=day;showCalendar();});
  }
  const c=chapter(selected),historical=selected<=chapters.length,choice=w.choices[selected-1];
  const events=[appointment(selected)?'10:00 '+neighbors[neighbor(selected)].name+'来访':'',postDay(selected)?'邻居来信':''].filter(Boolean);
  const date='第'+selected+'天'+(selected===today?' · 今天':'')+' · '+weatherForDay(selected);
  label(p,date+(historical?'　'+c.title:''),0,-140,572,53,26,'#62452F').isBold=true;
  label(p,events.join('　·　'),0,-190,560,39,21,'#86634B');
  const showChoice=choice!==undefined&&(readingMemory||selected!==today);
  const sheet=homePaper(p,'CalendarNote',art.get('sheet')!,0,showChoice?-286:-315,553,showChoice?151:163);
  let title='',detail='';
  if(showChoice){
   title='那天的选择 · '+c.choices[choice];detail=c.after[choice];
   const pinned=w.home?.display===selected;
   control(p,'DisplayMemory',pinned?'随故事更换':'摆在家里',0,-406,191,()=>{
    const next=runWeek('display',pinned?0:selected);furnishCorner(next.week,readHomeTime().day);showCalendar();
   });
  }else if(selected===today){
   const guide=weekGuide(w,today,a.peanuts);title='今日安排 · '+guide.label;detail=guide.detail;
   if(w.choices.length===chapters.length)detail=nightKitchenMemory(w)+'\n'+detail;
  }else if(historical){
   title='第'+'一二三四五六七'[selected-1]+'章 · '+cast[c.who][0];
   detail='最早第'+selected+'天会面。前面的故事可以依次补上。';
  }else{
   title=selected>today?'渡口日程':'渡口旧日历';detail=w.choices.length===chapters.length?nightKitchenMemory(w):'首周故事按顺序继续，回家可查看今天的安排。';
  }
  label(sheet,title,0,48,517,47,24,'#176D65').isBold=true;
  const note=label(sheet,detail,0,-21,509,84,23,'#62452F');note.node.name='CalendarDetail';note.isBold=false;
 }
 function showLetter(letter:Letter){
  sound.play('bubble');
  save({...data,letters:data.letters.map(x=>x===letter?{...x,read:true}:x)});
  const npc=neighbors[letter.npc],miss=letter.kind==='missed';
  const p=modal('Letter',miss?'今天来过你家':npc.subject,690);
  picture(p,'SenderPortrait','home/social/'+letter.npc,-205,135,94,103);
  label(p,npc.name+'　·　第'+letter.day+'天',40,130,355,58,26,'#78543A');
  const body=miss?'我今天来敲了敲门，你是不是不在家呀？我'+npc.purpose+'。等你有空再碰面！':npc.note;
  const words=label(p,body,0,6,512,172,29,'#62452F');words.horizontalAlign=Label.HorizontalAlign.LEFT;words.isBold=false;
  if(miss&&!(data.offers??[data.offerDay]).includes(letter.day))control(p,'AcceptLetter','记下委托',0,-151,230,()=>{save(rememberRequest(data,letter.day));showLetter(letter);});
  else if(miss)label(p,'已记下这次来意',0,-151,390,52,24,'#626F52');
  control(p,'BackToMail','返回信箱',0,-255,214,showInbox);
 }
 function showInbox(){
  const p=modal('Mailbox','我的信箱',818),count=data.letters.length;
  mailPage=Math.min(mailPage,Math.max(0,Math.ceil(count/5)-1));
  data.letters.slice(mailPage*5,mailPage*5+5).forEach((m,i)=>{
   const npc=neighbors[m.npc],n=homePaper(p,'Letter-'+i,art.get('sheet')!,0,224-i*105,549,94);
   picture(n,'Sender','home/social/'+m.npc,-217,0,65,69);
   const subject=label(n,m.kind==='missed'?'今天来过你家':npc.subject,-12,16,310,42,25,'#56351F');subject.isBold=!m.read;subject.horizontalAlign=Label.HorizontalAlign.LEFT;
   label(n,npc.name+' · 第'+m.day+'天',-12,-21,310,34,20,'#876246').horizontalAlign=Label.HorizontalAlign.LEFT;
   label(n,m.read?'已读':'未读',203,0,77,44,20,m.read?'#907B68':'#008C86');hit(n,()=>showLetter(m));
  });
  label(p,(mailPage+1)+' / '+Math.max(1,Math.ceil(count/5)),0,-315,180,46,23);
  if(mailPage)control(p,'MailPrev','上一页',-180,-315,143,()=>{mailPage--;showInbox();});
  if((mailPage+1)*5<count)control(p,'MailNext','下一页',180,-315,143,()=>{mailPage++;showInbox();});
 }
 function dialogue(){
  const v=data.visit;if(!v||v.line===-1)return;
  const npc=neighbors[v.npc],text=[npc.greeting+' 我'+npc.purpose+'。','好呀，我记下啦。',npc.reply][v.line];
  const end=()=>{save(rememberRequest({...data,visit:null},v.day));close();};
  avg('Talk',v.npc==='rabbit'?0:1,v.line===1?'me':'npc',text,()=>{
   if(v.line===2)end();else{save({...data,visit:{...v,line:v.line===0?1:2}});dialogue();}
  },{skip:end});
 }
 function tick(){
  if(waitingForFurniture)clearPortraitSpace();
  const t=readHomeTime(),prev=data;
  const raw=sys.localStorage.getItem(mergeSaveKey);
  if(raw!==lastRaw){cachedState=parse(raw,Date.now());life=cachedState.week??newWeek();peanuts=cachedState.peanuts;wallet.amount.string=String(peanuts);lastRaw=raw;}
  const receivesMail=offeredAtHome(cachedState,'mail',t.day);
  if(receivesMail)save(openMailboxSchedule(data,t.day,t.minute,Date.now()));
  if(prev.letters!==data.letters&&data.letters.length>prev.letters.length&&scene.activeInHierarchy){
   tween(mailbox).to(.1,{angle:4}).to(.14,{angle:-3}).to(.1,{angle:0}).start();sound.play('bubble');
  }
  badge.active=data.letters.some(x=>!x.read);unread.string=String(data.letters.filter(x=>!x.read).length);
  const arriving=data.visit?.line===-1&&(!knock.active||prev.visit?.day!==data.visit.day);
  knock.active=receivesMail&&data.visit?.line===-1;
  if(arriving&&scene.activeInHierarchy){
   sound.play('step');clearTimeout(knockEcho);knockEcho=setTimeout(()=>{if(knock.activeInHierarchy)sound.play('step');},190);
  }
  if(view==='Mailbox'&&prev.letters!==data.letters)showInbox();
  if(view==='Calendar'&&lastDay!==t.day){if(selected===lastDay){selected=t.day;month=Math.floor((selected-1)/28);}showCalendar();}
  if(view==='Market'&&lastDay!==t.day)kitchen();
  if(view==='Phone'&&lastHour!==Math.floor(t.minute/60))phone();
  lastDay=t.day;
  lastHour=Math.floor(t.minute/60);
  const next=life.choices.length+1;
  const hungry=life.dinner!==t.day,ill=next===4&&next<=t.day&&!life.cured,stock=next===6&&next<=t.day&&!life.stock;
  furnishCorner(life,t.day);
  const moment=roomMoment(life,life.choices.length),tidied=moment&&life.home?.work?.day===t.day&&life.home.work.chapter===moment.chapter;
  if(!view&&scene.activeInHierarchy){
   for(const [key,{node,marker}] of entrances){
    node.active=offeredAtHome(cachedState,key,t.day);
    marker.active=node.active&&!life.guides?.includes(key);
   }
   const energy=page.getChildByName('ChestnutEnergy');if(energy)energy.active=offeredAtHome(cachedState,'outing',t.day);
  }
  need.active=available(cachedState,'meal')&&view!=='Housework'&&(hungry||ill||stock||!!moment);
  reason.string=ill?'发热':hungry?(life.plated?'开饭':life.groceries?'做饭':'饿了'):stock?'备货':tidied?moment.mood:moment?.verb??'';
  const key=ill?'home/social/item-10':hungry?(life.plated?mealIcon(life.plated):'home/social/pot'):stock?'merge/rice3':tidied?moment.tool:moment?.icon??'home/social/pot';
  if(needKey!==key){needKey=key;thought.destroyAllChildren();icon(thought,key,0,0,54);}
  calendarHint.string=weekGuide(life,t.day,peanuts).label;
  bed.active=view!=='Housework'&&canRest(life,t.day,lastHour);
  if(!view&&!pendingReceipts&&scene.activeInHierarchy
    &&!page.getComponentsInChildren(BlockInputEvents).some(c=>c.enabledInHierarchy)
    &&!page.parent?.parent?.getChildByName('Overlays')?.children.some(n=>n.activeInHierarchy&&n.getComponent(BlockInputEvents))){
   if(!storyNeed(life,t.day))story();
   else{
    const stamp=milestone(cachedState);
    if(stamp!==lastInvitation&&stamp!==life.guideOffer){
     const key=homeLessons.find(k=>entrances.has(k)&&available(cachedState,k,t.day)&&!life.guides?.includes(k));
     if(key){lastInvitation=stamp;introduce(key,entrances.get(key)!.open,true);}
    }
   }
  }
 }
 let lastDay=0,lastHour=-1;
 const openCalendar=()=>{readingMemory=false;selected=readHomeTime().day;month=Math.floor((selected-1)/28);showCalendar();};
 bind('calendar',calendar,openCalendar);hit(schedule,()=>introduce('calendar',openCalendar));
 bind('mail',mailbox,()=>{mailPage=0;showInbox();});
 hit(knock,()=>{tick();if(data.visit?.line!==-1)return;save({...data,visit:{...data.visit,line:0}});knock.active=false;dialogue();});
 if(data.visit&&data.visit.line>=0)dialogue();
 return {scene,tick,archive,bind,dispose:()=>{director.off(Director.EVENT_BEFORE_DRAW,follow);close();clearTimeout(knockEcho);sound.dispose();}};
}
