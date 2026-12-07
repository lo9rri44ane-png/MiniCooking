import {mergeFrames} from '../features/merge/MergePage';
import {artwork,selectFrames,plate} from '../features/kitchen/LevelSelection';
import {addPrintBackground} from '../framework/cocos/PrintBackground';
import {roundHudPaths} from '../features/kitchen/RoundHud';
import {Asset, BlockInputEvents, Color, Sprite,SpriteFrame, UITransform} from 'cc';
import {CocosAssets} from '../framework/cocos/CocosAssets';
import {UIService, uiNode, text} from '../framework/cocos/UIService';
import {loadUIPrefabs} from '../framework/cocos/PrefabFactory';
import {loadBreakfastArt} from '../features/kitchen/BreakfastArt';
import {loadKitchenAnimations} from '../features/kitchen/KitchenAnimationLibrary';
import {demo2Keys} from '../features/demo2/Demo2Art';
import type {AssetLease} from '../framework/core/AssetCache';

type Progress=(fraction:number)=>void;
type Job=(report:Progress)=>Promise<void>;
const routes:Record<string,string>={
 'merge-play':'料理台',restaurants:'餐厅选关','kitchen-select':'餐厅选关',kitchen:'餐厅闯关',
 'demo2-select':'装盘选关',demo2:'装盘收纳','harvest-play':'仓鼠囤粮',
 'jigsaw-play':'仓鼠拼拼屋','bubble-play':'泡泡囤粮',diagnostics:'框架检查'
};

// Multiple navigation requests share a load and can retry after a failure.
function shared(run:Job):Job{
 let pending:Promise<void>|undefined,fraction=0;
 const observers=new Set<Progress>();
 return async report=>{
  observers.add(report);report(fraction);
  try{
   if(!pending)pending=run(value=>{fraction=value;observers.forEach(fn=>fn(value));})
    .then(()=>{fraction=1;observers.forEach(fn=>fn(1));}).catch(e=>{pending=undefined;fraction=0;throw e;});
   await pending;
  }finally{observers.delete(report);}
 };
}
export class GamePacks{
 private jobs=new Map<string,Job>();
 private ready=new Set<string>();
 private leases:AssetLease<Asset>[]=[];
 private meter?:Promise<SpriteFrame[]>;
 private disposed=false;
 constructor(private assets:CocosAssets,private ui:UIService){
  const images=new Map<string,Job>();
  const graphic=(path:string)=>{
   let job=images.get(path);
   if(!job){job=shared(async()=>{this.keep(await assets.retain(path+'/spriteFrame',SpriteFrame));});images.set(path,job);}
   return job;
  };
  const many=(jobs:Job[]):Job=>async report=>{
   let done=0;
   for(const job of jobs){if(this.disposed)throw Error('加载已结束');await job(v=>report((done+v)/jobs.length));done++;}
  };
  const counted=(load:(progress:(done:number,total:number)=>void)=>Promise<void>):Job=>
   shared(report=>load((done,total)=>report(done/Math.max(1,total))));
  const prefabs=(ids:Parameters<typeof loadUIPrefabs>[2])=>counted(p=>loadUIPrefabs(assets,p,ids));
  const menuArt=counted(p=>loadBreakfastArt(assets,p,'menu'));
  const collectionArt=shared(many([menuArt,counted(p=>loadBreakfastArt(assets,p,'collection'))]));
  const hamster=counted(p=>loadKitchenAnimations(assets,p,true));
  const actors=counted(p=>loadKitchenAnimations(assets,p));
  this.jobs.set('餐厅选关',prefabs(['LevelSelectPage']));
  this.jobs.set('装盘选关',prefabs(['Demo2SelectPage']));
  this.jobs.set('餐厅闯关',many([prefabs('shared'),collectionArt,counted(p=>loadBreakfastArt(assets,p)),hamster,actors,...roundHudPaths.map(graphic)]));
  this.jobs.set('装盘收纳',many([prefabs('demo2'),prefabs(['ChoicePanel']),collectionArt,hamster,actors,...demo2Keys.map(k=>graphic('art/latest/demo2/'+k))]));
  this.jobs.set('料理台',many([prefabs(['BoardCell','Effects','Chef']),...mergeFrames.map(key=>graphic('art/latest/'+key))]));
  this.jobs.set('仓鼠拼拼屋',many([prefabs(['Board','Effects','ChoicePanel']),menuArt]));
  this.jobs.set('仓鼠囤粮',many([prefabs(['ChoicePanel']),menuArt,hamster]));
  this.jobs.set('泡泡囤粮',many([prefabs(['ChoicePanel']),collectionArt,hamster]));
  this.jobs.set('框架检查',many([prefabs(['DiagnosticsPage']),collectionArt]));
  for(const [name,job] of this.jobs)this.jobs.set(name,shared(async progress=>{await job(progress);this.ready.add(name);}));
  ui.beforePage=id=>this.enter(routes[id]);
 }
 private keep(lease:AssetLease<Asset>){if(this.disposed)lease.release();else this.leases.push(lease);}
 private meterFrames(){
  if(!this.meter)this.meter=Promise.all(['loading-track','loading-fill'].map(async key=>{
   const lease=await this.assets.retain('art/latest/illustrated/'+key+'/spriteFrame',SpriteFrame);
   this.keep(lease);return lease.asset;
  })).catch(error=>{this.meter=undefined;throw error;});
  return this.meter;
 }
 private async enter(name:string|undefined){
  if(!name||this.ready.has(name)||this.disposed)return;
  const size=this.ui.safe.getComponent(UITransform)!.contentSize;
  const modal=uiNode(this.ui.overlays,'GamePackProgress',0,0,size.width,size.height);
  modal.addComponent(BlockInputEvents);
  addPrintBackground(modal,size.width,size.height);
  let skin,meter;try{[skin,meter]=await Promise.all([selectFrames(['sheet']),this.meterFrames()]);}catch(e){modal.destroy();throw e;}
  if(this.disposed||!modal.isValid)return;
  const card=plate(modal,'GamePackCard',skin.get('sheet')!,0,0,500,174);
  card.setScale(Math.min(1,size.width/540,size.height/210),Math.min(1,size.width/540,size.height/210),1);
  text(card,'正在准备'+name,0,42,470,45,26).color=new Color(94,52,22);
  artwork(card,'ProgressBar',meter[0],0,-5,356,45);
  const bar=artwork(card,'ProgressFill',meter[1],0,-5,356,45).getComponent(Sprite)!;
  bar.trim=false;bar.type=Sprite.Type.FILLED;bar.fillType=Sprite.FillType.HORIZONTAL;bar.fillStart=0;bar.fillRange=0;
  const amount=text(card,'0%',0,-48,180,40,20);amount.color=new Color(94,52,22);
  try{await this.jobs.get(name)!(value=>{
   if(this.disposed||!modal.isValid)return;
   bar.fillRange=value;
   amount.string=Math.floor(value*100)+'%';
  });}catch(e){if(!this.disposed)this.ui.notify('资源加载失败，点击玩法可重试');throw e;}
  finally{if(modal.isValid)modal.destroy();}
 }
 dispose(){this.disposed=true;this.ui.beforePage=undefined;this.leases.forEach(l=>l.release());this.leases=[];}
}
