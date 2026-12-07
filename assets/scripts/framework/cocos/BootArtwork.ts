import {Color,isValid,Node,Sprite,SpriteFrame,UITransform,view} from 'cc';
import type {CocosAssets} from './CocosAssets';
import {coverScreen} from './ScreenBackdrop';
import {text,uiNode} from './UIService';

/** The poster is a full-bleed scene. Only the UI and the genuine work-completion value use the HUD coordinates. */
export function createBootArtwork(parent:Node,assets:CocosAssets){
 const root=uiNode(parent,'BootPresentation',0,0,720,1280);
 const foreground=uiNode(root,'BootHUD',0,0,720,1280);
 const scaleHud=()=>{const v=view.getVisibleSize(),k=Math.min(v.width/720,v.height/1280);foreground.setScale(k,k,1);};
 scaleHud();view.on('canvas-resize',scaleHud);view.on('design-resolution-changed',scaleHud);
 const status=text(foreground,'准备厨房',0,-541,295,38,20);
 status.node.name='BootLoadingStatus';status.color=new Color(83,57,34);
 const percent=text(foreground,'0%',0,-468,148,43,23);
 percent.node.name='BootProgressNumber';percent.color=new Color(66,47,31);percent.isBold=true;
 const leases:(()=>void)[]=[];
 let disposed=false,value=0,fill:Sprite|undefined;
 root.once(Node.EventType.NODE_DESTROYED,()=>{
  disposed=true;view.off('canvas-resize',scaleHud);view.off('design-resolution-changed',scaleHud);
  for(const release of leases)release();
 });
 async function picture(host:Node,name:string,path:string,y:number,width:number,height:number,order:number){
  const lease=await assets.retain('art/latest/'+path+'/spriteFrame',SpriteFrame);
  if(disposed||!isValid(root,true)){lease.release();return;}
  leases.push(()=>lease.release());
  const frame=lease.asset,size=frame.originalSize,k=Math.min(width/size.width,height/size.height);
  const n=uiNode(host,name,0,y,size.width*k,size.height*k),sprite=n.addComponent(Sprite);
  sprite.trim=false;sprite.spriteFrame=frame;sprite.sizeMode=Sprite.SizeMode.CUSTOM;
  n.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);n.setSiblingIndex(order);
  return sprite;
 }
 const ready=Promise.all([
  picture(root,'BootPoster','backgrounds/loading',0,720,1280,0).then(sprite=>{if(sprite)coverScreen(sprite.node);}),
  picture(foreground,'BootLogo','illustrated/loading-logo',390,460,244,0),
  picture(foreground,'LoadingProgress','illustrated/loading-track',-468,506,60,0),
  picture(foreground,'BootFill','illustrated/loading-fill',-468,506,60,0).then(sprite=>{
   if(!sprite)return;fill=sprite;fill.type=Sprite.Type.FILLED;fill.fillType=Sprite.FillType.HORIZONTAL;fill.fillStart=0;fill.fillRange=value/100;
  }),
  picture(foreground,'BootStatusPaper','ui/shared/header',-541,352,62,0),
 ]).then(()=>{
  if(disposed||!isValid(root,true))return;
  const track=foreground.getChildByName('LoadingProgress')!;
  track.setSiblingIndex(0);fill!.node.setSiblingIndex(1);
  status.node.setSiblingIndex(foreground.children.length-1);percent.node.setSiblingIndex(foreground.children.length-1);
 });
 function show(next:number,stage:string,done:number,total:number){
  if(disposed||!isValid(root,true))return;
  value=next;if(fill)fill.fillRange=next/100;
  percent.string=Math.floor(next)+'%';status.string=stage+' '+done+'/'+total;
 }
 return {node:root,ready,show};
}
