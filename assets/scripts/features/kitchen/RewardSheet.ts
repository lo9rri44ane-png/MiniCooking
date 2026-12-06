import {tween,Vec3,BlockInputEvents,Color,Graphics,Node,SpriteFrame} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {artwork,hit,plate} from './LevelSelection';
import {label} from './KitchenUI';

export function rewardSheet(parent:Node,id:string,title:string,height:number,skin:SpriteFrame,header:SpriteFrame){
 const overlay=uiNode(parent,id,0,0,720,1280);overlay.addComponent(BlockInputEvents);
 const shade=overlay.addComponent(Graphics);shade.fillColor=new Color(55,37,24,154);shade.rect(-360,-640,720,1280);shade.fill();
 const sheet=plate(overlay,'Sheet',skin,0,0,590,height);
 plate(sheet,'Heading',header,0,height/2-38,346,72);
 label(sheet,title,0,height/2-38,316,65,36,'#62452F').isBold=true;
 return {overlay,sheet};
}
export type Received={name:string;amount:number;icon:SpriteFrame};
export function showReceived(parent:Node,items:Received[],skin:SpriteFrame,header:SpriteFrame,primary:SpriteFrame){
 const {overlay,sheet}=rewardSheet(parent,'ReceivedItems','获得物品',490,skin,header);
 items.forEach((item,i)=>{
  const x=(i-(items.length-1)/2)*170;
  const icon=artwork(sheet,'RewardItem',item.icon,x,43,112,112);icon.setScale(.68,.68,1);
  tween(icon).delay(i*.08).to(.22,{scale:Vec3.ONE},{easing:'backOut'}).start();
  label(sheet,item.name+' ×'+item.amount,x,-59,168,54,24,'#62452F').isBold=true;
 });
 const done=plate(sheet,'ReceiptDone',primary,0,-165,250,62);
 label(done,'收下',0,0,230,52,26,'#FFFFFF').isBold=true;
 hit(done,()=>{overlay.removeFromParent();overlay.destroy();});
}
