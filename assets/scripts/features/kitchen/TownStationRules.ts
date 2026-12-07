import type {Week} from './FirstWeek';
import {chapter} from './FirstWeek';
import {locked,places,type Place} from './TownRules';

const breakfastCounter={key:'restaurant',place:'night',route:'kitchen-select',title:'早餐档帮厨',mentor:'秋芩',art:'home/actions/stove',day:2,story:1} as const;
export const townStations=[
 {key:'harvest',place:'garden',route:'harvest',title:'谷仓清点',mentor:'绵绵',art:'home/outing/corn',day:1,story:1},
 breakfastCounter,
 {key:'bubble',place:'fishing',route:'bubble-select',title:'河面打捞',mentor:'砚舟',art:'home/outing/float',day:3,story:2},
 {key:'packing',place:'market',route:'demo2-select',title:'餐盒分装',mentor:'阿栗',art:'merge/basket',day:5,story:4},
 {key:'jigsaw',place:'market',route:'jigsaw-select',title:'旧物修补',mentor:'迟声',art:'home/actions/album',day:6,story:5},
] as const;
export type TownStation=typeof townStations[number];

export function stationGate(station:TownStation,day:number,week:Week){
 const needed:string[]=[];
 if(day<station.day)needed.push('第'+station.day+'天');
 if(week.choices.length<station.story)needed.push('完成《'+chapter(station.story).title+'》');
 return needed.join('，');
}
// The breakfast counter opens before the neighbourhood earns its own night service.
export function venueGate(place:Place,day:number,week:Week){
 return place==='night'?stationGate(breakfastCounter,day,week):locked(place,day,week);
}
export function venueName(place:Place,day:number,week:Week){
 return place==='night'&&locked('night',day,week)?'渡口早餐档':places[place].name;
}
