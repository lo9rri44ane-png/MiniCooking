import {Node,resources,Sprite,SpriteFrame,UITransform} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';

const path='art/latest/home/social/paper/spriteFrame';
let loading:Promise<SpriteFrame>|undefined;

export function homePaper(parent:Node,name:string,fallback:SpriteFrame,x:number,y:number,width:number,height:number){
 const ready=resources.get(path,SpriteFrame),panel=uiNode(parent,name,x,y,width,height);
 function border(frame:SpriteFrame){
  frame.insetLeft=frame.insetRight=26;frame.insetTop=frame.insetBottom=26;
  return frame;
 }
 const sprite=panel.getComponent(Sprite)??panel.addComponent(Sprite);
 sprite.spriteFrame=ready?border(ready):fallback;sprite.type=Sprite.Type.SLICED;sprite.sizeMode=Sprite.SizeMode.CUSTOM;
 panel.getComponent(UITransform)!.setContentSize(width,height);
 if(ready)return panel;
 if(!loading){
  loading=new Promise<SpriteFrame>((ok,no)=>resources.load(path,SpriteFrame,(error,frame)=>error?no(error):ok(border(frame))))
   .catch(error=>{loading=undefined;throw error;});
 }
 void loading.then(frame=>{if(panel.isValid){sprite.spriteFrame=frame;panel.getComponent(UITransform)!.setContentSize(width,height);}}).catch(()=>{});
 return panel;
}
