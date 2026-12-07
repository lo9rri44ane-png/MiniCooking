import type {Week} from './FirstWeek';

export type RoomHistory={display?:number;work?:{day:number;chapter:number};visit?:{day:number;npc:number;shared:boolean};tea?:number[];gifts?:number[]};

// Each pair is the physical object left at home by the two recorded decisions.
const moments=[
 [['份数账本','记份数','把今天用过的碗数进了账本。'],['签名账本','理署名','夹好签名纸，给下一位留出一行。']],
 [['铜皮雨帽','擦雨帽','擦干铜皮，灯绳可以穿过雨帽了。'],['搬进屋的灶','温灶台','掀盖试了试，屋里的灶也煮得开水。']],
 [['封存的原声','查封条','检查了封条上的日期，没有拆开带子。'],['潮声录音机','听潮声','按下播放，水声在房间里轻轻回响。']],
 [['两人的茶杯','温杯子','用热水温好两只杯子，给陪坐的人也留了一只。'],['门外的月亮牌','翻歇业牌','把月亮牌翻了个面，炉边终于安静下来。']],
 [['照台阶的灯','擦台阶灯','蹲下来擦亮了灯罩，低处也照得清。'],['迎归船的灯','擦船灯','擦亮窗边的灯罩，光能照到更远的水面。']],
 [['交班的双钥匙','配钥匙','把两串钥匙分开，低处的那钩空给了下一班。'],['晚餐桌的约卡','排约卡','理好三张晚餐卡，把靠窗的一桌空出来。']],
 [['留下的开业录音','听碰碗声','把开业那天的碰碗声留在家里，听完才关掉。'],['寄出的开业录音','整理回邮','给寄出的开业录音留好回邮地址。']],
] as const;

const handTools=[['item-5','item-5'],['item-1','pot'],['item-2','item-11'],['item-10','item-3'],['beacon','beacon'],['item-0','item-5'],['item-11','envelope']] as const;
const settled=[['安心','安心'],['雨停了','暖和了'],['守约','听潮'],['缓过来了','睡好了'],['守灯','望归船'],['等交班','等客人'],['听回声','等回信']] as const;

export function roomMoment(w:Week,chapter=w.home?.display??w.choices.length){
 const branch=w.choices[chapter-1];if(branch===undefined)return undefined;
 const [name,verb,after]=moments[chapter-1][branch];
 return {chapter,branch,name,verb,after,mood:settled[chapter-1][branch],tool:'home/social/'+handTools[chapter-1][branch],icon:'home/social/memory-'+chapter+'-'+branch};
}

export const houseFriends=[
 {verb:'一起分苗',ask:'我带了两株挨在一起的苗。你替我扶住叶尖，我们把它们轻轻分开。',after:'这株根短，先放在背风的窗边。你看，新的叶尖已经立起来了。',gift:'菜园青菜',giftLine:'我把菜地里最嫩的那棵青菜带来了，今晚加个菜。'},
 {verb:'一起修书',ask:'借书卡在书脊里卡了许久。你按着封面，我把这一页慢慢托平。',after:'这本以后还能借给下一个人。我把修好的日期也写进背页了。',gift:'甜玉米',giftLine:'读书会留了一穗甜玉米。我藏在书包最上面，没压坏。'},
 {verb:'打个船结',ask:'这截灯绳还好好的。我捏住绳圈，你把短的那头从下面穿过来。',after:'这结受力时紧，松手就解开。遇上大风，也不用再去咬绳头。',gift:'河鲜',giftLine:'今早收网留了一尾河鲜。刺少，做汤合适。'},
 {verb:'一起温杯',ask:'在诊所我总是端着杯子走。今天咱们把杯子温好，坐到茶喝完再起身。',after:'你也把杯子放下了。下次轮到我忙的时候，我会记得这一刻。',gift:'红草莓',giftLine:'同事给我的草莓，我把最大的一颗留给你了。'},
 {verb:'录一段茶声',ask:'把壶拿高一点，再往杯里倒。我想听听，你家这只杯子是怎么响的。',after:'开头是倒水，后来是你忍不住笑了。这一段我想给我们自己留着。',gift:'红草莓',giftLine:'收音路上看见一篮草莓。给你带了一颗，和那天录到的一样红。'},
] as const;

const recollections=[
 [0,'你那本只记份数的账，我想起它就安心。','我在账本上看见阿栗留下的签名了，他真的来洗过碗。'],
 [5,'我把自己的钥匙挂回低的那钩了。','今天的预约卡上，有人给同伴也留了座。'],
 [4,'今晚从低处看，那一级台阶也照得见。','昨晚的船灯，在水面上晃了好长一截。'],
 [3,'上次那碗粥，我还记得我们一人分了半碗。','你留的月亮牌很管用。那一天，真的没人把你叫醒。'],
 [2,'我看见了，录音上的封条还是好好的。','上回留下来的潮声，有人问能不能带回家放给孩子听。'],
] as const;
export function friendMemory(w:Week,npc:number){
 const [index,first,second]=recollections[npc],choice=w.choices[index];
 return choice===undefined?'':choice===0?first:second;
}

export function friendship(w:Week,npc:number){
 const bond=w.bond[npc]??0;
 return bond>=5?'知己':w.home?.tea?.includes(npc)?'茶友':bond>=2?'熟邻':bond?'相识':'初识';
}
export function canInvite(w:Week,day:number,npc:number){
 return !!houseFriends[npc]&&w.choices.length>=2&&(w.bond[npc]??0)>=3&&w.home?.visit?.day!==day;
}
export function homeDecision(w:Week,day:number,action:string,arg:number){
 const home:RoomHistory={...w.home};let message='',gift='',companion:number|undefined;
 if(action==='display'){
  if(!Number.isInteger(arg)||arg<0||arg>w.choices.length)throw Error('这件东西还没有来到家里');
  if(arg)home.display=arg;else delete home.display;
 }else if(action==='housework'){
  const moment=roomMoment(w,w.choices.length);
  if(!moment||arg!==moment.chapter||w.dinner!==day)throw Error('先吃好今天的一餐');
  if(home.work?.chapter===arg&&home.work.day===day)throw Error('这件事今天已经收拾妥了');
  home.work={day,chapter:arg};message=moment.after;
 }else if(action==='invite'){
  if(!canInvite(w,day,arg)||w.calls[arg]!==day)throw Error('先接通熟识邻居的电话，家里每天留一个客位');
  home.visit={day,npc:arg,shared:false};message='茶壶先放在坐垫旁。我这就过来。';
 }else if(action==='host'){
  if(!houseFriends[arg]||home.visit?.day!==day||home.visit.npc!==arg||home.visit.shared)throw Error('今天的客人已经招待过了');
  const friend=houseFriends[arg];home.visit={...home.visit,shared:true};companion=arg;message=friend.after;
  if(!home.tea?.includes(arg))home.tea=[...home.tea??[],arg];
  if((w.bond[arg]??0)+1>=5&&!home.gifts?.includes(arg)){
   home.gifts=[...home.gifts??[],arg];gift=friend.gift;message+=' '+friend.giftLine;
  }
 }else throw Error('未知的家园活动');
 return {home,message,gift,companion};
}

export function validRoomHistory(h:RoomHistory,chapters:number){
 const day=(v:number)=>Number.isSafeInteger(v)&&v>=1;
 const person=(v:number)=>Number.isInteger(v)&&v>=0&&v<houseFriends.length;
 const list=(v:number[])=>Array.isArray(v)&&v.every(person)&&new Set(v).size===v.length;
 return !!h&&typeof h==='object'&&!Array.isArray(h)
  &&(h.display===undefined||day(h.display)&&h.display<=chapters)
  &&(h.work===undefined||!!h.work&&day(h.work.day)&&day(h.work.chapter)&&h.work.chapter<=chapters)
  &&(h.visit===undefined||!!h.visit&&day(h.visit.day)&&person(h.visit.npc)&&typeof h.visit.shared==='boolean')
  &&(h.tea===undefined||list(h.tea))&&(h.gifts===undefined||list(h.gifts)&&h.gifts.every(id=>h.tea?.includes(id)));
}
