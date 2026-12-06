import {validWeek,type Week} from '../kitchen/FirstWeek';
export type Kind='bread'|'berry'|'oven'|'basket';
export type Item={kind:Kind;tier:number;uses?:number;until?:number};
export type Cell={item:Item|null;ice:boolean;unlock:number};
export type State={
 task?:{day:number;item:Item;pay:number};lastTaskDay?:number;givenTasks?:number[];lastTaskLevel?:number;
 week?:Week;claims?:string[];version:1;cells:Cell[];level:number;done:number[];peanuts:number;energy:number;energyAt:number;
 pending:'reward'|'level'|null;discovered:Record<Kind,number>;
};
export const ENERGY_CAP=100,ENERGY_INTERVAL=120000;
const kinds:Kind[]=['bread','berry','oven','basket'];
export const isTool=(k:Kind)=>k==='oven'||k==='basket';
export const maxTier=(k:Kind)=>isTool(k)?2:5;
export const reward=(level:number)=>({energy:10,peanuts:level*2});
const same=(a:Item,b:Item)=>a.kind===b.kind&&a.tier===b.tier;
const integer=(n:unknown,min=0)=>Number.isSafeInteger(n)&&(n as number)>=min;
export const TOOL_REST=30*60*1000,REFILL_PRICE=5;
export const capacity=(i:Item)=>i.tier===1?8:12;
export function remaining(i:Item,now:number){return i.until===undefined?capacity(i)-(i.uses??0):now>=i.until?capacity(i):0;}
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
 return {version:1,cells,level:1,done:[],energy:100,peanuts:0,energyAt:now,pending:null,discovered:{bread:1,berry:1,oven:1,basket:1}};
}
export function regen(s:State,now:number):State{
 if(s.energy>=ENERGY_CAP||now<=s.energyAt)return s;
 const steps=Math.floor((now-s.energyAt)/ENERGY_INTERVAL);
 if(!steps)return s;
 const energy=Math.min(ENERGY_CAP,s.energy+steps);
 return {...s,energy,energyAt:energy===ENERGY_CAP?now:s.energyAt+steps*ENERGY_INTERVAL};
}
export function orders(level:number):{needs:Item[];pay:number}[]{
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
 const price=[2,4,9,19,40];
 return batch.map(needs=>({needs,pay:needs.reduce((sum,it)=>sum+price[it.tier-1],0)}));
}
export function activeOrders(s:State){return orders(s.level).map((_,i)=>i).filter(i=>!s.done.includes(i)).slice(0,2);}
function check(s:State,i:number){if(s.pending)throw Error('请先完成等级结算');if(!integer(i)||!s.cells[i]||!open(s,s.cells[i]))throw Error('料理等级不足');}
function place(s:State,i:number,item:Item|null,ice=false){s.cells[i]={...s.cells[i],item,ice};if(item&&!ice)s.discovered[item.kind]=Math.max(s.discovered[item.kind],item.tier);}
function edit(s:State){return {...s,cells:s.cells.slice(),discovered:{...s.discovered}};}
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
 const distance=(i:number)=>Math.abs(i%7-index%7)+Math.abs(Math.floor(i/7)-Math.floor(index/7));
 const target=s.cells.map((_,i)=>i).filter(i=>open(s,s.cells[i])&&!s.cells[i].ice&&!s.cells[i].item).sort((a,b)=>distance(a)-distance(b))[0];
 if(target===undefined)throw Error('棋盘已满，请先合并或整理');
 const next=edit(s);place(next,target,{kind:tool.kind==='oven'?'bread':'berry',tier:random<((tool.tier===2?.2:0)+(raining&&tool.kind==='basket'?.2:0))?2:1});
 place(next,index,left===1?{kind:tool.kind,tier:tool.tier,until:now+TOOL_REST}:{kind:tool.kind,tier:tool.tier,uses:capacity(tool)-left+1});
 next.energy--;if(s.energy>=ENERGY_CAP)next.energyAt=now;return next;
}
function ingredients(s:State,i:number):number[]|null{
 if(s.pending||!activeOrders(s).includes(i))return null;
 const used:number[]=[];
 for(const need of orders(s.level)[i].needs){
  const slot=s.cells.findIndex((c,j)=>open(s,c)&&!c.ice&&c.item&&same(c.item,need)&&!used.includes(j));
  if(slot<0)return null;used.push(slot);
 }return used;
}
export function ready(s:State,i:number){return ingredients(s,i)!==null;}
export function deliver(s:State,i:number):State{
 const used=ingredients(s,i);if(!used)throw Error('订单材料不足或尚未就绪');
 const next=edit(s);for(const j of used)place(next,j,null);
 const batch=orders(s.level);next.peanuts+=batch[i].pay;next.done=[...s.done,i];
 if(next.done.length===batch.length)next.pending='reward';return next;
}
export function claim(s:State):State{
 if(s.pending!=='reward')throw Error('当前没有待领奖励');
 const r=reward(s.level);return {...s,energy:s.energy+r.energy,peanuts:s.peanuts+r.peanuts,level:s.level+1,done:[],pending:'level'};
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
 const tool=kind==='bread'?'oven':'basket';
 if(!s.cells.some(c=>open(s,c)&&!c.ice&&c.item?.kind===tool))return s;
 const tier=Math.min(s.discovered[kind],3,1+Math.floor((s.level-2)/2));
 return {...s,task:{day,item:{kind,tier},pay:[3,6,12][tier-1]}};
}
export function taskSlot(s:State){
 const item=s.task?.item;
 return item&&!s.pending?s.cells.findIndex(c=>open(s,c)&&!c.ice&&c.item&&same(c.item,item)):-1;
}
export function giveTask(s:State){
 const slot=taskSlot(s);
 if(!s.task||slot<0)throw Error('委托食材尚未备齐');
 const n=edit(s);place(n,slot,null);
 n.peanuts+=s.task.pay;n.givenTasks=[...(s.givenTasks??(s.lastTaskDay?[s.lastTaskDay]:[])),s.task.day];n.lastTaskDay=s.task.day;n.lastTaskLevel=s.level;delete n.task;return n;
}
export function parse(raw:string|null|undefined,now:number):State{
 if(raw==null||raw==='')return initial(now);
 let s:State;
 try{
  s=JSON.parse(raw);
  if(!s||s.version!==1||(s.week!==undefined&&!validWeek(s.week))||(s.claims!==undefined&&(!Array.isArray(s.claims)||new Set(s.claims).size!==s.claims.length||!s.claims.every(k=>kinds.some(kind=>Array.from({length:Math.min(maxTier(kind),s.discovered?.[kind]||0)},(_,i)=>kind+'-'+(i+1)).includes(k)))))||!integer(s.level,1)||!integer(s.energy)||!integer(s.energyAt)||!integer(s.peanuts)||
   !Array.isArray(s.cells)||s.cells.length!==56||!s.cells.every((c,i)=>c&&c.unlock===unlock(i)&&typeof c.ice==='boolean'&&(c.item===null?!c.ice:validItem(c.item)))||
   (s.task!==undefined&&(!s.task||!integer(s.task.day,1)||!validItem(s.task.item)||isTool(s.task.item.kind)||!integer(s.task.pay,1)))||
   (s.givenTasks!==undefined&&(!Array.isArray(s.givenTasks)||!s.givenTasks.every(d=>integer(d,1))))||
   (s.lastTaskDay!==undefined&&!integer(s.lastTaskDay,1))||(s.lastTaskLevel!==undefined&&!integer(s.lastTaskLevel,2))||
   !Array.isArray(s.done)||new Set(s.done).size!==s.done.length||s.done.some(i=>!integer(i)||i>=orders(s.level).length)||
   ![null,'reward','level'].includes(s.pending)||(s.pending==='reward')!==(s.done.length===orders(s.level).length)||
   (s.pending==='level'&&(s.done.length!==0||s.level<2))||
   !kinds.every(k=>integer(s.discovered?.[k],1)&&s.discovered[k]<=maxTier(k))||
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
 if(!w||w.choices.length<4||w.choices.length>=7||c.ice||!c.item||isTool(c.item.kind)||c.item.tier!==2)throw Error('开业备餐需要二阶烘焙和二阶草莓各一份');
 const key=c.item.kind==='bread'?'开业面团':'开业莓片';
 if(w.bag[key])throw Error('这份已经备好了');
 const n=edit(s);place(n,slot,null);n.week={...w,bag:{...w.bag,[key]:1}};return n;
}
