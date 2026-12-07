import {cast,type Week} from './FirstWeek';
import {recordPractice} from './RiverLifeRules';
import {nightDishes} from './TownGoods';
import {locked} from './TownRules';
export {nightDishes} from './TownGoods';

/** The dated roster can be reconstructed after re-entry without rerolling a guest. */
export function dinnerGuests(w:Week,day:number):number[]{
 const first=(day+cast.length-2)%cast.length;
 return w.choices[5]===1?[first,(first+2)%cast.length]:[first];
}
export function dishCost(w:Week,dish:number,balance:number){
 const recipe=nightDishes[dish];
 if(!recipe)return '请选择一道菜';
 if(recipe.ingredient&&!(w.bag[recipe.ingredient]>0))return '还需一份'+recipe.ingredient;
 if(balance<recipe.price)return '还差 '+(recipe.price-balance)+' 花生';
 return '';
}
export function serveDinner(w:Week,balance:number,day:number,dish:number,guest:number){
 const gate=locked('night',day,w);
 if(gate)throw Error(gate+'后开放');
 if((w.life?.service?.day??0)>=day)throw Error('今天的晚餐已经上桌');
 if(!dinnerGuests(w,day).includes(guest))throw Error('今天的座位已换班');
 const reason=dishCost(w,dish,balance);
 if(reason)throw Error(reason);
 const recipe=nightDishes[dish],key=recipe.ingredient;
 const week:Week={...w,bag:{...w.bag},bond:{...w.bond}};
 if(key&&--week.bag[key]===0)delete week.bag[key];
 recordPractice(week,'cook',day);
 const life=week.life!,times=(life.service?.times??0)+1;
 week.life={...life,service:{day,times,dish,guest}};
 const bond=(week.bond[guest]??0)+1;
 week.bond[guest]=bond;
 const gift=bond===2?cast[guest][3]:'';
 if(gift)week.bag[gift]=(week.bag[gift]??0)+1;
 return {week,peanuts:balance-recipe.price,gift};
}
