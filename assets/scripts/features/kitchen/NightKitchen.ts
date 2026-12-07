import {BlockInputEvents,Node,resources,SpriteFrame,sys,tween,Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {coverScreen} from '../../framework/cocos/ScreenBackdrop';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {parse} from '../merge/MergeRules';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {cast,newWeek} from './FirstWeek';
import {readHomeTime} from './HomeClock';
import {KitchenSound} from './KitchenSound';
import {label} from './KitchenUI';
import {artwork,hit,plate} from './LevelSelection';
import {dinnerGuests,dishCost,nightDishes,serveDinner} from './NightKitchenRules';
import {showReceived} from './RewardSheet';
import {locked} from './TownRules';
import {venueName} from './TownStationRules';
import {loadStationArt,showWorkstations,type TownWork} from './TownWorkstations';

const faces=['rabbit','bear','otter','fox','magpie'].map(name=>'home/social/'+name);
const read=()=>parse(sys.localStorage.getItem(mergeSaveKey),Date.now());
export async function openNightKitchen(parent:Node,skin:Map<string,SpriteFrame>,notify:(s:string)=>void,onClose:()=>void,launch:TownWork){
 const keys=['home/outing/night-counter','merge/peanut',...faces,...nightDishes.map(d=>d.icon),...cast.map((_,i)=>'home/social/item-'+(i+7))];
 const [entries,stations]=await Promise.all([Promise.all(keys.map(async key=>{
  const path='art/latest/'+key+'/spriteFrame';
  const frame=resources.get(path,SpriteFrame)??await new Promise<SpriteFrame>((ok,no)=>resources.load(path,SpriteFrame,(err,f)=>err?no(err):ok(f)));
  return [key,frame] as const;
 })),loadStationArt('night')]);
 const frames=new Map(entries);
 if(!parent.isValid)return;
 const page=uiNode(parent,'TownVisit-night',0,0,720,1280);
 page.addComponent(BlockInputEvents);
 const draw=(host:Node,name:string,key:string,x:number,y:number,w:number,h:number)=>artwork(host,name,frames.get(key)!,x,y,w,h);
 coverScreen(draw(page,'NightRoom','home/outing/night-counter',0,0,720,1280));
 const title=artwork(page,'KitchenSign',skin.get('header')!,0,548,322,76);
 const sign=label(title,'渡口夜厨房',0,0,285,58,34);sign.isBold=true;
 const sound=new KitchenSound();
 let day=readHomeTime().day,guest=0,dish=0,working=false,closed=false,content:Node;
 function button(host:Node,name:string,text:string,x:number,y:number,w:number,run:()=>void,primary=false){
  return illustratedButton(host,name,text,x,y,w<210?'compact':primary?'primary':'secondary',run);
 }
 const clock=setInterval(()=>{if(readHomeTime().day!==day&&!working)render();},1000);
 function close(){
  if(closed)return;closed=true;clearInterval(clock);sound.dispose();
  page.removeFromParent();page.destroy();onClose();
 }
 illustratedNav(page,'LeavePlace','地图',255,550,close);
 function render(){
  if(content){content.removeFromParent();content.destroy();}
  content=uiNode(page,'NightService',0,0,720,1280);
  day=readHomeTime().day;
  const account=read(),w=account.week??newWeek(),last=w.life?.service;
  sign.string=venueName('night',day,w);
  showWorkstations(content,stations,skin.get('header')!,()=>({day:readHomeTime().day,week:read().week??newWeek()}),route=>{if(!working)launch(route);},notify);
  const nightGate=locked('night',day,w);
  if(nightGate){
   draw(content,'CounterCook',faces[3],62,18,200,210);
   const opening=plate(content,'KitchenHours',skin.get('sheet')!,0,-393,587,219);
   label(opening,'今日早餐档 · 秋芩值班',0,36,486,58,32).isBold=true;
   label(opening,day<7?'第七天开夜灶，街坊一起上桌':nightGate+'后开夜灶',0,-38,475,55,24);
   return;
  }
  const served=last?.day===day,guests=dinnerGuests(w,day);
  guest=served?(last.guest??guests[0]):guests.includes(guest)?guest:guests[0];
  if(served)dish=last.dish;
  const guestArt=draw(content,'SupperGuest',faces[guest],95,20,174,185);
  guestArt.setScale(.96,.96,1);tween(guestArt).to(.24,{scale:Vec3.ONE},{easing:'sineOut'}).start();
  const desk=plate(content,'ServiceMenu',skin.get('sheet')!,0,-377,648,398);
  const mode=w.choices[5]===1?'预约晚餐桌':'邻里轮班桌';
  label(desk,mode+' · 第 '+day+' 天',0,137,590,51,30).isBold=true;
  if(served){
   draw(content,'ServedMeal',nightDishes[dish].icon,44,-66,100,93);
   draw(desk,'MenuStamp',nightDishes[dish].icon,-194,22,112,112);
   label(desk,cast[guest][0]+'的'+nightDishes[dish].name,64,48,368,56,30).isBold=true;
   label(desk,'已开席 '+last.times+' 天',65,-12,346,44,23);
   button(desk,'FinishDinner','收好菜单',0,-116,225,close,true);return;
  }
  if(guests.length===2){
   guests.forEach((person,i)=>{
    const seat=button(content,'Seat-'+person,cast[person][0],(i-.5)*210,-125,191,()=>{
     if(!working){guest=person;render();}
    });
    if(person===guest)artwork(seat,'SelectedSeat',skin.get('check')!,49,13,22,21);
   });
  }else{
   const ticket=plate(content,'DutyTicket',skin.get('header')!,0,-125,234,53);
   label(ticket,'今日轮值 · '+cast[guest][0],0,0,217,44,23);
  }
  nightDishes.forEach((recipe,i)=>{
   const card=artwork(desk,'Dish-'+i,skin.get('sheet')!,(i-1)*190,36,165,139);
   draw(card,'DishIcon',recipe.icon,0,18,67,67);
   label(card,recipe.name,0,-37,123,34,22).isBold=true;
   if(dish===i)artwork(card,'SelectedDish',skin.get('check')!,47,44,25,24);
   hit(card,()=>{if(!working){dish=i;render();}});
  });
  const chosen=nightDishes[dish],ingredient=chosen.ingredient?'  ·  '+chosen.ingredient+' ×1':'';
  draw(desk,'RecipePrice','merge/peanut',-132,-63,38,38);
  label(desk,chosen.price+' 花生'+ingredient,32,-64,291,42,23);
  const action=button(desk,'ServeNightMeal','开火上菜',0,-130,245,()=>{
   if(working)return;
   const current=read(),week=current.week??newWeek(),today=readHomeTime().day;
   if(day!==today){render();notify('已换班，请看看今日菜单');return;}
   const need=dishCost(week,dish,current.peanuts);if(need){notify(need);return;}
   working=true;action.active=false;sound.play('cook_mix');
   const food=draw(content,'CookingDish',chosen.icon,0,-305,100,93);
   food.setScale(.45,.45,1);
   tween(food).to(.32,{position:new Vec3(0,-76),scale:Vec3.ONE},{easing:'quadOut'})
    .by(.13,{angle:-7}).by(.22,{angle:14}).by(.12,{angle:-7}).to(.22,{position:new Vec3(44,-66)},{easing:'sineOut'}).call(()=>{
     if(closed||!page.isValid)return;
     working=false;
     try{
      const latest=read();if(day!==readHomeTime().day)throw Error('已换班，请看看今日菜单');
      const result=serveDinner(latest.week??newWeek(),latest.peanuts,day,dish,guest);
      sys.localStorage.setItem(mergeSaveKey,JSON.stringify({...latest,peanuts:result.peanuts,week:result.week}));
      sound.play('order_done');render();
      if(result.gift)showReceived(page,[{name:result.gift,amount:1,icon:frames.get('home/social/item-'+(guest+7))!}],skin.get('sheet')!,skin.get('header')!,skin.get('primary')!);
      else notify(cast[guest][0]+'亲密度 +1');
     }catch(e){render();notify(e instanceof Error?e.message:String(e));}
    }).start();
  },true);
 }
 render();return close;
}
