import type {PlatformAdapter} from '../../framework/platform/PlatformAdapter';
import { townMap } from './TownMap';
import {hamsterHome} from './HamsterHome';
import {levelSelection} from './LevelSelection';
import {gameBannerMenu} from './GameBannerMenu';
import {places,type Place} from './TownRules';
import {globalLevelNumber,hasPerfectClear,campaignResultRevision} from './CampaignPresentation';
import {gmAccess} from './GMAccess';
import {breakfastImage,breakfastSurface,hasBreakfastArt} from './BreakfastArt';
import {uiNode} from '../../framework/cocos/UIService';
import {Node,Button,UIOpacity,Sprite} from 'cc';
import {UIService} from '../../framework/cocos/UIService';
import type {PageView} from '../../framework/cocos/UIService';
import {CampaignStore} from './CampaignStore';
import {RESTAURANTS,CAMPAIGN_LEVELS} from './CampaignData';
import type {Level} from './Rules';
import {EnergyBank} from './Energy';
import {resetKitchenSave} from './GameSaveReset';
import {gmPanel,gmButton,palette,rect,label,action,root,energyWidget,choicePanel,pageArt,pageHeading} from './KitchenUI';
export function registerCampaignNavigation(ui:UIService,store:CampaignStore,bank:EnergyBank,enter:(level:Level)=>void,openSettings:(page:Node)=>void,platform:PlatformAdapter):{home:()=>Promise<PageView>;levelsFor:(level:Level)=>void;restaurants:()=>void}{
 let restaurantIndex=0,pageIndex=0;
 const go=(id:string)=>{void ui.go(id).catch(e=>ui.notify(String(e)));};
 const tryEnter=(level:Level)=>{try{if(store.error)throw Error(store.error);if(!store.canPlay(level.id))throw Error('请先完成前一关，再挑战这一关');if(bank.error)throw Error(bank.error);if(bank.snapshot().value<1)throw Error('体力不足，请等待恢复等待自然恢复');enter(level);}catch(e){ui.notify(String(e));}};
 let bookOffset=0;
 const collection=()=>gameBannerMenu(go,bookOffset,y=>{bookOffset=y;},openSettings,s=>ui.notify(s));
 ui.register('demo-select',collection);
 const town=(place?:Place)=>townMap(()=>go('home'),message=>ui.notify(message),platform,go,place);
 ui.register('home-outing',()=>town());
 for(const place of Object.keys(places) as Place[])ui.register('town-'+place,()=>town(place));
 const gm=(n:Node)=>{if(!gmAccess.enabled)return;return gmPanel(n,'餐厅进度 GM','开放只改变关卡访问，不伪造通关。\n清档会删除本游戏进度，须再次确认。',[
  {title:'开放全部餐厅与关卡（GM）',run:()=>{try{store.setDebugAll(true);go('kitchen-select');}catch(e){ui.notify(String(e));}}},
  {title:'清档 · 重置存档',run:()=>gmPanel(n,'确认清档？','将清除通关成绩、全部引导与GM标记，\n体力重置为10，回到第一家餐厅第1关。\n保留音乐音效设置及其他存档；此操作不可撤销。',[
   {title:'确认清档 · 重新开始',run:()=>{try{gmAccess.require();resetKitchenSave(store,bank);gmAccess.set(false);restaurantIndex=0;pageIndex=0;go('kitchen-select');}catch(e){ui.notify(String(e));}}},
   {title:'取消 · 保留存档',run:()=>{}}
  ])}
 ]);};
 const select=()=>{
  if(!store.restaurantUnlocked(RESTAURANTS[restaurantIndex]?.id||''))({restaurantIndex,pageIndex}=store.accessibleSelection(restaurantIndex,pageIndex));
  const r=RESTAURANTS[restaurantIndex],levels=r.levelIds.slice(pageIndex*10,pageIndex*10+10).map(id=>CAMPAIGN_LEVELS.find(l=>l.id===id)!);
  const nextId=r.levelIds.find(id=>store.canPlay(id)&&!store.cleared(id));
  return levelSelection('CampaignSelect','restaurant',levels.map(l=>({
   number:globalLevelNumber(l.id,RESTAURANTS),locked:!store.canPlay(l.id),cleared:store.cleared(l.id),perfect:hasPerfectClear(store.result(l.id,campaignResultRevision(l)),l.optimal??0),current:l.id===nextId,run:()=>tryEnter(l)
  })),()=>go('town-night'),{trophyHint:()=>ui.notify('最优通关获得'),page:pageIndex,pages:Math.ceil(r.levelIds.length/10),changePage:i=>{pageIndex=i;go('kitchen-select');},
   tab:{title:r.name,run:()=>{const next=(restaurantIndex+1)%RESTAURANTS.length;
    if(!store.restaurantUnlocked(RESTAURANTS[next].id)){ui.notify('通关当前餐厅后解锁'+RESTAURANTS[next].name);return;}
    restaurantIndex=next;const i=RESTAURANTS[next].levelIds.findIndex(id=>!store.cleared(id));pageIndex=i<0?7:Math.floor(i/10);go('kitchen-select');}},
   extra:n=>{if(gmAccess.enabled)gmButton(n,'ProgressGM','进度 GM',-600,()=>gm(n));}
  });
 };
 ui.register('kitchen-select',select);ui.register('restaurants',select);
 return {restaurants:()=>go('kitchen-select'),home:()=>hamsterHome(()=>go('merge-play'),()=>go('home-outing'),openSettings,message=>ui.notify(message)),levelsFor:(level)=>{restaurantIndex=Math.max(0,RESTAURANTS.findIndex(r=>r.id===level.restaurantId));pageIndex=Math.floor(((level.stageNumber||1)-1)/10);go('kitchen-select');}};
}
