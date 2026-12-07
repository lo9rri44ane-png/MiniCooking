import {tween,Vec3,BlockInputEvents,Color,Graphics,Node,SpriteFrame,UITransform} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {illustratedButton} from '../../framework/cocos/IllustratedControls';
import {coverShade} from '../../framework/cocos/ScreenBackdrop';
import {artwork,hit,plate} from './LevelSelection';
import {label} from './KitchenUI';

export function rewardSheet(parent:Node,id:string,title:string,height:number,skin:SpriteFrame,header:SpriteFrame){
 const overlay=uiNode(parent,id,0,0,720,1280);overlay.addComponent(BlockInputEvents);
 const shade=overlay.addComponent(Graphics);shade.fillColor=new Color(55,37,24,154);shade.rect(-360,-640,720,1280);shade.fill();
 coverShade(overlay);
 const sheet=plate(overlay,'Sheet',skin,0,0,590,height);
 const heading=plate(sheet,'Heading',header,0,height/2-38,346,72);
 const face=heading.getComponent(UITransform)!;
 const caption=label(heading,title,0,0,face.width*.80,face.height*.70,34,'#62452F');
 caption.isBold=true;caption.enableWrapText=false;
 return {overlay,sheet};
}
export type Received={name:string;amount:number;icon:SpriteFrame};
export function showReceived(parent:Node,items:Received[],skin:SpriteFrame,header:SpriteFrame,_primary:SpriteFrame){
 const rows=Math.ceil(items.length/3),height=490+Math.max(0,rows-1)*154;
 const {overlay,sheet}=rewardSheet(parent,'ReceivedItems','获得物品',height,skin,header);
 items.forEach((item,i)=>{
  const row=Math.floor(i/3),count=Math.min(3,items.length-row*3),x=(i%3-(count-1)/2)*170,y=43+(rows-1)*77-row*154;
  const icon=artwork(sheet,'RewardItem',item.icon,x,y,112,112);icon.setScale(.68,.68,1);
  tween(icon).delay(i*.08).to(.22,{scale:Vec3.ONE},{easing:'backOut'}).start();
  label(sheet,item.name+' ×'+item.amount,x,y-93,168,50,23,'#62452F').isBold=true;
 });
 illustratedButton(sheet,'ReceiptDone','收下',0,80-height/2,'primary',()=>{overlay.removeFromParent();overlay.destroy();});
}
