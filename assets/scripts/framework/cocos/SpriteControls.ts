import {Button,Node,Sprite,SpriteFrame,UITransform} from 'cc';
import {playUIFeedback,uiNode} from './UIService';

export function artwork(parent:Node,name:string,frame:SpriteFrame,x:number,y:number,width:number,height:number){
 const size=frame.originalSize,k=Math.min(width/size.width,height/size.height);
 const n=uiNode(parent,name,x,y,size.width*k,size.height*k),s=n.getComponent(Sprite)??n.addComponent(Sprite);
 s.type=Sprite.Type.SIMPLE;s.spriteFrame=frame;s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;
 n.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);return n;
}
export function hit(n:Node,run:()=>void){if(!n.getComponent(Button))n.addComponent(Button);n.on(Button.EventType.CLICK,()=>{playUIFeedback();run();});}
