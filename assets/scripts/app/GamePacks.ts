import {mergeFrames} from '../features/merge/MergePage';
import {selectFrames,plate} from '../features/kitchen/LevelSelection';
import {addPrintBackground} from '../framework/cocos/PrintBackground';
import {roundHudPaths} from '../features/kitchen/RoundHud';
import {Asset, BlockInputEvents, Color, Graphics, JsonAsset, Node, SpriteFrame, UITransform} from 'cc';
import {CocosAssets} from '../framework/cocos/CocosAssets';
import {UIService, uiNode, box, text} from '../framework/cocos/UIService';
import {loadUIPrefabs} from '../framework/cocos/PrefabFactory';
import {loadBreakfastArt} from '../features/kitchen/BreakfastArt';
import {loadKitchenAnimations} from '../features/kitchen/KitchenAnimationLibrary';
import {demo2Keys} from '../features/demo2/Demo2Art';
import {harvestPaths} from '../features/harvest/HarvestPage';
import {jigsawPaths} from '../features/jigsaw/JigsawPage';
import type {AssetLease} from '../framework/core/AssetCache';

type Progress=(fraction:number)=>void;
type Job=(report:Progress)=>Promise<void>;
const routes:Record<string,string>={
 'merge-play':'料理台',restaurants:'餐厅闯关','kitchen-select':'餐厅闯关',kitchen:'餐厅闯关',
 'demo2-select':'装盘收纳',demo2:'装盘收纳',harvest:'仓鼠囤粮','harvest-play':'仓鼠囤粮',
 'jigsaw-play':'仓鼠拼拼屋'
};

// Each job owns a single pending request. Foreground and background subscribe to the same progress.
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
 private timer:ReturnType<typeof setTimeout>|undefined;
 private disposed=false;
 constructor(assets:CocosAssets,private ui:UIService){
  const images=new Map<string,Job>();
  const graphic=(path:string)=>{
   let job=images.get(path);
   if(!job){job=shared(async()=>{this.keep(await assets.retain(path+'/spriteFrame',SpriteFrame));});images.set(path,job);}
   return job;
  };
  const many=(jobs:Job[]):Job=>async report=>{
   let done=0;
   // Keep background decoding bounded; let an explicitly opened game load alongside it.
   for(const job of jobs){if(this.disposed)throw Error('加载已结束');await job(v=>report((done+v)/jobs.length));done++;}
  };
  const counted=(load:(progress:(done:number,total:number)=>void)=>Promise<void>):Job=>
   shared(report=>load((done,total)=>report(done/Math.max(1,total))));
  const actors=counted(p=>loadKitchenAnimations(assets,p));
  this.jobs.set('餐厅闯关',many([counted(p=>loadBreakfastArt(assets,p)),actors,...roundHudPaths.map(graphic)]));
  this.jobs.set('装盘收纳',many([counted(p=>loadUIPrefabs(assets,p,'demo2')),actors,...demo2Keys.map(k=>graphic('art/latest/demo2/'+k))]));
  this.jobs.set('料理台',many(mergeFrames.map(key=>graphic('art/latest/'+key))));
  this.jobs.set('仓鼠拼拼屋',many(jigsawPaths.map(graphic)));
  this.jobs.set('仓鼠囤粮',async report=>{
   const dir='art/latest/harvest/butterfly/';
   const fields=await assets.retain(dir+'pixel-fields',JsonAsset);const count=fields.asset.json.length;this.keep(fields);
   this.keep(await assets.retain(dir+'campaign',JsonAsset));
   await many(harvestPaths(count).map(graphic))(report);
  });
  for(const [name,job] of this.jobs)this.jobs.set(name,shared(async progress=>{await job(progress);this.ready.add(name);}));
  ui.beforePage=id=>this.enter(routes[id]);
 }
 private keep(lease:AssetLease<Asset>){if(this.disposed)lease.release();else this.leases.push(lease);}
 private async enter(name:string|undefined){
  if(!name||this.ready.has(name)||this.disposed)return;
  const size=this.ui.safe.getComponent(UITransform)!.contentSize;
  const modal=uiNode(this.ui.overlays,'GamePackProgress',0,0,size.width,size.height);
  modal.addComponent(BlockInputEvents);
  addPrintBackground(modal,size.width,size.height);
  let skin;try{skin=await selectFrames(['sheet']);}catch(e){modal.destroy();throw e;}
  if(this.disposed||!modal.isValid)return;
  const card=plate(modal,'GamePackCard',skin.get('sheet')!,0,0,500,174);
  card.setScale(Math.min(1,size.width/540,size.height/210),Math.min(1,size.width/540,size.height/210),1);
  text(card,'正在准备'+name,0,42,470,45,26).color=new Color(94,52,22);
  const bar=uiNode(card,'ProgressBar',0,-7,380,16).addComponent(Graphics);
  const amount=text(card,'0%',0,-48,180,40,20);amount.color=new Color(94,52,22);
  try{await this.jobs.get(name)!(value=>{
   if(this.disposed||!modal.isValid)return;
   bar.clear();bar.fillColor=new Color(161,106,44);bar.roundRect(-190,-8,380,16,8);bar.fill();
   if(value>0){const w=380*value;bar.fillColor=new Color(255,179,43);bar.roundRect(-190,-8,w,16,Math.min(w/2,8));bar.fill();}
   amount.string=Math.floor(value*100)+'%';
  });}catch(e){if(!this.disposed)this.ui.notify('资源加载失败，点击玩法可重试');throw e;}
  finally{if(modal.isValid)modal.destroy();}
 }
 background(){
  const queue=['仓鼠拼拼屋','仓鼠囤粮','装盘收纳','餐厅闯关'];
  const next=async()=>{
   if(this.disposed||!queue.length)return;
   const name=queue.shift()!;
   try{await this.jobs.get(name)!(()=>{});}catch(e){if(!this.disposed)console.warn(name+' 后台加载未完成',e);}
   if(!this.disposed)this.timer=setTimeout(next,350);
  };
  this.timer=setTimeout(next,1200);
 }
 dispose(){this.disposed=true;clearTimeout(this.timer);this.ui.beforePage=undefined;this.leases.forEach(l=>l.release());this.leases=[];}
}
