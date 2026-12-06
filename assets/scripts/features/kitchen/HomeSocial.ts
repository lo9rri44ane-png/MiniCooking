import {good,goods} from './TownGoods';
import {showReceived,type Received} from './RewardSheet';
import {cast,chapter,collections,newWeek,storyNeed,weekAction} from './FirstWeek';
import {tween,Vec3,UIOpacity,Label,Director,director,Sprite,BlockInputEvents,Color,Graphics,Node,resources,SpriteFrame,sys} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {artwork,hit,plate} from './LevelSelection';
import {label} from './KitchenUI';
import {KitchenSound} from './KitchenSound';
import {readHomeTime} from './HomeClock';
import {appointment,Letter,neighbor,neighbors,postDay,readSocial,rememberRequest,Social,socialKey,socialSchedule} from './HomeSocialRules';
import {mergeSaveKey,peanutWallet} from '../merge/PeanutWallet';
import {parse} from '../merge/MergeRules';

export async function homeSocial(page:Node,art:Map<string,SpriteFrame>,notify:(message:string)=>void){
 const paths=['home/social/calendar','home/social/mailbox','merge/rabbit','merge/bear','merge/peanut','round-hud/joy','home/social/otter','home/social/fox','home/social/magpie'];
 const inventory=['旧钥匙','旧灯绳','录音封套','值班便签','透镜拓片','轮值底稿','夜厨房门牌','旧种子袋','借书卡','手绘水位尺','搪瓷杯','潮声磁带','当事人回执','听音会节目单','试灯记录','开业干粮'];
 const icons=[...Array.from({length:7},(_,i)=>'meal-'+(i+1)),'pot','telephone','bag',...inventory.map((_,i)=>'item-'+i)];
 paths.push(...icons.map(k=>'home/social/'+k),'merge/bread2','merge/berry2','merge/basket',...Object.values(goods).map(g=>g.icon));
 const frames=await Promise.all(paths.map(k=>new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/'+k+'/spriteFrame',SpriteFrame,(e,f)=>e?no(e):ok(f)))));
 const scene=uiNode(page,'HomeSocial',0,0,720,1280);
 const wallet=peanutWallet(scene,art.get('header')!,frames[4],157,561);
 wallet.amount.string=String(parse(sys.localStorage.getItem(mergeSaveKey),Date.now()).peanuts);
 const calendar=artwork(scene,'WallCalendar',frames[0],55,441,111,132);
 const mailbox=artwork(scene,'RoomMailbox',frames[1],262,-266,129,169);
 const badge=plate(mailbox,'UnreadBadge',art.get('primary')!,40,61,49,39);
 const unread=label(badge,'',0,0,45,36,23,'#FFFFFF');
 const knock=plate(scene,'DoorKnock',art.get('sheet')!,244,-115,190,68);
 label(knock,'叩叩！开门',0,0,178,58,25,'#734829').isBold=true;
 const sound=new KitchenSound();
 let knockEcho:ReturnType<typeof setTimeout>|undefined;
 let data=readSocial(sys.localStorage.getItem(socialKey));
 let layer:Node|null=null,typing:ReturnType<typeof setInterval>|undefined;
 let view='',month=0,selected=1,mailPage=0;
 let hidden:Node[]=[];
 let deferredGifts:Received[]=[];
 function save(next:Social){if(next===data)return;sys.localStorage.setItem(socialKey,JSON.stringify(next));data=next;}
 function close(){
  if(typing!==undefined)clearInterval(typing);typing=undefined;
  if(layer){layer.removeFromParent();layer.destroy();layer=null;}view='';
  for(const n of hidden)if(n.isValid)n.active=true;hidden=[];
 }
 function control(parent:Node,id:string,title:string,x:number,y:number,w:number,act:()=>void){
  const n=plate(parent,id,art.get('primary')!,x,y,w,58);label(n,title,0,0,w-8,52,25,'#FFFFFF').isBold=true;hit(n,act);return n;
 }
 function modal(id:string,title:string,height:number,closable=true){
  close();view=id;layer=uiNode(page,'HomeModal-'+id,0,0,720,1280);layer.addComponent(BlockInputEvents);
  const shade=layer.addComponent(Graphics);shade.fillColor=new Color(46,32,21,145);shade.rect(-360,-640,720,1280);shade.fill();
  const panel=plate(layer,'Paper',art.get('sheet')!,0,0,646,height);
  label(panel,title,0,height/2-62,490,70,36,'#56351F').isBold=true;
  panel.setScale(.94,.94,1);tween(panel).to(.16,{scale:Vec3.ONE},{easing:'quadOut'}).start();
  if(closable)hit(artwork(panel,'SocialClose',art.get('close')!,267,height/2-57,54,54),close);return panel;
 }
 function account(){return parse(sys.localStorage.getItem(mergeSaveKey),Date.now());}
 function runWeek(action:string,arg=0){
  try{
   const accountState=account(),t=readHomeTime();
   const result=weekAction(accountState.week??newWeek(),accountState.peanuts,t.day,Math.floor(t.minute/60),action,arg);
   sys.localStorage.setItem(mergeSaveKey,JSON.stringify({...accountState,week:result.week,peanuts:result.peanuts}));
   const before=accountState.week?.bag??{};
   const gifts=Object.entries(result.week.bag).map(([name,total])=>({name,amount:total-(before[name]??0),icon:bagFrame(name)})).filter(x=>x.amount>0);
   if(result.peanuts>accountState.peanuts)gifts.push({name:'花生',amount:result.peanuts-accountState.peanuts,icon:frames[4]});
   // Let the action finish replacing its own panel before presenting the receipt above it.
   if(action==='story'||action==='call')deferredGifts=gifts;
   else if(gifts.length)Promise.resolve().then(()=>{if(page.isValid)showReceived(page,gifts,art.get('sheet')!,art.get('header')!,art.get('primary')!);});
   wallet.amount.string=String(result.peanuts);return result.message;
  }catch(e){return e instanceof Error?e.message:String(e);}
 }
 const face=(id:number)=>frames[[2,3,6,7,8][id]];
 function icon(parent:Node,key:string,x:number,y:number,size:number){
  return artwork(parent,key,frames[paths.indexOf(key)],x,y,size,size);
 }
 function priceAction(p:Node,id:string,verb:string,count:string,y:number,action:()=>void){
  const n=plate(p,id,art.get('primary')!,0,y,272,60);
  label(n,verb,-48,0,128,48,25,'#FFFFFF').isBold=true;
  icon(n,'merge/peanut',39,0,30);label(n,count,83,0,54,45,24,'#FFFFFF');hit(n,action);
 }
 function bagFrame(name:string){
  const index=inventory.indexOf(name);
  return frames[paths.indexOf(index>=0?'home/social/item-'+index:good(name)?.icon??(name==='开业面团'?'merge/bread2':name==='开业莓片'?'merge/berry2':'merge/basket'))];
 }
 function itemIcon(p:Node,name:string,x:number,y:number,size:number){return artwork(p,name,bagFrame(name),x,y,size,size);
 }
 function mealIcon(day:number){return 'home/social/meal-'+Math.min(7,day);}
 function perform(action:'buy'|'cook'|'eat'|'medicine'|'stock'){
  const a=account(),w=a.week??newWeek(),day=readHomeTime().day;
  const cost=action==='buy'?chapter(day).cost:action==='medicine'?3:action==='stock'?6:0;
  if(a.peanuts<cost){notify('还差 '+(cost-a.peanuts)+' 花生');return;}
  const dish=mealIcon(w.plated??day);
  const p=modal('MealAction',({buy:'买菜',cook:'下锅',eat:'开饭',medicine:'服药休息',stock:'准备干粮'})[action],650,false);
  const cooking=action==='cook',eating=action==='eat';
  const station=icon(p,cooking?'home/social/pot':eating||action==='medicine'?'round-hud/joy':'merge/basket',0,-25,185);
  const status=label(p,'',0,-200,510,58,27);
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
   toss('merge/peanut',-157,114);sound.play('pickup2');
   tween(p).delay(.48).call(()=>{if(action==='stock')toss('home/social/item-15',130,110);else hop();}).delay(.47).call(commit).start();
  }
  function commit(){const msg=runWeek(action);kitchen();notify(msg);}
 }
 function kitchen(message=''){
  const t=readHomeTime(),a=account(),w=a.week??newWeek(),c=chapter(w.plated??t.day),p=modal('Market','今天的厨房',800);
  icon(p,w.plated||w.dinner===t.day?mealIcon(w.plated??t.day):'home/social/pot',0,214,134);
  label(p,c.meal,0,114,500,60,33);if(message||w.dinner===t.day)label(p,message||'今天已用餐',0,47,535,62,23);
  if(w.dinner!==t.day){
   if(w.plated)control(p,'EatMeal','开饭',0,-25,272,()=>perform('eat'));
   else if(w.groceries)control(p,'MakeMeal','做饭',0,-25,272,()=>perform('cook'));
   else priceAction(p,'MakeMeal','买菜',String(c.cost),-25,()=>perform('buy'));
  }
  if(w.choices.length===3&&!w.cured)priceAction(p,'BuyMedicine','买药','3',-118,()=>perform('medicine'));
  if(w.choices.length>=5&&!w.stock)priceAction(p,'FundPantry','备货','6',-203,()=>perform('stock'));
 }
 function finishConversation(next:()=>void){
  const gifts=deferredGifts;deferredGifts=[];next();
  if(gifts.length)showReceived(page,gifts,art.get('sheet')!,art.get('header')!,art.get('primary')!);
 }
 type Answer={text:string;pick:()=>void};
 function avg(id:string,npc:number,speaker:'npc'|'me'|'narrator',line:string,next:()=>void,options:{answers?:Answer[];skip?:()=>void;target?:string}={}){
  close();view=id;
  hidden=page.children.filter(n=>n.active&&!['HomeRoom','Furniture','Background'].includes(n.name));
  for(const n of hidden)n.active=false;
  layer=uiNode(page,'HomeModal-'+id,0,0,720,1280);layer.addComponent(BlockInputEvents);
  for(const [side,frame] of [['me',frames[5]],['npc',face(npc)]] as const){
   const actor=artwork(layer,side,frame,side==='me'?-185:185,-132,295,328);
   actor.getComponent(Sprite)!.color=speaker===side?Color.WHITE:new Color(185,175,168);
  }
  const box=plate(layer,'Dialogue',art.get('sheet')!,0,-443,685,312);
  const name=speaker==='me'?'我':speaker==='npc'?cast[npc][0]:'旁白';
  const tag=plate(box,'SpeakerName',art.get('header')!,speaker==='npc'?205:-205,144,178,58);
  label(tag,name,0,0,152,50,26).isBold=true;
  const words=label(box,'',0,4,584,175,29);words.node.name='StorySpeech';words.horizontalAlign=Label.HorizontalAlign.LEFT;
  const arrow=label(box,'▾',273,-105,50,40,24);arrow.node.name=options.target??'Advance';
  let pos=0,done=false;
  function reveal(){if(done)return;done=true;clearInterval(typing);typing=undefined;words.string=line;
   if(options.answers){arrow.node.active=false;options.answers.forEach((a,i)=>control(layer!,'StoryChoice'+i,a.text,0,108-i*72,475,a.pick));}
  }
  function advance(){if(!done){reveal();return;}if(!options.answers)next();}
  typing=setInterval(()=>{words.string=line.slice(0,++pos);if(pos>=line.length)reveal();},35);
  hit(box,advance);
  if(options.skip)control(layer,'SkipDialogue','跳过',262,565,129,options.skip);
 }
 function story(){
  const w=account().week??newWeek(),i=w.choices.length,c=chapter(i+1);
  const opening=[
   ['末班船刚离岸。候船室里还留着两只碗，一只干净，一只倒扣在炉边。','我以为这里早就关了。是谁一直在洗碗？'],
   ['昨晚漏雨，我拿三个锅接。天亮一看，中间那只锅还是空的。','那里以前挂着什么？墙上还留着一圈烟印。'],
   ['戴上耳机。这是末班船停航那天的码头。到这里，我每次都会按暂停。','你在等录音里的人亲自决定？'],
   ['你的手一直搁在炉沿上。先坐下。锅我看着，不会扑。','原来我一直在等别人告诉我，今天可以歇一会儿。'],
   ['你看这两张试灯图。一张是在船头画的，一张是在台阶底下画的。','站在厨房窗前，我居然以为这两处都够亮。'],
   ['昨晚我走回来两次。一次看炉火，一次看窗。其实我是不知道钥匙该给谁。','那就把关门这件小事，也写进约定里。'],
   ['麦克风已经开了。奇怪，今天大家进门都没说话，却没有一把椅子空着。','别急着关。你听，有人在给迟到的人留饭。']
  ][i];
  const echo=i===4?(w.choices[1]===0?'砚舟把雨帽下面的灯绳拉出来。':'砚舟从外套里取出了那截灯绳。'):i===6?(w.choices[5]===0?'今晚第一对轮班的人已经来了。':'第一张预约卡上写着两个人的名字。'):'';
  const lines=[echo+opening[0],opening[1],c.text];
  function choose(j:number){
   const result=runWeek('story',j);
   const end=()=>finishConversation(close);
   avg('StoryResult',c.who,'narrator',result,end,{skip:end,target:'StoryDone'});
  }
  function line(at:number){
   const answers=at===2?c.choices.map((text,j)=>({text,pick:()=>choose(j)})):undefined;
   avg('Story',c.who,at===1?'me':'npc',lines[at],()=>line(at+1),{answers,target:'StoryNext'});
  }
  line(0);
 }

 function phone(){
  const w=account().week??newWeek(),p=modal('Phone','渡口电话簿',870);
  cast.forEach((person,i)=>{
   const y=255-i*112;
   artwork(p,'Contact'+i,face(i),-223,y,81,89);
   label(p,person[0]+' · '+person[1],-30,y+14,286,43,25);
   label(p,'♥ '+(w.bond[i]||0),-30,y-27,278,37,20);
   const dial=icon(p,'home/social/telephone',195,y,67);dial.name='Dial'+i;hit(dial,()=>{
    const call=modal('Dialing',person[0],540);const handset=icon(call,'home/social/telephone',0,30,120);label(call,'呼叫中…',0,-112,300,50,25);
    sound.play('bubble');tween(handset).repeat(2,tween().to(.1,{angle:8}).to(.1,{angle:-7})).call(()=>{
     const msg=runWeek('call',i),end=()=>finishConversation(phone);
     avg('Call',i,msg.startsWith(person[0]+'正在')?'narrator':'npc',msg,end,{skip:end,target:'BackPhone'});
    }).start();
   });
  });
 }
 function bag(index=0){
  const w=account().week??newWeek(),p=modal('Bag','随身背包',836);
  const items=Object.entries(w.bag).filter(([,n])=>n>0);
  if(!items.length){icon(p,'home/social/bag',0,40,130);label(p,'背包是空的',0,-70,480,54,25);}
  items.slice(index*16,index*16+16).forEach(([k,n],i)=>{const x=(i%4-1.5)*146,y=258-Math.floor(i/4)*117;
   const obj=itemIcon(p,k,x,y,72);
   hit(obj,()=>{const q=modal('BagItem',k,540);const img=itemIcon(q,k,0,47,155);img.setScale(.76,.76,1);tween(img).to(.22,{scale:Vec3.ONE},{easing:'backOut'}).start();
    const set=collections.find(s=>s.items.includes(k));label(q,set?'征集 · '+set.name:'持有 ×'+n,0,-70,485,64,26);control(q,'BagBack','返回背包',0,-169,212,()=>bag(index));});
   label(p,k+(n>1?' ×'+n:''),x,y-53,143,38,20);});
  if(index>0)control(p,'BagPrevious','上一页',-120,-307,178,()=>bag(index-1));
  if((index+1)*16<items.length)control(p,'BagNext','下一页',120,-307,178,()=>bag(index+1));
 }
 function archive(message=''){
  const w=account().week??newWeek(),p=modal('Archive','渡口藏品征集',826);
  collections.forEach((set,i)=>{
   const y=229-i*225;
   label(p,set.name,0,y,515,56,31);set.items.forEach((k,j)=>{const x=(j-1)*133,n=itemIcon(p,k,x,y-65,62);n.getComponent(Sprite)!.grayscale=!(w.sets.includes(set.name)||w.bag[k]);label(p,k,x,y-108,128,30,18);});
   if(!w.sets.includes(set.name))priceAction(p,'Donate'+i,'上交','+'+set.pay,y-162,()=>{const msg=runWeek('donate',i);archive();notify(msg);if(account().week?.sets.includes(set.name))sound.play('unlock');});
   else label(p,'已归档',0,y-162,230,45,22);
  });
  label(p,message,0,-225,530,65,23);
 }
 const entries=[['WeekPhone','telephone','电话',phone],['WeekBag','bag','背包',bag]] as const;
 entries.forEach(([id,key,title,act],i)=>{
  const n=plate(scene,id,art.get('sheet')!,124+i*109,-437,96,100);
  icon(n,'home/social/'+key,0,13,61);label(n,title,0,-31,86,30,20);hit(n,act);
 });
 const need=plate(scene,'HamsterNeed',art.get('sheet')!,0,0,99,90);
 const hungerIcon=icon(need,'home/social/pot',0,11,54);
 tween(hungerIcon).repeatForever(tween().to(.72,{scale:new Vec3(1.08,1.08,1)}).to(.72,{scale:Vec3.ONE})).start();
 const reason=label(need,'饿了',0,-26,94,29,18);
 hit(need,()=>kitchen());
 const feet=page.getChildByName('HamsterPosition')!;
 function follow(){need.setPosition(feet.position.x+45,feet.position.y+220);}
 follow();director.on(Director.EVENT_BEFORE_DRAW,follow);
 let lastRaw:string|null|undefined,life=newWeek();
 function events(day:number){return [day<=7?chapter(day).weather+' · '+chapter(day).title:'',appointment(day)?'10:00　'+neighbors[neighbor(day)].name+'来访':'',postDay(day)?'邻居来信':''].filter(Boolean);}
 function showCalendar(){
  const today=readHomeTime().day,p=modal('Calendar','家园日历',801);
  const seasons=['春','夏','秋','冬'];
  label(p,'第'+(Math.floor(month/4)+1)+'年 · '+seasons[month%4]+'月',0,257,368,64,31,'#6B462D').isBold=true;
  if(month>0)control(p,'PrevMonth','‹',-239,257,65,()=>{month--;selected=month*28+1;showCalendar();});
  control(p,'NextMonth','›',239,257,65,()=>{month++;selected=month*28+1;showCalendar();});
  Array.from('一二三四五六日').forEach((v,i)=>label(p,v,(i-3)*84,184,75,40,22,'#88664E'));
  for(let i=0;i<28;i++){
   const day=month*28+i+1,n=plate(p,'Date-'+day,art.get(day===selected?'primary':'sheet')!,(i%7-3)*84,125-Math.floor(i/7)*83,79,77);
   const ink=day===selected?'#FFFFFF':'#62452F';label(n,String(i+1),0,11,70,40,26,ink).isBold=true;
   if(day===today)label(n,'今天',0,-19,70,25,17,ink);
   else icon(n,appointment(day)?'merge/'+neighbor(day):'home/social/mailbox',0,-17,28);
   hit(n,()=>{selected=day;showCalendar();});
  }
  label(p,'第'+selected+'天'+(selected===today?' · 今天':''),0,-225,545,56,27,'#62452F').isBold=true;
  label(p,events(selected).join('    ·    '),0,-282,571,72,23,'#62452F');
  if(selected===today&&life.choices.length<7&&life.choices.length<today)label(p,storyNeed(life,today),0,-353,570,45,21);
 }
 function showLetter(letter:Letter){
  sound.play('bubble');
  save({...data,letters:data.letters.map(x=>x===letter?{...x,read:true}:x)});
  const npc=neighbors[letter.npc],miss=letter.kind==='missed';
  const p=modal('Letter',miss?'今天来过你家':npc.subject,690);
  artwork(p,'SenderPortrait',frames[letter.npc==='rabbit'?2:3],-205,135,94,103);
  label(p,npc.name+'　·　第'+letter.day+'天',40,130,355,58,26,'#78543A');
  const body=miss?'我今天来敲了敲门，你是不是不在家呀？我'+npc.purpose+'。等你有空再碰面！':npc.note;
  label(p,body,0,6,512,172,29,'#62452F');
  if(miss&&!(data.offers??[data.offerDay]).includes(letter.day))control(p,'AcceptLetter','记下委托',0,-151,230,()=>{save(rememberRequest(data,letter.day));showLetter(letter);});
  else if(miss)label(p,'已记下这次来意',0,-151,390,52,24,'#626F52');
  control(p,'BackToMail','返回信箱',0,-255,214,showInbox);
 }
 function showInbox(){
  const p=modal('Mailbox','我的信箱',818),count=data.letters.length;
  mailPage=Math.min(mailPage,Math.max(0,Math.ceil(count/5)-1));
  data.letters.slice(mailPage*5,mailPage*5+5).forEach((m,i)=>{
   const npc=neighbors[m.npc],n=plate(p,'Letter-'+i,art.get('sheet')!,0,224-i*105,549,94);
   artwork(n,'Sender',frames[m.npc==='rabbit'?2:3],-217,0,65,69);
   label(n,m.kind==='missed'?'今天来过你家':npc.subject,-12,16,310,42,25,'#56351F').isBold=!m.read;
   label(n,npc.name+' · 第'+m.day+'天',-12,-21,310,34,20,'#876246');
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
  const t=readHomeTime(),prev=data;save(socialSchedule(data,t.day,t.minute,Date.now()));
  if(prev.letters!==data.letters&&data.letters.length>prev.letters.length&&scene.activeInHierarchy){
   tween(mailbox).to(.1,{angle:4}).to(.14,{angle:-3}).to(.1,{angle:0}).start();sound.play('bubble');
  }
  badge.active=data.letters.some(x=>!x.read);unread.string=String(data.letters.filter(x=>!x.read).length);
  const arriving=data.visit?.line===-1&&(!knock.active||prev.visit?.day!==data.visit.day);
  knock.active=data.visit?.line===-1;
  if(arriving&&scene.activeInHierarchy){
   sound.play('step');clearTimeout(knockEcho);knockEcho=setTimeout(()=>{if(knock.activeInHierarchy)sound.play('step');},190);
  }
  if(view==='Mailbox'&&prev.letters!==data.letters)showInbox();
  if(view==='Calendar'&&lastDay!==t.day)showCalendar();
  lastDay=t.day;
  const raw=sys.localStorage.getItem(mergeSaveKey);
  if(raw!==lastRaw){life=parse(raw,Date.now()).week??newWeek();lastRaw=raw;}
  const next=life.choices.length+1;
  const hungry=life.dinner!==t.day,ill=next===4&&next<=t.day&&!life.cured,stock=next===6&&next<=t.day&&!life.stock;
  need.active=hungry||ill||stock;reason.string=hungry?(life.plated?'开饭':'饿了'):ill?'发热':'备货';
  if(!view&&scene.activeInHierarchy&&!storyNeed(life,t.day)
    &&!page.getComponentsInChildren(BlockInputEvents).some(c=>c.enabledInHierarchy)
    &&!page.parent?.parent?.getChildByName('Overlays')?.children.some(n=>n.activeInHierarchy&&n.getComponent(BlockInputEvents))){
   story();
  }
 }
 let lastDay=0;
 hit(calendar,()=>{selected=readHomeTime().day;month=Math.floor((selected-1)/28);showCalendar();});
 hit(mailbox,()=>{mailPage=0;showInbox();});
 hit(knock,()=>{tick();if(data.visit?.line!==-1)return;save({...data,visit:{...data.visit,line:0}});knock.active=false;dialogue();});
 tick();if(data.visit&&data.visit.line>=0)dialogue();
 return {scene,tick,archive,dispose:()=>{director.off(Director.EVENT_BEFORE_DRAW,follow);close();clearTimeout(knockEcho);sound.dispose();}};
}
