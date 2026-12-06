import {game,Game,sys} from 'cc';

const key='minicooking.home-clock.v1';
const minuteMs=500; // 30 real seconds per world hour.
let elapsed:number|undefined;
let activeSince:number|null=null;
let lastSave=0;
function current(now:number){return (elapsed??0)+(activeSince===null?0:Math.max(0,now-activeSince));}
function save(now:number){sys.localStorage.setItem(key,String(current(now)));lastSave=now;}
export function resetHomeClock(){
 if(elapsed!==undefined){elapsed=0;activeSince=Date.now();lastSave=activeSince;}
}
export function readHomeTime(){
 const now=Date.now();
 if(elapsed===undefined){
  const raw=sys.localStorage.getItem(key);
  const value=raw==null||raw===''?0:Number(raw);
  if(!Number.isSafeInteger(value)||value<0||raw&&String(value)!==raw)throw Error('家园时钟存档异常，已保留原记录');
  elapsed=value;activeSince=now;
  game.on(Game.EVENT_HIDE,()=>{const t=Date.now();elapsed=current(t);activeSince=null;save(t);});
  game.on(Game.EVENT_SHOW,()=>{if(activeSince===null)activeSince=Date.now();});
 }
 if(now-lastSave>=5000)save(now);
 const minutes=8*60+Math.floor(current(now)/minuteMs);
 const pad=(v:number)=>String(v).padStart(2,'0');
 return {minute:minutes%1440,day:1+Math.floor(minutes/1440),time:pad(Math.floor(minutes/60)%24)+':'+pad(minutes%60)};
}
