import {crops,goldRate,good,salePrice,type Crop,type Plant} from './TownGoods';
import {chapter,type Week} from './FirstWeek';

export const places={
 garden:{name:'河岸菜园',day:1,story:1},
 fishing:{name:'渡口钓场',day:3,story:2},
 market:{name:'晨光集市',day:5,story:4},
} as const;
export type Place=keyof typeof places;
export function locked(place:Place,day:number,w:Week){
 const gate=places[place],needs:string[]=[];
 if(day<gate.day)needs.push('第'+gate.day+'天');
 if(w.choices.length<gate.story)needs.push('完成《'+chapter(gate.story).title+'》');
 return needs.join('，');
}
export function plots(w:Week):(Plant|null)[]{
 return w.plots?.slice()??[w.sownDay?{crop:'菜园青菜',sown:w.sownDay,watered:w.sownDay}:null,null,null];
}
export const fishLimit=3;
export function caught(w:Week,day:number){return w.fishedDay===day?(w.fishCount??fishLimit):0;}
export function ripeDay(p:Plant){return p.watered===undefined?Infinity:p.watered+crops[p.crop].days;}
export type Activity={kind:'plant';plot:number;crop:Crop}|{kind:'water'|'harvest';plot:number}|{kind:'catch'}|{kind:'sell';name:string};
export function work(w:Week,peanuts:number,day:number,action:Activity,roll=Math.random){
 const where=action.kind==='sell'?'market':action.kind==='catch'?'fishing':'garden';
 const gate=locked(where,day,w);if(gate)throw Error(gate+'后开放');
 const week={...w,bag:{...w.bag}},rewards:Record<string,number>={};
 function collect(name:string){
  const key=(roll()<goldRate?'★':'')+name;
  week.bag[key]=(week.bag[key]||0)+1;rewards[key]=(rewards[key]||0)+1;
 }
 if(action.kind==='sell'){
  if(!good(action.name)||!(week.bag[action.name]>0))throw Error('背包里没有这件货品');
  if(--week.bag[action.name]===0)delete week.bag[action.name];
  rewards['花生']=salePrice(action.name);peanuts+=rewards['花生'];
 }else if(action.kind==='catch'){
  const n=caught(w,day);if(n>=fishLimit)throw Error('今天已收竿');
  collect(roll()<.06?'锦鲤':'河鲜');week.fishedDay=day;week.fishCount=n+1;
 }else{
  const beds=plots(w),i=action.plot;if(!Number.isInteger(i)||i<0||i>=beds.length)throw Error('请选择菜畦');
  const p=beds[i];
  if(action.kind==='plant'){
   const spec=crops[action.crop];if(p)throw Error('这块地已经播种');
   if(peanuts<spec.cost)throw Error('花生不足，可以先种青菜');
   peanuts-=spec.cost;beds[i]={crop:action.crop,sown:day};
  }else if(!p)throw Error('请先播种');
  else if(action.kind==='water'){
   if(p.watered!==undefined)throw Error('已经浇过水');
   beds[i]={...p,watered:day};
  }else{
   if(day<ripeDay(p))throw Error('作物还未成熟');
   for(let j=0;j<crops[p.crop].yield;j++)collect(p.crop);
   beds[i]=null;
  }
  week.plots=beds;delete week.sownDay;
 }
 return {week,peanuts,rewards};
}