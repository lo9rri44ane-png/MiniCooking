import {crops,goldRate,good,salePrice,type Crop,type Plant} from './TownGoods';
import {recordPractice} from './RiverLifeRules';
import {chapter,weatherForDay,type Week} from './FirstWeek';

export const places={
 garden:{name:'河岸菜园',day:1,story:1},
 fishing:{name:'渡口钓场',day:3,story:2},
 market:{name:'晨光集市',day:5,story:4},
 night:{name:'渡口夜厨房',day:7,story:7},
} as const;
export type Place=keyof typeof places;
export function locked(place:Place,day:number,w:Week){
 const gate=places[place],needs:string[]=[];
 if(day<gate.day)needs.push('第'+gate.day+'天');
 if(w.choices.length<gate.story)needs.push('完成《'+chapter(gate.story).title+'》');
 return needs.join('，');
}
export function plots(w:Week,day?:number):(Plant|null)[]{
 const beds:(Plant|null)[]=w.plots??[w.sownDay?{crop:'菜园青菜',sown:w.sownDay,watered:w.sownDay}:null,null,null];
 return beds.map(plant=>{
  if(!plant||plant.watered!==undefined||day===undefined)return plant;
  for(let date=plant.sown;date<=day;date++){
   if(weatherForDay(date).includes('雨'))return {...plant,watered:date};
  }
  return plant;
 });
}
export const fishLimit=3;
export const dailyFishLimit=(w:Week)=>fishLimit+(w.life?.career==='fish'?1:0);
export const seedCost=(w:Week,crop:Crop)=>Math.max(0,crops[crop].cost-(w.life?.career==='grow'?1:0));
export const orderTip=(w:Week,size:number)=>size+(w.life?.career==='trade'?1:0);
export function caught(w:Week,day:number){return w.fishedDay===day?(w.fishCount??fishLimit):0;}
export function ripeDay(p:Plant){return p.watered===undefined?Infinity:p.watered+crops[p.crop].days;}
export function placeStatus(place:Place,day:number,w:Week):string{
 if(locked(place,day,w))return '';
 if(place==='night')return w.life?.service?.day===day?'今日已开席':w.choices[5]===1?'晚餐桌待约':'轮值待开火';
 if(place==='fishing'){
  const left=Math.max(0,dailyFishLimit(w)-caught(w,day));
  return left?'今日可钓 '+left+' 尾':'今日已收竿';
 }
 if(place==='market'){
  const total=Object.entries(w.bag).reduce((sum,[item,count])=>sum+salePrice(item)*count,0);
  return total?'可售 '+total+' 花生':'暂无可售货物';
 }
 const beds=plots(w,day),ripe=beds.filter(p=>p&&ripeDay(p)<=day).length;
 if(ripe)return ripe+' 块可收获';
 const dry=beds.filter(p=>p&&p.watered===undefined).length;
 if(dry)return dry+' 块待浇水';
 const empty=beds.filter(p=>!p).length;
 if(empty)return empty+' 块可播种';
 return '第 '+Math.min(...beds.map(p=>ripeDay(p!)))+' 天可收';
}
export type Activity={kind:'plant';plot:number;crop:Crop}|{kind:'water'|'harvest';plot:number}|{kind:'catch'}|{kind:'sell';name:string}|{kind:'serve';items:string[]}|{kind:'tip';receiptDay:number};
export function work(w:Week,peanuts:number,day:number,action:Activity,roll=Math.random){
 const where=['sell','serve','tip'].includes(action.kind)?'market':action.kind==='catch'?'fishing':'garden';
 const gate=locked(where,day,w);if(gate)throw Error(gate+'后开放');
 const week={...w,bag:{...w.bag}},rewards:Record<string,number>={};
 function collect(name:string){
  const key=(roll()<goldRate?'★':'')+name;
  week.bag[key]=(week.bag[key]||0)+1;rewards[key]=(rewards[key]||0)+1;
 }
 if(action.kind==='serve'){
  if(w.stall?.day===day)throw Error('今天的预订已经交付');
  if(!action.items.length||action.items.length>3)throw Error('每篮需装一至三份');
  let price=0;
  for(const name of action.items){
   if(!good(name)||name.startsWith('★')||!(week.bag[name]>0))throw Error('货品不足，请重新装篮');
   if(--week.bag[name]===0)delete week.bag[name];
   price+=salePrice(name);
  }
  week.stall={day,tip:orderTip(w,action.items.length),claimed:false};recordPractice(week,'trade',day);
  rewards['花生']=price+week.stall.tip;peanuts+=rewards['花生'];
 }else if(action.kind==='tip'){
  if(!w.stall||w.stall.day!==action.receiptDay||w.stall.claimed)throw Error('这份小费已结清');
  week.stall={...w.stall,claimed:true};rewards['花生']=w.stall.tip;peanuts+=w.stall.tip;
 }else if(action.kind==='sell'){
  if(!good(action.name)||!(week.bag[action.name]>0))throw Error('背包里没有这件货品');
  if(--week.bag[action.name]===0)delete week.bag[action.name];
  rewards['花生']=salePrice(action.name);peanuts+=rewards['花生'];
 }else if(action.kind==='catch'){
  const n=caught(w,day);if(n>=dailyFishLimit(w))throw Error('今天已收竿');
  const koiChance=weatherForDay(day).includes('雨')?0.10:0.06;
  collect(roll()<koiChance?'锦鲤':'河鲜');week.fishedDay=day;week.fishCount=n+1;recordPractice(week,'fish',day);
 }else{
  const beds=plots(w,day),i=action.plot;if(!Number.isInteger(i)||i<0||i>=beds.length)throw Error('请选择菜畦');
  const p=beds[i];
  if(action.kind==='plant'){
   const cost=seedCost(w,action.crop);if(p)throw Error('这块地已经播种');
   if(peanuts<cost)throw Error('花生不足，可以先种青菜');
   peanuts-=cost;beds[i]={crop:action.crop,sown:day,...(weatherForDay(day).includes('雨')?{watered:day}:{})};
  }else if(!p)throw Error('请先播种');
  else if(action.kind==='water'){
   if(p.watered!==undefined)throw Error('已经浇过水');
   beds[i]={...p,watered:day};
  }else{
   if(day<ripeDay(p))throw Error('作物还未成熟');
   for(let j=0;j<crops[p.crop].yield;j++)collect(p.crop);
   beds[i]=null;recordPractice(week,'grow',day);
  }
  week.plots=beds;delete week.sownDay;
 }
 return {week,peanuts,rewards};
}
