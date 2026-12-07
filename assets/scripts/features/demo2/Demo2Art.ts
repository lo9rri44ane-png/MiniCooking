import{Node,resources,SpriteFrame,Sprite,UITransform,Color,Graphics}from'cc';
import{CocosAssets}from'../../framework/cocos/CocosAssets';
import type{AssetLease}from'../../framework/core/AssetCache';
import{uiNode}from'../../framework/cocos/UIService';
import{retainPrefabBinding}from'../../framework/cocos/PrefabFactory';
import{FOOD_KEYS}from'./Presentation';
export const demo2Keys=[...Object.values(FOOD_KEYS),'window','guide','board-floor-a','board-floor-b','order-bubble-single','order-bubble-double','grip','locked-parcel',
 ...['square','bar','l'].flatMap(shape=>['red','yellow','green','blue'].map(color=>'tray-'+shape+'-'+color))];
const controls={sheet:'round-hud/sheet',header:'ui/shared/header',joy:'round-hud/joy',sad:'round-hud/sad',undo:'select/select-back',check:'select/check'};
export class Demo2Art{
 private assets=new CocosAssets();private frames=new Map<string,SpriteFrame>();private leases:AssetLease<SpriteFrame>[]=[];private closed=false;
 async load():Promise<void>{
  try{for(const key of demo2Keys){
   const lease=await this.assets.retain('art/latest/demo2/'+key+'/spriteFrame',SpriteFrame);
   if(this.closed){lease.release();throw Error('装盘收纳画面已关闭');}
   this.leases.push(lease);this.frames.set(key,lease.asset);
  }
  // The menu and reward sheets share these resource frames across page transitions.
  await Promise.all(Object.entries(controls).map(async([key,path])=>{
   const resource='art/latest/'+path+'/spriteFrame';
   const frame=resources.get(resource,SpriteFrame)??await new Promise<SpriteFrame>((resolve,reject)=>resources.load(resource,SpriteFrame,(err,f)=>err?reject(err):resolve(f)));
   this.frames.set(key,frame);
  }));
  }catch(e){this.dispose();throw e;}
 }
 frame(key:keyof typeof controls){return this.frames.get(key)!;}
 image(parent:Node,name:string,key:string,x:number,y:number,w:number,h:number):Node{const frame=this.frames.get(key);if(!frame)throw Error('Demo2缺少美术 '+key);const n=parent.getChildByName(name)||uiNode(parent,name,x,y,w,h);n.active=true;retainPrefabBinding(n);n.setPosition(x,y);const g=n.getComponent(Graphics);if(g)g.enabled=false;const old=n.getComponent(Sprite);if(old)old.enabled=false;const visual=n.getChildByName('ArtVisual')||uiNode(n,'ArtVisual',0,0,w,h);retainPrefabBinding(visual);const s=visual.getComponent(Sprite)||visual.addComponent(Sprite);s.spriteFrame=frame;s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;s.color=new Color(255,255,255,255);const size=frame.originalSize,k=Math.min(w/size.width,h/size.height);n.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);visual.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);return n;}
 dispose():void{if(this.closed)return;this.closed=true;this.leases.forEach(l=>l.release());this.leases=[];this.frames.clear();this.assets.close();}
}
