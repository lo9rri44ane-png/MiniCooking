import type {Week} from './FirstWeek';

export const lanes=['cook','grow','fish','trade'] as const;
export type Lane=typeof lanes[number];
export const roles={
 cook:{name:'值夜厨师',mentor:3,icon:'home/social/pot',practice:'做饭或帮厨',perk:'每天买菜少付 1 花生',word:'我以前交班时，兜里总有一只压扁的饭团。后来你把汤装进有盖的碗里，我才第一次在值班室吃到热的。明天的菜单，交给你写。'},
 grow:{name:'河岸园丁',mentor:0,icon:'home/outing/seedling',practice:'收菜或收粮',perk:'购买种子少付 1 花生',word:'你记得哪块地先干，也记得隔壁谁弯不下腰。这半片菜圃交给你，我总算敢歇一个下午了。'},
 fish:{name:'渡口渔师',mentor:2,icon:'home/outing/carp',practice:'钓鱼或打捞',perk:'每天多一个鱼篓位',word:'我上回收竿晚了，船上的人给我留了一盏灯。你也懂得什么时候该停手。这张靠岸的泊位，往后咱俩轮着用。'},
 trade:{name:'小镇掌柜',mentor:1,icon:'merge/basket',practice:'摆摊或分装',perk:'每篮预订多 1 花生',word:'昨天下雨，你把纸包的书挪到了摊布下面。我想找一个会留意这些小事的人，替大家看账。'},
} as const;
export const shiftWork=[
 {npc:0,title:'雨前的种子',line:'这两包种子名字被雨洇开了。我认得叶形，可隔壁新搬来的那家不认得。你帮我想想怎么送去？',choices:['给种子袋画上叶子','陪邻居一起种下'],after:['绵绵描下你画的第一片叶。剩下的袋子，她想慢慢自己画。','绵绵把最后一把小铲借给了新邻居，没定归还的日子。']},
 {npc:2,title:'最后一班船',line:'老时刻表上写着六点，最后一班现在五点四十就走。我看见有人拿着旧表在岸上等。',choices:['在旧表旁写上新时间','把末班的铃送到候船室'],after:['两张表并排贴着。今天第一次有人问起以前那趟船。','铃响时，长凳上的人终于抬起了头。']},
 {npc:4,title:'录音里的空椅子',line:'采访带里有一把椅子吱呀响了半天。剪掉很容易，可她那天鼓了很久勇气才说话。',choices:['给停顿留一行注释','另外存一份完整的录音'],after:['迟声在记录卡上写：她在想。没有替她补上任何话。','两份带子分别装袋。迟声把交给当事人的那份放进内袋。']},
 {npc:3,title:'下班前的十分钟',line:'夜班的饭放到天亮就凉透了。我只需要安静坐十分钟，又怕让等着的人以为我走了。',choices:['给门口放一张回班卡','替她去隔壁取个保温罐'],after:['卡上写着十分钟后见。秋芩把计时器翻过去，慢慢喝了口汤。','她把罐盖旋好，特意叮嘱你留一点给下一班。']},
 {npc:1,title:'旧书摊的零钱',line:'旧书摊有位客人每周都留一枚硬币，说给下个买不起书的人。我该记在谁名下呢？',choices:['账上留一格空白','写成一份待领取的书券'],after:['阿栗把那一格画得特别宽，说空白也要有位置。','第一份书券夹在一本园艺书里，露出一个小角。']},
 {npc:2,title:'分成两串的钥匙',line:'这串钥匙重了。我试过让一个人全带走，那天他生病，整条街的人都等在门口。',choices:['给临近两户各留一把','给值班的人缝一个钥匙袋'],after:['两户人家隔窗试了试钥匙。砚舟没再把它们串回去。','他把袋口翻出来。里头绣的船锚，只有交班的人看得见。']},
 {npc:0,title:'长桌的最后一个碗',line:'我算了三遍今晚的人数，还是想多留一个碗。多出来的那只，放在哪？',choices:['放在门边的小桌','放在长桌中间'],after:['门边多了一盏小灯。走到门口的人随时可以坐下。','绵绵推开两把椅子，让出了够一个人坐的地方。']},
] as const;

type Practice={count:number;day:number};
export type RiverProgress={
 practice:Partial<Record<Lane,Practice>>;shifts:number;lastShift:number;answer?:number;
 career?:Lane;signed?:Lane[];changed?:number;
 games?:Partial<Record<Lane,string[]>>;bountyDay?:number;jobCalls?:number[];
 service?:{day:number;times:number;dish:number;guest?:number};
};
const fresh=():RiverProgress=>({practice:{},shifts:0,lastShift:0});
export function recordPractice(w:Week,lane:Lane,day:number){
 const p=w.life??fresh(),old=p.practice[lane];
 if(old&&old.day>=day)return;
 w.life={...p,practice:{...p.practice,[lane]:{count:(old?.count??0)+1,day}}};
}
export const mealCost=(w:Week,price:number)=>Math.max(1,price-(w.life?.career==='cook'?1:0));
export const shiftOf=(day:number)=>shiftWork[(day-1)%shiftWork.length];
export function careerNeed(w:Week,lane:Lane){
 const r=roles[lane],days=w.life?.practice[lane]?.count??0;
 if(w.life?.signed?.includes(lane))return '';
 if(w.choices.length<2)return '完成第二章后可拜师';
 if((w.bond[r.mentor]??0)<2)return '导师亲密度 '+(w.bond[r.mentor]??0)+'/2';
 return days<2?r.practice+' '+days+'/2 天':'';
}
export function lifeDecision(w:Week,day:number,action:'shift'|'career',arg:number):{life:RiverProgress;pay:number;message:string;mentor?:number}{
 const life=w.life??fresh();
 if(!w.choices.length)throw Error('安顿好小家后再来');
 if(action==='shift'){
  if(arg!==0&&arg!==1)throw Error('请选择帮忙的方法');
  if(life.lastShift>=day)throw Error('今天的值班已经完成');
  return {life:{...life,lastShift:day,shifts:life.shifts+1,answer:arg},pay:day<4?3:5,mentor:shiftOf(day).npc,message:shiftOf(day).after[arg]};
 }
 const lane=lanes[arg];if(!lane)throw Error('没有这份工作');
 const reason=careerNeed(w,lane);if(reason)throw Error(reason);
 if(life.career===lane)throw Error('已经在这份工作中');
 if(life.changed===day)throw Error('今天已排班，明天再换');
 const signed=life.signed?.includes(lane)?life.signed:[...(life.signed??[]),lane];
 return {life:{...life,career:lane,signed,changed:day},pay:0,message:roles[lane].word};
}
export function miniClear(w:Week,day:number,lane:Lane,level:string){
 if(!w.choices.length||!level)return {week:w,pay:0,fresh:false};
 const life=w.life??fresh(),cleared=life.games?.[lane]??[];
 if(cleared.includes(level))return {week:w,pay:0,fresh:false};
 const pay=life.bountyDay===day?0:2;
 const week={...w,life:{...life,bountyDay:day,games:{...life.games,[lane]:[...cleared,level]}}};
 recordPractice(week,lane,day);
 return {week,pay,fresh:true};
}
export function stationMemory(w:Week,npc:number){
 const life=w.life;if(!life?.games||life.jobCalls?.includes(npc))return '';
 const games=life.games;
 const firstJob=[games.grow?.length,games.trade?.some(id=>!id.startsWith('repair-')),games.fish?.length,games.cook?.length,games.trade?.some(id=>id.startsWith('repair-'))];
 if(!firstJob[npc])return '';
 return [
  '粮仓今天关门早。我骑车绕去看了第一块菜地，发现篱笆外那株自己冒出来的豆苗，已经会缠藤了。多谢你替我腾出这一会儿。',
  '分装台收摊的时候，最后一盒还热。我把它送给了借书室的清洁阿姨。她说第一次有人记得她也是午班。',
  '你从河面捞回的那一瓶，我带上了末班船。快靠岸的时候，我终于有空坐在别人旁边，吃两口东西。',
  '早餐档的碗已经洗好了。早上你替我看灶，我坐下来吃了个完整的鸡蛋。平时它总是凉在口袋里。',
  '拿到修好的拼图，那位客人摸了一下接缝，说她认得这个地方。我把这句话留下了，修补前后的两段录音都有了。'
 ][npc];
}
export function validLife(p:RiverProgress){
 const count=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>=0;
 const isLane=(value:unknown)=>lanes.includes(value as Lane);
 return !!p&&typeof p==='object'&&!!p.practice&&!Array.isArray(p.practice)&&typeof p.practice==='object'
  &&Object.entries(p.practice).every(([key,value])=>isLane(key)&&!!value&&count(value.count)&&count(value.day))
  &&count(p.shifts)&&count(p.lastShift)&&(p.answer===undefined||p.answer===0||p.answer===1)
  &&(p.career===undefined||isLane(p.career))&&(p.changed===undefined||count(p.changed))
  &&(p.signed===undefined||Array.isArray(p.signed)&&p.signed.every(isLane)&&new Set(p.signed).size===p.signed.length)
  &&(p.bountyDay===undefined||count(p.bountyDay))
  &&(p.jobCalls===undefined||Array.isArray(p.jobCalls)&&p.jobCalls.every(i=>count(i)&&i<5)&&new Set(p.jobCalls).size===p.jobCalls.length)
  &&(p.games===undefined||!!p.games&&typeof p.games==='object'&&!Array.isArray(p.games)&&Object.entries(p.games).every(([key,v])=>isLane(key)&&Array.isArray(v)&&v.every(s=>typeof s==='string'&&s.length>0)&&new Set(v).size===v.length))
  &&(p.service===undefined||!!p.service&&count(p.service.day)&&p.service.day>0&&count(p.service.times)&&p.service.times>0&&count(p.service.dish)&&p.service.dish<=2
    &&(p.service.guest===undefined||count(p.service.guest)&&p.service.guest<5));
}
