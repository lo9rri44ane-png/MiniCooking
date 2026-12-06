import {crops,type Plant} from './TownGoods';
export const cast=[
 ['绵绵','河岸菜农','我在给秧苗分床。慢一点没关系，挤在一起才长不好。','旧种子袋'],
 ['阿栗','图书管理员','借书卡背面都是菜谱。我以前嫌它乱，现在舍不得擦。','借书卡'],
 ['砚舟','摆渡工','我还留着末班船的时刻表。印得不准，折痕倒是一天没差。','手绘水位尺'],
 ['秋芩','夜班护士','忙起来才知道，能坐着把饭吃完，是要有人替你看门的。','搪瓷杯'],
 ['迟声','声音采集员','你听，空屋也有声音。先别说话，我想把这半分钟留下。','潮声磁带']
] as const;
export const chapters=[
 {title:'门背面的铅笔线',who:0,weather:'晴',cost:2,meal:'青菜面',text:'门框上一道道刻痕，不是量身高的。每赊一顿饭，旧掌柜就划一笔。可他从来没写过是谁。新账本，你打算怎么记？',choices:['只记份数','留一个自愿署名栏'],after:['绵绵把姓名栏折到纸背。今晚有人带着空碗进来了。','阿栗第一个签了名，旁边写着：下周我洗碗。'],gift:'旧钥匙'},
 {title:'棚顶的第三处漏点',who:2,weather:'雨',cost:2,meal:'菌菇汤',text:'我补过这屋顶两次。第三处不是裂缝，是以前穿灯绳的孔。封上就干燥了，可船上的人也看不见灯了。',choices:['借工具做个雨帽','把灶台搬进屋'],after:['砚舟把铜皮敲成小伞，灯绳仍穿得过去。','屋里暖了。砚舟把那截灯绳收进外套，没有扔。'],gift:'旧灯绳'},
 {title:'空白的四十秒',who:4,weather:'阴',cost:3,meal:'莓酱烤面包',text:'那晚船停了四十秒。录音里有人哭着报家人的名字。我可以把带子交给你，但你得告诉我，你会让谁听。',choices:['封存原声','只留下潮声'],after:['迟声在封条上签了日期，把另一支笔递给你。','剪下的人声卷进纸袋。公开的带子里，水仍一下一下拍岸。'],gift:'录音封套'},
 {title:'换班以前',who:3,weather:'阵雨',cost:3,meal:'南瓜粥',text:'你说只是累了，可把锅盖掀了三次，都忘记放米。今天先让炉子歇一会。你是想有人陪着，还是想安静睡一觉？',choices:['请她陪坐片刻','托她给门外挂张纸条'],after:['秋芩脱下外套。两个人把一碗粥分成了两顿。','门外多了一行小字：别敲门，饭在隔壁。'],gift:'值班便签'},
 {title:'灯照向哪一边',who:2,weather:'大风',cost:4,meal:'炖根菜',text:'一盏灯没法同时照清河心和脚下。过去我总说远处重要，直到有人摸黑在最后一级台阶摔了。你站在哪儿看？',choices:['站在台阶上','站在归船上'],after:['第一束光落在石阶。阿栗摸着栏杆走了一遍，摘下眼镜擦了擦。','远船回了两下短笛。砚舟在近处扶手上系了一圈白布。'],gift:'透镜拓片'},
 {title:'谁来关最后一扇窗',who:1,weather:'晴',cost:4,meal:'洋葱焗饭',text:'这张值班表已经擦破了。大家都说愿意帮忙，可没人知道临时不能来的时候，要把钥匙给谁。',choices:['约定两人交班','留下可预约的晚餐桌'],after:['两串钥匙挂在不同高度，最下面那串谁都够得着。','桌上放了三张空卡。下一顿饭有了确切的人数。'],gift:'轮值底稿'},
 {title:'潮汐之外',who:4,weather:'晴',cost:5,meal:'渡口合锅',text:'我本来想录开业的第一句致辞。等了半天，录到的是碗碰碗，还有人问，要不要再添一点。这样就很好。',choices:['把声音留在屋里','借给下一处渡口'],after:['夜厨房的门没有挂牌。熟客推门前，已经习惯多拿一双筷子。','迟声把带子装进信封。下一处渡口第一次知道，末班船后还能有热饭。'],gift:'夜厨房门牌'}
] as const;
export type Week={plots?:(Plant|null)[];fishCount?:number;sownDay?:number;fishedDay?:number;choices:number[];bag:Record<string,number>;calls:Record<string,number>;bond:Record<string,number>;plated?:number;dinner:number;groceries:number;cured:boolean;stock:boolean;sets:string[]};
export const newWeek=():Week=>({choices:[],bag:{},calls:{},bond:{},dinner:0,groceries:0,cured:false,stock:false,sets:[]});
export const chapter=(day:number)=>chapters[Math.min(7,Math.max(1,day))-1];
export const collections=[{name:'渡口旧物',items:['旧钥匙','旧灯绳','录音封套'],pay:7},{name:'守夜人的桌子',items:['值班便签','透镜拓片','轮值底稿'],pay:10}];
export function weekAction(old:Week,balance:number,day:number,hour:number,action:string,arg=0){
 const w:Week={...old,bag:{...old.bag},calls:{...old.calls},bond:{...old.bond},sets:[...old.sets],choices:[...old.choices]};
 let message='';
 function spend(n:number){if(balance<n)throw Error('还差 '+(n-balance)+' 花生，可以先交一份料理订单');balance-=n;}
 function add(k:string){w.bag[k]=(w.bag[k]||0)+1;}
 function bond(id:number){const k=String(id);w.bond[k]=(w.bond[k]||0)+1;if(w.bond[k]===2){add(cast[id][3]);message+=' '+cast[id][0]+'送来了'+cast[id][3]+'。';}}
 const next=w.choices.length+1,c=chapter(next);
 switch(action){
 case 'buy':if(w.plated||w.groceries||w.dinner===day)throw Error('今天的食材已经备好');spend(chapter(day).cost);w.groceries=day;add('当餐食材');message='食材已装进背包';break;
 case 'cook':if(w.plated||!w.groceries||w.dinner===day)throw Error('先去买今天的菜');w.groceries=0;delete w.bag['当餐食材'];w.plated=day;message=chapter(day).meal+'出锅了';break;
 case 'eat':if(!w.plated||w.dinner===day)throw Error('先准备一份热饭');delete w.plated;w.dinner=day;message='吃饱啦';break;
 case 'medicine':if(w.cured||next!==4)throw Error('现在无需用药');spend(3);w.cured=true;message='吃过药，烧慢慢退了';break;
 case 'stock':if(w.stock||next<6)throw Error('现在无需备货');spend(6);w.stock=true;add('开业干粮');message='开业用的干粮已经收好';break;
 case 'call':{
 const person=cast[arg];if(!person)throw Error('查无此人');
 const busy=(arg*3+8)%24;if(hour===busy||(arg===2&&chapter(day).weather==='大风'&&hour<14))throw Error(person[0]+'正在'+['赶早市','整理还书','巡查渡口','交接病房','收录晨声'][arg]+'，晚些再拨');
 message=person[2];
 if(arg===4&&w.choices.length>=3&&w.choices[2]===0&&!w.bag['当事人回执']){
  add('当事人回执');message='迟声把听筒递给了录音里的人。「我的名字，请等我自己讲。」第二天要归还的带子，多了一张亲笔回执。';
 }else if(arg===1&&w.choices.length>=3&&w.choices[2]===1&&!w.bag['听音会节目单']){
  add('听音会节目单');message='阿栗把阅读室最后一排椅子收起。潮声响起来时，没人追问声音里原本是谁。节目单为你留了一张。';
 }else if(arg===2&&w.choices.length>=5&&!w.bag['试灯记录']){
  add('试灯记录');message=w.choices[4]===0?'砚舟走完湿滑的台阶，在记录上写道：今晚不用人扶。':'两声短笛从对岸传回来。砚舟在记录上按下了第一枚通航章。';
 }else if((w.bond[arg]||0)>=2){message=['你送来的种子袋，我还没拆。总想挑个我们都有空的早上。','今天有人问能不能在夜厨房读诗。我给他留了最靠里的椅子。','风停后我才听见木头在响。今晚的船，我想走慢一点。','有人来接班的时候，我也学会把外套穿上再走了。','我把采访本落在你那儿了。别寄，我想自己去取。'][arg];}
 if(w.calls[arg]!==day){w.calls[arg]=day;bond(arg);}break;}
 case 'story':if(next>7||next>day||![0,1].includes(arg))throw Error('这段故事还未开放');const gate=storyNeed(w,day);if(gate)throw Error(gate);
 if(next===7){delete w.bag['开业面团'];delete w.bag['开业莓片'];delete w.bag['开业干粮'];}
 w.choices.push(arg);add(c.gift);message=c.after[arg];bond(c.who);break;
 case 'donate':{const set=collections[arg];if(!set||w.sets.includes(set.name)||!set.items.every(k=>w.bag[k]>0))throw Error('集齐这一系列后即可上交');for(const k of set.items)delete w.bag[k];w.sets.push(set.name);balance+=set.pay;message='归档完成，花生 +'+set.pay;break;}
 default:throw Error('未知操作');
 }
 return {week:w,peanuts:balance,message};
}

export function validWeek(w:Week){
 const count=(n:number)=>Number.isSafeInteger(n)&&n>=0;
 const record=(v:Record<string,number>)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.values(v).every(count);
 return !!w&&Array.isArray(w.choices)&&w.choices.length<=7&&w.choices.every(i=>i===0||i===1)
 &&(w.plots===undefined||Array.isArray(w.plots)&&w.plots.length===3&&w.plots.every(p=>p===null||p&&Object.prototype.hasOwnProperty.call(crops,p.crop)&&count(p.sown)&&p.sown>0&&(p.watered===undefined||count(p.watered)&&p.watered>=p.sown)))&&(w.fishCount===undefined||count(w.fishCount)&&w.fishCount<=3)
 &&(w.sownDay===undefined||count(w.sownDay))&&(w.fishedDay===undefined||count(w.fishedDay))&&record(w.bag)&&record(w.calls)&&record(w.bond)&&(w.plated===undefined||count(w.plated)&&w.plated>0)&&count(w.dinner)&&count(w.groceries)
 &&typeof w.cured==='boolean'&&typeof w.stock==='boolean'&&Array.isArray(w.sets)&&w.sets.every(s=>collections.some(c=>c.name===s));
}

export function storyNeed(w:Week,day:number):string{
 const next=w.choices.length+1;
 if(next>7||next>day)return '等待下一章';
 if(next>1&&w.dinner!==day)return '先给自己做一顿饭';
 if(next===4&&!w.cured)return '发热了，先去买药';
 if(next===6&&!w.bag['试灯记录'])return '给砚舟打电话核对试灯结果';
 if(next===6&&!w.stock)return '为夜厨房备货';
 if(next===7&&!w.sets.length)return '向家园图鉴上交一套渡口藏品';
 if(next===7&&(!w.bag['开业面团']||!w.bag['开业莓片']))return '去料理台留一份二阶面团和莓片';
 return '';
}
