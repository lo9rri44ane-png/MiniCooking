import {Label,Node} from 'cc';
import {label} from './KitchenUI';
import type {Week} from './FirstWeek';
import {cast} from './FirstWeek';
import {careerNeed,lanes,roles,shiftOf} from './RiverLifeRules';

type Answer={text:string;pick:()=>void};
interface LifeView{
 teach:(open:()=>void)=>void;
 modal:(id:string,title:string,height:number)=>Node;
 picture:(parent:Node,id:string,key:string,x:number,y:number,width:number,height:number)=>Node;
 control:(parent:Node,id:string,title:string,x:number,y:number,width:number,act:()=>void)=>Node;
 back:()=>void;say:(npc:number,line:string,answers:Answer[]|undefined,end:()=>void)=>void;
 run:(action:'shift'|'career',arg:number)=>void;
 week:()=>Week;day:()=>number;notify:(message:string)=>void;
}
export function openRiverLife(ui:LifeView){
 const {modal,control,picture,say}=ui,day=ui.day(),w=ui.week(),shift=shiftOf(day);
 const panel=modal('RiverLife','邻里委托',950);
 const done=w.life?.lastShift===day,again=()=>openRiverLife(ui);
 const face=['rabbit','bear','otter','fox','magpie'][shift.npc];
 picture(panel,'ShiftNeighbor','home/social/'+face,-221,293,86,98);
 label(panel,shift.title,33,321,385,54,32).horizontalAlign=Label.HorizontalAlign.LEFT;
 const byline=label(panel,cast[shift.npc][0]+' · '+(done?'今日已帮忙':'值班补贴 '+(day<4?3:5)+' 花生'),33,265,385,44,23);
 byline.horizontalAlign=Label.HorizontalAlign.LEFT;byline.isBold=false;
 control(panel,'AcceptShift',done?'回想':'接电话',0,188,208,()=>{
  if(done){say(shift.npc,shift.after[w.life?.answer??0],undefined,again);return;}
  say(shift.npc,shift.line,shift.choices.map((text,i)=>({text,pick:()=>{
   if(ui.day()!==day){again();ui.notify('已到新的一天');return;}
   try{ui.run('shift',i);say(shift.npc,shift.after[i],undefined,again);}catch(e){again();ui.notify(String(e));}
  }})),again);
 });
 if(w.choices.length>=4)for(const [i,lane] of lanes.entries()){
  const role=roles[lane],y=70-i*103,need=careerNeed(w,lane),current=w.life?.career===lane;
  picture(panel,'TradeIcon-'+lane,role.icon,-236,y,67,67);
  label(panel,role.name,-41,y+17,263,43,28).horizontalAlign=Label.HorizontalAlign.LEFT;
  const detail=label(panel,current?role.perk:need||role.perk,-41,y-20,263,38,20);detail.horizontalAlign=Label.HorizontalAlign.LEFT;detail.isBold=false;
  control(panel,'MeetMentor-'+lane,current?'在职':need?'问问':'拜师',189,y,135,()=>ui.teach(()=>{
   if(current||need){
    const line=current?role.word:({cook:'下回自己开火，你试试把碗也温一下。只要肯花心思，做给一个人吃也是手艺。',grow:'你过两天来田里瞧瞧。秧苗长得最慢的那一截，正好能看出是谁一直在照料它。',fish:'明早我还在渡口。先别急着抛，看看浮漂旁的水往哪边走。',trade:'下一篮货，你先自己挑一件主打。怎么给客人留下挑选的余地，比算快一笔账更要紧。'})[lane];
    say(role.mentor,line,undefined,again);return;
   }
   say(role.mentor,role.word,[{text:'接下这份工作',pick:()=>{
    try{ui.run('career',i);again();ui.notify('今天起，你是'+role.name);}catch(e){again();ui.notify(e instanceof Error?e.message:String(e));}
   }},{text:'我再想想',pick:again}],again);
  }));
 }
 control(panel,'RiverPhoneBack','电话簿',0,-372,186,ui.back);
}
