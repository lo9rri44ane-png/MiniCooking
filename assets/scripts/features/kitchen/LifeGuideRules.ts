import type {State} from '../merge/MergeRules';
import {chapter} from './FirstWeek';

// Each introduction pairs a concrete entrance with an action and a reason to come back.
export const lessons={
 firstBreakfast:[3,'看第一张餐单','先看客人缺哪样，再滑动仓鼠。它会一直滑到障碍前；把食材带到对应灶具旁的脚印上，就会动手做菜。'],
 firstPacking:[1,'先找出口','看看餐盒的轮廓。同一个盒里能拼进好几样食物；先填盒腾出路，再把装好的餐盒挪到对应出口。'],
 firstHarvest:[0,'先看要收什么','按住田面移动手指，仓鼠会跟过去，沿路收粮。先扫和瓶口同色的一小片，让粮食分流，再去收下一种颜色。'],
 firstBubble:[2,'借一次岸壁','看仓鼠手里的弹珠，再找同色的一串。贴着侧墙瞄也能反弹；打断上面的连接，下面挂着的食材就会一起落进传送带。'],
 firstRepair:[4,'找一条接缝','先挑两个能对上的边，把散件滑到一起。接好的部分会一块儿移动，留出空格再去接下一片。'],
 workbench:[3,'你的第一份订单','看上面的餐笺，再看棋盘下方的提示。先把两份相同的食材叠在一起；缺食材就双击带闪电的工具。交付后，花生会进家里的同一个钱包。'],
 discovery:[4,'料理图鉴','新发现的棋子在这里留一张图。点亮的格子能领一次花生。棋盘放不下所有东西，图鉴会替你记住它们。'],
 steamer:[1,'街坊饭单','收下这只竹蒸笼，再接右边的饭单。蒸米合成饭团，配好小菜打包；回礼会进背包，送饭的人也会记得你。'],
 meal:[0,'今天的厨房','走了一天，你也该吃顿热的。点自己头上的小锅，花生放进菜篮，再下锅、开饭。'],
 merge:[3,'料理台','右下角的炉子归你。双击工具取食材，拖到同种同级的一份上合成；交给上方等餐的客人，明天的菜钱就有了。'],
 bag:[0,'随身背包','我给你的旧物先装好。点家里的背包，再点物品看用途。等图鉴开始征集，会用得上它。'],
 calendar:[2,'墙上的日历','潮水可不等船。点墙上的日历挑一天，看看天气和来客；傍晚六点以后再收工睡觉。'],
 outing:[0,'去河岸','吃好就出来透口气。点屋子下方的地图，找菜园的路牌。田里收的菜可以存着，等集市开张换花生。'],
 phone:[1,'渡口电话簿','电话号码我替你抄好了。点主页的电话，再点邻居旁的听筒。有人当班接不了，空了再拨，熟了还能请来家里。'],
 mail:[1,'门边的信箱','刚才的便条塞在门边信箱里。点开信封，错过的来访也会留下托付，接下以后去料理台看看。'],
 wardrobe:[3,'衣帽间','衣柜里那顶莓果帽挺衬你。点衣帽间先试戴，喜欢再用订单赚的花生买。买过的随时能换。'],
 album:[4,'渡口图鉴','旧钥匙和灯绳各有来处。打开家里的图鉴，进藏品征集；凑齐一套再上交，镇上会付保管费。'],
 decor:[1,'布置小屋','那扇窗旁边适合放盆绿植。进装修点屋里的物件比较新旧样子，确认才付款。先留出今天的菜钱。'],
 shifts:[3,'邻里值班','电话簿下方有邻里委托。接起当日的值班电话，选你愿意帮的忙。补贴进钱包，合作会加深交情。'],
 career:[2,'拜师','做过几回活，就能找师傅谈谈。去电话里的邻里委托，看每门手艺的导师和实践日；拜师后，日常工作也有新本领。'],
 garden:[0,'河岸菜园','挑一块空地，选种子播下。浇水或等雨，按日历上的天数回来收成。普通菜能做晚饭，金星菜可以留给集市。'],
 fishing:[2,'渡口钓场','站到水边点抛竿，等浮漂沉下再提。鱼会进背包，集市收货，开业后也能拿来做河鲜汤。'],
 market:[1,'晨光集市','打开摊位，挑背包里的收成卖，或按客人的要求装一篮预订货。赚的花生留着换家具也行。'],
 night:[3,'夜厨房开席','门牌终于挂好了。挑今晚的菜，再开火上桌。背包里的菜和鱼能入锅，吃过饭的街坊还记得这一餐。'],
 harvest:[0,'谷仓清点','在菜园点谷仓的玉米牌。进去先看粮瓶缺什么，再清点对应的粮粒。首次完成记一次种植实践。'],
 restaurant:[3,'早餐档帮厨','点早餐档的炉灶，选第一关。滑动收齐上方订单的食材，停在对应厨具旁做菜。收摊以后算一天厨艺实践。'],
 bubble:[2,'河面打捞','从钓场点浮漂牌。瞄准同色气泡凑三个，让掉下的食材落进瓶子；转手难时可以换弹。这也算渔业实践。'],
 packing:[1,'餐盒分装','在集市点餐盒，看看客人要哪一盒。把食物拖进合适的色块，再送到同色出口。交单会记下经营实践。'],
 jigsaw:[4,'旧物修补','在集市点修补摊。滑动散件，让同一件旧物相邻的边拼起来；修好再给我打个电话，我想告诉你它的来历。']
} as const;
export type Lesson=keyof typeof lessons;
export const homeLessons=['meal','bag','merge','outing','calendar','phone','mail','wardrobe','album','decor','shifts','career'] as const;
export type HomeLesson=typeof homeLessons[number];
export function offeredAtHome(state:State,key:HomeLesson,day:number){
 if(!available(state,key,day))return false;
 const seen=state.week?.guides??[];
 if(seen.includes(key))return true;
 return homeLessons.find(k=>k!=='shifts'&&k!=='career'&&!seen.includes(k)&&available(state,k,day))===key;
}
export function available(state:State,key:HomeLesson,day=1){
 const w=state.week,c=w?.choices.length??0;
 if(!w||c===0)return false;
 if(w.guides?.includes(key))return true;
 switch(key){
  case 'meal':return true;
  case 'bag':return !!w.groceries||!!w.plated||w.dinner>0||c>1;
  case 'merge':return w.dinner>0||state.peanuts<chapter(day).cost||c>1;
  case 'outing':return state.done.length>0||state.level>1||c>=2;
  case 'calendar':return !!w.guides?.includes('garden')||c>=2;
  case 'phone':return c>=2;
  case 'mail':return c>=2&&Object.keys(w.calls).length>0||c>=3;
  case 'wardrobe':return c>=2&&(state.level>1||state.done.length>0)||c>=3;
  case 'album':return c>=3;
  case 'shifts':return c>=2&&Object.keys(w.calls).length>0||c>=3;
  case 'decor':return c>=4;
  case 'career':return c>=4;
 }
}
