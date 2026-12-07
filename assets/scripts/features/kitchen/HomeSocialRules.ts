export const socialKey='minicooking.home-social.v1';
export const visitWindow=120000;
export const neighbors={
 rabbit:{name:'绵绵',purpose:'想请你为野餐准备一点草莓点心',greeting:'我在河边找到了一个野餐的好地方。',reply:'有空来坐坐吧！我会带上野餐布。',subject:'河边的野餐',note:'河边的草莓红了。我先把野餐布洗好，等你忙完一起去。'},
 bear:{name:'阿栗',purpose:'想为读书会订一份面包',greeting:'傍晚的读书会，还缺一点配茶的小食。',reply:'谢谢你！有你的面包，故事都会更香。',subject:'读书会的小纸条',note:'这次读书会挑了一本关于森林的小书。给你留了靠窗的位置。'}
} as const;
export type Neighbor=keyof typeof neighbors;
export type Letter={day:number;kind:'post'|'missed';npc:Neighbor;read:boolean};
export type Visit={day:number;npc:Neighbor;until:number;line:-1|0|1|2};
export type Social={version:1;postDay:number;visitDay:number;offerDay:number;offers?:number[];visit:Visit|null;letters:Letter[]};
export const freshSocial=():Social=>({version:1,postDay:0,visitDay:0,offerDay:0,visit:null,letters:[]});
export function rememberRequest(s:Social,day:number):Social{
 const offers=s.offers??(s.offerDay?[s.offerDay]:[]);
 if(offers.includes(day))return s;
 return {...s,offerDay:Math.max(s.offerDay,day),offers:[...offers,day]};
}
export function neighbor(day:number):Neighbor{return Math.floor((day-1)/2)%2?'bear':'rabbit';}
export function appointment(day:number){return day%2===1;}
export function postDay(day:number){return day===1||day%2===0;}
export function openMailboxSchedule(s:Social,day:number,minute:number,now:number){
 const fresh=s.postDay===0&&s.visitDay===0&&!s.letters.length&&!s.visit;
 const afterVisit=(minute-600)*500>=visitWindow;
 const sinceOpening=fresh?{...s,postDay:day-1,visitDay:afterVisit?day:day-1}:s;
 return socialSchedule(sinceOpening,day,minute,now);
}
export function socialSchedule(s:Social,day:number,minute:number,now:number):Social{
 let next=s;
 function mail(d:number,kind:Letter['kind'],npc:Neighbor){
  next={...next,letters:[{day:d,kind,npc,read:false},...next.letters]};
 }
 if(next.visit?.line===-1&&(now>=next.visit.until||day>next.visit.day)){
  mail(next.visit.day,'missed',next.visit.npc);next={...next,visit:null};
 }
 // Reconcile elapsed world days even when the player spends them at the kitchen.
 for(let d=next.postDay+1;d<=day;d++){
  if(postDay(d))mail(d,'post',neighbor(d));
  next={...next,postDay:d};
 }
 const due=minute>=600?day:day-1;
 for(let d=next.visitDay+1;d<=due;d++){
  if(next.visit&&appointment(d))break;
  if(appointment(d)){
   const age=((day-d)*1440+minute-600)*500;
   if(age>=visitWindow)mail(d,'missed',neighbor(d));
   else next={...next,visit:{day:d,npc:neighbor(d),until:now+visitWindow-age,line:-1}};
  }
  next={...next,visitDay:d};
 }
 if(next.letters!==s.letters)next.letters.sort((a,b)=>b.day-a.day||(a.kind==='missed'?-1:1));
 return next;
}
export function readSocial(raw:string|null):Social{
 if(!raw)return freshSocial();
 const validDay=(x:number)=>Number.isSafeInteger(x)&&x>=0;
 try{const s=JSON.parse(raw) as Social,v=s.visit;
 if(s.version===1&&[s.postDay,s.visitDay,s.offerDay].every(validDay)
 &&(s.offers===undefined||(Array.isArray(s.offers)&&s.offers.every(d=>validDay(d)&&d>0)))
 &&(v===null||(v.npc in neighbors&&validDay(v.day)&&validDay(v.until)&&[-1,0,1,2].includes(v.line)))
 &&Array.isArray(s.letters)&&s.letters.every(x=>x&&validDay(x.day)&&x.npc in neighbors&&['post','missed'].includes(x.kind)&&typeof x.read==='boolean'))return s;
 }catch{}
 throw Error('家园来往记录损坏，已保留原档');
}
