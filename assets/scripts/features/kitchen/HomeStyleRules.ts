import type {StoragePort} from '../../framework/core/SaveStore';
import {readStoredValue} from '../../framework/core/SaveStore';
import {parse,type State} from '../merge/MergeRules';
import {roles,type Lane} from './RiverLifeRules';

export const slots=['hat','clothes','held'] as const;
export type Slot=typeof slots[number];
type Look=Record<Slot,number>;
export const decorIds=['room','bed','table','shelf','sofa','rug','picture','plant'] as const;
export type StyleItem={id:string;name:string;price:number;chapter:number;role?:Lane;slot?:Slot;index:number};
export const wearables:StyleItem[]=[
 {id:'berry-cap',name:'莓果贝雷帽',price:18,chapter:2,slot:'hat',index:1},
 {id:'wheat-hat',name:'麦穗草帽',price:42,chapter:2,role:'grow',slot:'hat',index:2},
 {id:'night-apron',name:'夜灶围裙',price:48,chapter:2,role:'cook',slot:'clothes',index:1},
 {id:'river-net',name:'渡口捞网',price:48,chapter:2,role:'fish',slot:'held',index:1},
 {id:'market-stamp',name:'掌柜木印',price:42,chapter:2,role:'trade',slot:'held',index:2},
];
const names=['海景小家','海风床铺','海蓝矮柜','潮汐书柜','海蓝沙发','蓝纹地毯','河岸挂画','窗边盆栽'];
const prices=[144,58,32,72,64,28,20,12],chapters=[6,4,4,5,5,4,4,4];
export const furnishings:StyleItem[]=decorIds.map((key,i)=>({id:'sea-'+key,name:names[i],price:prices[i],chapter:chapters[i],index:i}));
const products=[...wearables,...furnishings],byId=new Map(products.map(p=>[p.id,p]));
export type HomeStyle={version:1;owned:string[];worn:Look;decor:number[]};
export type StyleAccount=State&{homeStyle:HomeStyle};
const fresh=():HomeStyle=>({version:1,owned:[],worn:{hat:0,clothes:0,held:0},decor:Array(8).fill(0)});
const legalDecor=(d:unknown):d is number[]=>Array.isArray(d)&&d.length===8&&d.every(v=>v===0||v===1);
export function wearable(slot:Slot,index:number){return wearables.find(p=>p.slot===slot&&p.index===index);}
function valid(style:HomeStyle):boolean{
 return !!style&&style.version===1&&Array.isArray(style.owned)&&style.owned.every(id=>byId.has(id))
  &&new Set(style.owned).size===style.owned.length&&legalDecor(style.decor)
  &&style.decor.every((v,i)=>v===0||style.owned.includes(furnishings[i].id))
  &&!!style.worn&&slots.every(slot=>{
   const value=style.worn[slot],item=wearable(slot,value);
   return value===0||value===-1&&slot!=='clothes'||!!item&&style.owned.includes(item.id);
  });
}
export function styleNeed(account:StyleAccount,item:StyleItem){
 if(account.homeStyle.owned.includes(item.id))return '';
 const week=account.week;
 if(!week||!week.dinner&&week.choices.length<2)return '吃过第一顿饭后开放';
 if(week.choices.length<item.chapter)return '完成第'+['','一','二','三','四','五','六'][item.chapter]+'章开放';
 if(item.role&&week.life?.career!==item.role&&!week.life?.signed?.includes(item.role))return '成为'+roles[item.role].name+'后开放';
 return '';
}
/** Wallet, ownership and equipped look commit in a single local write. Old keys are left intact. */
export function styleStore(storage:StoragePort,walletKey:string,now:()=>number=Date.now){
 function read():StyleAccount{
  const raw=readStoredValue(storage,walletKey),state=parse(raw,now()) as StyleAccount;
  if(state.homeStyle!==undefined){if(!valid(state.homeStyle))throw Error('装扮记录异常，原记录已保留');return state;}
  const style=fresh(),oldRoom=readStoredValue(storage,'minicooking-home-decor-v1'),oldWear=readStoredValue(storage,'kitchen-wardrobe-prefab-v1');
  if(oldRoom){const choices:unknown=JSON.parse(oldRoom);if(!legalDecor(choices))throw Error('旧装修记录异常，原记录已保留');style.decor=choices;}
  if(oldWear){
   const look=JSON.parse(oldWear);
   if(!look||typeof look!=='object'||Array.isArray(look)||slots.some(slot=>look[slot]!==undefined&&look[slot]!==0&&!(slot!=='clothes'&&look[slot]===-1)))throw Error('旧穿戴记录异常，原记录已保留');
   for(const slot of ['hat','held'] as const)if(look[slot]===-1)style.worn[slot]=-1;
  }
  // Both old furniture sets were freely selectable. The old version tracked only the current choices.
  if(raw||oldRoom||oldWear)style.owned=furnishings.map(p=>p.id);
  const account={...state,homeStyle:style};storage.setItem(walletKey,JSON.stringify(account));return account;
 }
 function apply(target:{slot:Slot;index:number}|{decor:number;set:number}){
  const account=read(),previous=account.homeStyle;
  let item:StyleItem|undefined;
  if('slot' in target){
   if(!slots.includes(target.slot)||!Number.isInteger(target.index))throw Error('没有这件装扮');
   if(target.index>0){item=wearable(target.slot,target.index);if(!item)throw Error('没有这件装扮');}
   else if(target.index!==0&&!(target.index===-1&&target.slot!=='clothes'))throw Error('不能卸下基础服装');
  }else{
   if(!Number.isInteger(target.decor)||!furnishings[target.decor]||![0,1].includes(target.set))throw Error('没有这件家具');
   if(target.set===1)item=furnishings[target.decor];
  }
  const buy=!!item&&!previous.owned.includes(item.id);
  if(buy&&item){
   const reason=styleNeed(account,item);if(reason)throw Error(reason);
   if(account.peanuts<item.price)throw Error('还差 '+(item.price-account.peanuts)+' 花生');
  }
  const same='slot' in target?previous.worn[target.slot]===target.index:previous.decor[target.decor]===target.set;
  if(same&&!buy)return {account,paid:0};
  const style:HomeStyle={...previous,owned:buy?[...previous.owned,item!.id]:previous.owned,worn:{...previous.worn},decor:previous.decor.slice()};
  if('slot' in target)style.worn[target.slot]=target.index;else style.decor[target.decor]=target.set;
  const paid=buy?item!.price:0,next={...account,peanuts:account.peanuts-paid,homeStyle:style};
  storage.setItem(walletKey,JSON.stringify(next));return {account:next,paid};
 }
 return {read,apply};
}
