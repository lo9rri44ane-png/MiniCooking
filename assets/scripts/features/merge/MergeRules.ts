import {cast,validWeek,type Week} from '../kitchen/FirstWeek';
import {recordPractice} from '../kitchen/RiverLifeRules';
export const kinds=['oven','bread','basket','berry','steamer','rice'] as const;
export type Kind=typeof kinds[number];
export type Item={kind:Kind;tier:number;uses?:number;until?:number};
export type Cell={item:Item|null;ice:boolean;unlock:number};
export type LunchOrder={day:number;guest:number;rice:number;side:'bread'|'berry';sideTier:number};
export type SteamBook={tools:1|2;deliveries:number;lastDay:number;order?:LunchOrder};
export const lunchParcel='街坊饭包';
export type State={
 task?:{day:number;item:Item;pay:number};lastTaskDay?:number;givenTasks?:number[];lastTaskLevel?:number;
 menuLead?:'bread'|'berry';menuRice?:true;steam?:SteamBook;
 week?:Week;claims?:string[];version:1;cells:Cell[];level:number;done:number[];peanuts:number;energy:number;energyAt:number;
 pending:'reward'|'level'|null;discovered:Record<Kind,number>;
};
export const ENERGY_CAP=100,ENERGY_INTERVAL=120000;
export const isTool=(k:Kind)=>k==='oven'||k==='basket'||k==='steamer';
export const maxTier=(k:Kind)=>isTool(k)?2:5;
export const reward=(level:number)=>({energy:10,peanuts:level*2});
const same=(a:Item,b:Item)=>a.kind===b.kind&&a.tier===b.tier;
const integer=(n:unknown,min=0)=>Number.isSafeInteger(n)&&(n as number)>=min;
export const TOOL_REST=30*60*1000,REFILL_PRICE=5;
export const capacity=(i:Item)=>i.tier===1?8:12;
export function remaining(i:Item,now:number){return i.until===undefined?capacity(i)-(i.uses??0):now>=i.until?capacity(i):0;}
export const sourceKind=(food:Kind):Kind=>food==='bread'?'oven':food==='rice'?'steamer':'basket';
export const outputKind=(tool:Kind):Kind=>tool==='oven'?'bread':tool==='steamer'?'rice':'berry';
export function secondTierChance(tool:Item,raining:boolean){
 return (tool.tier===2?.2:0)+(raining&&tool.kind==='basket'?.2:0);
}
const validItem=(i:Item)=>!!i&&kinds.includes(i.kind)&&integer(i.tier,1)&&i.tier<=maxTier(i.kind)
 &&(i.uses===undefined||(isTool(i.kind)&&integer(i.uses)&&i.uses<capacity(i)))
 &&(i.until===undefined||(isTool(i.kind)&&integer(i.until,1)&&i.uses===undefined));
export function refill(s:State,slot:number,now:number){
 check(s,slot);const c=s.cells[slot],i=c.item;
 if(c.ice||!i||!isTool(i.kind)||remaining(i,now)>0)throw Error('工具当前无需加速');
 if(s.peanuts<REFILL_PRICE)throw Error('花生不足');
 const next=edit(s);place(next,slot,{kind:i.kind,tier:i.tier});next.peanuts-=REFILL_PRICE;return next;
}
const open=(s:State,c:Cell)=>c.unlock<=s.level;
const outer=[0,1,2,3,4,5,6,7,10,11,12,13,42,43,44,45,48,49,50,51,52,53,54,55];
function unlock(i:number){const j=outer.indexOf(i);return j<0?1:2+(j%4);}
export function initial(now:number):State{
 const cells:Cell[]=Array.from({length:56},(_,i)=>({item:null,ice:false,unlock:unlock(i)}));
 function put(i:number,kind:Kind,tier:number,ice=false){cells[i]={...cells[i],item:{kind,tier},ice};}
 put(22,'bread',1);put(23,'bread',1,true);put(24,'oven',1);put(25,'oven',1,true);
 put(31,'basket',1);put(32,'basket',1,true);put(30,'berry',1);put(36,'berry',1,true);
 for(let i=0;i<outer.length;i+=2)put(outer[i],i%4?'berry':'bread',1+i%3,true);
 return {version:1,cells,level:1,done:[],energy:100,peanuts:0,energyAt:now,pending:null,discovered:{bread:1,berry:1,oven:1,basket:1,steamer:0,rice:0}};
}
export function regen(s:State,now:number):State{
 if(s.energy>=ENERGY_CAP||now<=s.energyAt)return s;
 const steps=Math.floor((now-s.energyAt)/ENERGY_INTERVAL);
 if(!steps)return s;
 const energy=Math.min(ENERGY_CAP,s.energy+steps);
 return {...s,energy,energyAt:energy===ENERGY_CAP?now:s.energyAt+steps*ENERGY_INTERVAL};
}
const foodPrice=[2,4,9,19,40];
export function orders(menu:number|Pick<State,'level'|'menuLead'|'menuRice'>):{needs:Item[];pay:number}[]{
 const level=typeof menu==='number'?menu:menu.level;
 const berriesFirst=typeof menu==='object'&&menu.menuLead==='berry';
 const a=(tier:number,kind:Kind='bread'):Item=>({tier,kind});
 const b=(tier:number)=>a(tier,'berry');
 const batches:Item[][][]=[
  [[a(1)],[a(2)]],[[a(2)],[b(2)],[a(3)]],[[a(2)],[b(2)],[a(3)],[a(3),b(3)]],
  [[a(2)],[b(2)],[a(3)],[b(3),a(3)],[a(4)]],
  [[a(2)],[b(2)],[a(3)],[a(3),b(3)],[a(4)],[b(4),a(3)]]
 ];
 const batch=batches[Math.min(level,5)-1].slice();
 if(level>5){
  const extras=Math.min(6,level-5);
  for(let i=0;i<extras;i++)batch.push([a(Math.min(5,3+Math.floor(i/2)),(level+i)%2?'bread':'berry'),b(2+i%2)]);
 }
 return batch.map((items,index)=>{
  const needs=items.map((i,j)=>{
   if(typeof menu==='object'&&menu.menuRice&&index===Math.floor(batch.length/2)&&j===0)return {...i,kind:'rice' as const};
   return berriesFirst?{kind:(i.kind==='bread'?'berry':'bread') as Kind,tier:i.tier}:i;
  });
  return {needs,pay:needs.reduce((sum,it)=>sum+foodPrice[it.tier-1],0)};
 });
}
export function activeOrders(s:State){return orders(s).map((_,i)=>i).filter(i=>!s.done.includes(i)).slice(0,2);}
function check(s:State,i:number){if(s.pending)throw Error('请先完成等级结算');if(!integer(i)||!s.cells[i]||!open(s,s.cells[i]))throw Error('料理等级不足');}
function place(s:State,i:number,item:Item|null,ice=false){s.cells[i]={...s.cells[i],item,ice};if(item&&!ice)s.discovered[item.kind]=Math.max(s.discovered[item.kind],item.tier);}
function edit(s:State){return {...s,cells:s.cells.slice(),discovered:{...s.discovered}};}
function nearestEmpty(s:State,index:number){
 const distance=(i:number)=>Math.abs(i%7-index%7)+Math.abs(Math.floor(i/7)-Math.floor(index/7));
 return s.cells.map((_,i)=>i).filter(i=>open(s,s.cells[i])&&!s.cells[i].ice&&!s.cells[i].item).sort((a,b)=>distance(a)-distance(b))[0];
}
export function move(s:State,from:number,to:number){
 check(s,from);check(s,to);
 const a=s.cells[from],b=s.cells[to];
 if(!a.item||a.ice||from===to)throw Error('请选择可移动的棋子');
 const merge=b.item&&same(a.item,b.item)&&a.item.tier<maxTier(a.item.kind);
 if(b.ice&&!merge)throw Error('拖入同种同级棋子可以破冰');
 const next=edit(s);
 place(next,from,merge?null:b.item);
 place(next,to,merge?{kind:a.item.kind,tier:a.item.tier+1}:a.item);
 return next;
}
export function produce(s:State,index:number,now:number,random:number,raining=false){
 check(s,index);s=regen(s,now);const c=s.cells[index],tool=c.item;
 if(c.ice||!tool||!isTool(tool.kind))throw Error('需要可用的生产工具');
 const left=remaining(tool,now);if(!left)throw Error('工具正在冷却');
 if(s.energy<=0)throw Error('生产体力不足');
 const target=nearestEmpty(s,index);
 if(target===undefined)throw Error('棋盘已满，请先合并或整理');
 const next=edit(s);place(next,target,{kind:outputKind(tool.kind),tier:random<secondTierChance(tool,raining)?2:1});
 place(next,index,left===1?{kind:tool.kind,tier:tool.tier,until:now+TOOL_REST}:{kind:tool.kind,tier:tool.tier,uses:capacity(tool)-left+1});
 next.energy--;if(s.energy>=ENERGY_CAP)next.energyAt=now;return next;
}
export function orderStock(s:State,needs:Item[]){
 const stock:{item:Item;required:number;slots:number[]}[]=[];
 for(const item of needs){
  const existing=stock.find(row=>same(row.item,item));
  if(existing){existing.required++;continue;}
  const slots:number[]=[];
  s.cells.forEach((c,i)=>{if(open(s,c)&&!c.ice&&c.item&&same(c.item,item))slots.push(i);});
  stock.push({item,required:1,slots});
 }
 return stock;
}
function ingredients(s:State,i:number):number[]|null{
 if(s.pending||!activeOrders(s).includes(i))return null;
 const stock=orderStock(s,orders(s)[i].needs);
 return stock.every(row=>row.slots.length>=row.required)?stock.flatMap(row=>row.slots.slice(0,row.required)):null;
}
export function ready(s:State,i:number){return ingredients(s,i)!==null;}
export function deliver(s:State,i:number):State{
 const used=ingredients(s,i);if(!used)throw Error('订单材料不足或尚未就绪');
 const next=edit(s);for(const j of used)place(next,j,null);
 const batch=orders(s);next.peanuts+=batch[i].pay;next.done=[...s.done,i];
 if(next.done.length===batch.length)next.pending='reward';return next;
}
export function claim(s:State,now=s.energyAt,raining=false):State{
 if(s.pending!=='reward')throw Error('当前没有待领奖励');
 s=regen(s,now);
 const r=reward(s.level),level=s.level+1;
 const next:State={...s,energy:s.energy+r.energy,peanuts:s.peanuts+r.peanuts,level,done:[],pending:'level'};
 if(level>=6)next.menuLead=raining||level%2===0?'berry':'bread';
 if(s.steam&&s.discovered.rice>=2)next.menuRice=true;
 return next;
}
export function acknowledge(s:State):State{
 if(s.pending!=='level')throw Error('没有待确认的新等级');return {...s,pending:null};
}
export function sell(s:State,i:number):State{
 check(s,i);const c=s.cells[i];if(c.ice||!c.item||isTool(c.item.kind))throw Error('只能出售可移动的食物');
 const next=edit(s);place(next,i,null);next.peanuts+=2**(c.item.tier-1);return next;
}
// Social requests have their own slot. A completed order batch opens the first one.
export function offerTask(s:State,day:number,kind:'berry'|'bread'):State{
 if(!day||s.task||s.pending||s.level<2||(s.givenTasks??[s.lastTaskDay]).includes(day)||s.level<(s.lastTaskLevel??0)+2)return s;
 const tool=sourceKind(kind);
 if(!s.cells.some(c=>open(s,c)&&!c.ice&&c.item?.kind===tool))return s;
 const tier=Math.min(s.discovered[kind],3,1+Math.floor((s.level-2)/2));
 return {...s,task:{day,item:{kind,tier},pay:[3,6,12][tier-1]}};
}
export function taskSlot(s:State){
 const item=s.task?.item;
 return item&&!s.pending?s.cells.findIndex(c=>open(s,c)&&!c.ice&&c.item&&same(c.item,item)):-1;
}

export type OrderId=number|'neighbor'|'lunch';
export type BoardStep={action:'merge';from:number;to:number}|{action:'produce'|'rest'|'sell';slot:number}
 |{action:'deliver';order:OrderId}|{action:'energy'|'lunchNote'};

// Ice can receive a matching piece, even when it is the last usable space on the board.
function mergePair(s:State,kind:Kind,tier:number,reserved:Set<number>):BoardStep|null{
 let from=-1,other=-1,ice=-1;
 s.cells.forEach((cell,slot)=>{
  if(!open(s,cell)||reserved.has(slot)||cell.item?.kind!==kind||cell.item.tier!==tier)return;
  if(cell.ice){if(ice<0)ice=slot;}
  else if(from<0)from=slot;
  else if(other<0)other=slot;
 });
 const to=ice>=0?ice:other;
 return from>=0&&to>=0?{action:'merge',from,to}:null;
}
export function nextStep(s:State,now:number,focus?:OrderId):BoardStep|null{
 if(s.pending)return null;
 if(focus==='lunch'&&s.steam&&!s.steam.order&&s.discovered.rice>=2)return {action:'lunchNote'};
 const batch=orders(s);
 const ids:OrderId[]=activeOrders(s);
 if(s.task)ids.push('neighbor');
 if(focus==='lunch'&&s.steam&&(!s.week?.bag[lunchParcel])&&(s.steam.order||s.discovered.rice<2))ids.push('lunch');
 const needs=(id:OrderId)=>id==='lunch'?lunchNeeds(s.steam?.order):id==='neighbor'?[s.task!.item]:batch[id].needs;
 const complete=ids.find(id=>id==='lunch'?orderStock(s,needs(id)).every(row=>row.slots.length>=row.required):id==='neighbor'?taskSlot(s)>=0:ready(s,id));
 let target=focus!==undefined&&ids.includes(focus)?focus:undefined;
 if(target===undefined&&s.level===1)target=ids.find(id=>typeof id==='number'&&!ready(s,id));
 target??=complete??(s.task?'neighbor':ids[0]);
 if(target===undefined)return null;
 const stock=orderStock(s,needs(target)),missing=stock.find(row=>row.slots.length<row.required);
 if(!missing)return {action:'deliver',order:target};
 const {kind,tier}=missing.item;
 const reserved=new Set(stock.flatMap(row=>row.slots.slice(0,row.required)));
 for(let t=tier-1;t>=1;t--){
  const pair=mergePair(s,kind,t,reserved);
  if(pair)return pair;
 }
 if(s.cells.every(c=>!open(s,c)||c.item)){
  if(complete!==undefined)return {action:'deliver',order:complete};
  const any=new Set<number>();
  for(const k of kinds)for(let t=1;t<maxTier(k);t++){
   const pair=mergePair(s,k,t,any);
   if(pair)return pair;
  }
  // Free a space using spare, lower-value food first. Tools and ice cannot be sold.
  const foods=s.cells.map((c,slot)=>({c,slot})).filter(({c})=>open(s,c)&&!c.ice&&c.item&&!isTool(c.item.kind));
  foods.sort((a,b)=>Number(reserved.has(a.slot))-Number(reserved.has(b.slot))||a.c.item!.tier-b.c.item!.tier);
  return foods.length?{action:'sell',slot:foods[0].slot}:null;
 }
 if(s.energy<=0)return complete===undefined?{action:'energy'}:{action:'deliver',order:complete};
 const tools=s.cells.map((c,slot)=>({c,slot})).filter(({c})=>open(s,c)&&!c.ice&&c.item?.kind===sourceKind(kind));
 const usable=tools.filter(({c})=>remaining(c.item!,now)>0).sort((a,b)=>b.c.item!.tier-a.c.item!.tier);
 if(usable.length)return {action:'produce',slot:usable[0].slot};
 if(complete!==undefined)return {action:'deliver',order:complete};
 const upgrade=mergePair(s,sourceKind(kind),1,new Set());
 if(upgrade)return upgrade;
 tools.sort((a,b)=>(a.c.item!.until??0)-(b.c.item!.until??0));
 return tools.length?{action:'rest',slot:tools[0].slot}:null;
}
export function giveTask(s:State){
 const slot=taskSlot(s);
 if(!s.task||slot<0)throw Error('委托食材尚未备齐');
 const n=edit(s);place(n,slot,null);
 n.peanuts+=s.task.pay;n.givenTasks=[...(s.givenTasks??(s.lastTaskDay?[s.lastTaskDay]:[])),s.task.day];n.lastTaskDay=s.task.day;n.lastTaskLevel=s.level;delete n.task;return n;
}
export function steamerGift(s:State):'first'|'second'|null{
 if(s.level<2||!s.week?.choices.length)return null;
 if(!s.steam)return 'first';
 return s.steam.tools===1&&s.steam.deliveries>0?'second':null;
}
export function receiveSteamer(s:State){
 const gift=steamerGift(s);
 if(!gift||s.pending)throw Error('当前没有待领取的蒸笼');
 const slot=nearestEmpty(s,31);
 if(slot===undefined)throw Error('先腾出一格，蒸笼会替你留着');
 const n=edit(s);place(n,slot,{kind:'steamer',tier:1});
 n.steam=gift==='first'?{tools:1,deliveries:0,lastDay:0}:{...s.steam!,tools:2};
 return n;
}
/** The signed note keeps its recipient, recipe and price until the parcel changes hands. */
export function lunchOffer(s:State,day:number):LunchOrder|null{
 const book=s.steam;
 if(!book||s.pending||!s.week?.choices.length||!integer(day,1))return null;
 if(book.order)return book.order;
 if(book.lastDay>=day||s.discovered.rice<2)return null;
 const guest=[3,0,2,1,4][book.deliveries%5],side=guest===1||guest===2?'bread':'berry';
 return {day,guest,rice:Math.min(5,s.discovered.rice,2+Math.floor((s.level-2)/2)),side,
  sideTier:Math.min(2,s.discovered[side],1+Math.floor((s.level-2)/3))};
}
export function signLunch(s:State,day:number){
 const order=lunchOffer(s,day);
 if(!order||s.steam!.order)throw Error('当前没有可以新接的饭单');
 return {...s,steam:{...s.steam!,order}};
}
export function lunchNeeds(order?:LunchOrder):Item[]{
 return order?[{kind:'rice',tier:order.rice},{kind:order.side,tier:order.sideTier}]:[{kind:'rice',tier:2}];
}
export const lunchPay=(order:LunchOrder)=>foodPrice[order.rice-1]+foodPrice[order.sideTier-1];
export function wrapLunch(s:State){
 const order=s.steam?.order,w=s.week;
 if(!w||s.pending||!order||w.bag[lunchParcel])throw Error('当前没有待打包的街坊饭单');
 const rows=orderStock(s,lunchNeeds(order));
 if(!rows.every(row=>row.slots.length>=row.required))throw Error('先备齐饭单上的主食和配菜');
 const n=edit(s);
 for(const row of rows)for(const i of row.slots.slice(0,row.required))place(n,i,null);
 n.week={...w,bag:{...w.bag,[lunchParcel]:1}};
 return n;
}
export function handLunch(s:State,day:number){
 const book=s.steam,order=book?.order,w=s.week;
 if(!w||s.pending||!book||!order||!w.bag[lunchParcel]||!integer(day,1)||day<order.day||day<=book.lastDay)throw Error('没有待交付的街坊饭包');
 const week:Week={...w,bag:{...w.bag},bond:{...w.bond}};
 if(--week.bag[lunchParcel]===0)delete week.bag[lunchParcel];
 const bond=(week.bond[order.guest]??0)+1;week.bond[order.guest]=bond;
 if(bond===2){const gift=cast[order.guest][3];week.bag[gift]=(week.bag[gift]??0)+1;}
 recordPractice(week,'cook',day);
 return {...s,week,peanuts:s.peanuts+lunchPay(order),
  steam:{tools:book.tools,deliveries:book.deliveries+1,lastDay:day}};
}
function validSteam(s:State){
 const book=s.steam;
 if(!book)return book===undefined&&!s.menuRice&&!s.discovered.steamer&&!s.discovered.rice;
 if(!s.week?.choices.length||s.level<2||!integer(book.deliveries)||!integer(book.lastDay)||
  (book.deliveries===0)!==(book.lastDay===0)||(book.tools!==1&&book.tools!==2)||(book.tools===2&&!book.deliveries)||
  s.discovered.steamer<1||!s.cells.some(c=>open(s,c)&&!c.ice&&c.item?.kind==='steamer'))return false;
 const o=book.order;
 return o===undefined||!!o&&integer(o.day,book.lastDay+1)&&integer(o.guest)&&o.guest<cast.length&&
  integer(o.rice,2)&&o.rice<=s.discovered.rice&&(o.side==='bread'||o.side==='berry')&&integer(o.sideTier,1)&&o.sideTier<=2&&o.sideTier<=s.discovered[o.side];
}
export function parse(raw:string|null|undefined,now:number):State{
 if(raw==null||raw==='')return initial(now);
 let s:State;
 try{
  s=JSON.parse(raw);
  if(s?.discovered&&typeof s.discovered==='object'&&!Array.isArray(s.discovered)){
   s.discovered=Object.assign({rice:0,steamer:0},s.discovered);
  }
  if(!s||s.version!==1||(s.week!==undefined&&!validWeek(s.week))||(s.claims!==undefined&&(!Array.isArray(s.claims)||new Set(s.claims).size!==s.claims.length||!s.claims.every(k=>kinds.some(kind=>Array.from({length:Math.min(maxTier(kind),s.discovered?.[kind]||0)},(_,i)=>kind+'-'+(i+1)).includes(k)))))||!integer(s.level,1)||!integer(s.energy)||!integer(s.energyAt)||!integer(s.peanuts)||
   !Array.isArray(s.cells)||s.cells.length!==56||!s.cells.every((c,i)=>c&&c.unlock===unlock(i)&&typeof c.ice==='boolean'&&(c.item===null?!c.ice:validItem(c.item)))||
   (s.task!==undefined&&(!s.task||!integer(s.task.day,1)||!validItem(s.task.item)||isTool(s.task.item.kind)||!integer(s.task.pay,1)))||
   (s.givenTasks!==undefined&&(!Array.isArray(s.givenTasks)||!s.givenTasks.every(d=>integer(d,1))))||
   (s.lastTaskDay!==undefined&&!integer(s.lastTaskDay,1))||(s.lastTaskLevel!==undefined&&!integer(s.lastTaskLevel,2))||
   (s.menuLead!==undefined&&(s.level<6||!['bread','berry'].includes(s.menuLead)))||
   !Array.isArray(s.done)||new Set(s.done).size!==s.done.length||s.done.some(i=>!integer(i)||i>=orders(s).length)||
   ![null,'reward','level'].includes(s.pending)||(s.pending==='reward')!==(s.done.length===orders(s).length)||
   (s.pending==='level'&&(s.done.length!==0||s.level<2))||
   !kinds.every(k=>integer(s.discovered?.[k],k==='rice'||k==='steamer'?0:1)&&s.discovered[k]<=maxTier(k))||
   (s.menuRice!==undefined&&(s.menuRice!==true||s.level<3))||!validSteam(s)||
   !['oven','basket'].every(k=>s.cells.some(c=>open(s,c)&&!c.ice&&c.item?.kind===k)))throw Error();
 }catch{throw Error('料理台存档损坏，已保留原件');}
 return regen(s,now);
}

export function claimDiscovery(s:State,i:Item){
 const id=i.kind+'-'+i.tier;
 if(!validItem(i)||s.discovered[i.kind]<i.tier||s.claims?.includes(id))throw Error('当前没有可领的发现奖励');
 return {...s,claims:[...(s.claims??[]),id],peanuts:s.peanuts+i.tier};
}

export function packSupper(s:State,slot:number){
 check(s,slot);const c=s.cells[slot],w=s.week;
 if(!w||w.choices.length<4||w.choices.length>=7||c.ice||!c.item||!['bread','berry'].includes(c.item.kind)||c.item.tier!==2)throw Error('开业备餐需要二阶烘焙和二阶草莓各一份');
 const key=c.item.kind==='bread'?'开业面团':'开业莓片';
 if(w.bag[key])throw Error('这份已经备好了');
 const n=edit(s);place(n,slot,null);n.week={...w,bag:{...w.bag,[key]:1}};return n;
}
export function packOpeningRice(s:State,slot:number){
 check(s,slot);const c=s.cells[slot],w=s.week;
 if(!w||w.choices.length<5||w.choices.length>=7||w.stock||w.bag['开业干粮']||c.ice||c.item?.kind!=='rice'||c.item.tier!==3)throw Error('开业备货需要一份竹叶饭包');
 const n=edit(s);place(n,slot,null);n.week={...w,stock:true,bag:{...w.bag,'开业干粮':1}};return n;
}
