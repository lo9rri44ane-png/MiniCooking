export const crops={
 '菜园青菜':{icon:'home/outing/lettuce',days:1,cost:0,price:2,yield:2},
 '甜玉米':{icon:'home/outing/corn',days:2,cost:1,price:4,yield:3},
 '红草莓':{icon:'home/outing/berry',days:3,cost:2,price:6,yield:3},
} as const;
export type Crop=keyof typeof crops;
export type Plant={crop:Crop;sown:number;watered?:number};
export const fish={
 '河鲜':{icon:'home/outing/carp',price:4},
 '锦鲤':{icon:'home/outing/koi',price:16},
} as const;
export const goods={...crops,...fish};
export const nightDishes=[
 {name:'清汤小面',icon:'home/social/meal-1',price:2,ingredient:''},
 {name:'鲜蔬烩饭',icon:'home/social/meal-6',price:1,ingredient:'菜园青菜'},
 {name:'河鲜汤',icon:'home/social/meal-2',price:1,ingredient:'河鲜'},
] as const;
export const goldRate=.005;
export function baseGood(name:string){return name.replace(/^★/,'');}
export function good(name:string){const key=baseGood(name);return Object.hasOwnProperty.call(goods,key)?goods[key as keyof typeof goods]:undefined;}
export function salePrice(name:string){return (good(name)?.price??0)*(name.startsWith('★')?5:1);}
