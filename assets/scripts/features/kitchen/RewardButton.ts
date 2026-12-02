import {Node,resources,SpriteFrame} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {roundImage} from './RoundHud';
import {hit} from './LevelSelection';
import {label} from './KitchenUI';

export function preloadRewardButton():Promise<SpriteFrame[]>{
 return Promise.all(['primary','reward-icon'].map(key=>{
  const path='art/latest/'+(['nut','reward-icon'].includes(key)?'ui/shared/':'round-hud/')+key+'/spriteFrame';
  return resources.get(path,SpriteFrame)||new Promise<SpriteFrame>((resolve,reject)=>
   resources.load(path,SpriteFrame,(error,frame)=>error?reject(error):resolve(frame)));
 }));
}
/** Shared artwork and layout for rewarded actions across the collection. */
export function rewardButton(parent:Node,x:number,y:number,title:string,activate:()=>void,chestnut=false){
 const node=roundImage(parent,'primary',x,y,317,77,'RewardButton');
 roundImage(node,'reward_icon',chestnut?-71:-59,0,51,44,'RewardVideoIcon');
 if(chestnut)roundImage(node,'nut',0,0,50,50,'RewardChestnut');
 label(node,title,chestnut?64:28,0,chestnut?70:135,56,32,'#FFFFFF').isBold=true;
 hit(node,activate);return node;
}

export function rewardProp(parent:Node,id:'undo'|'overtime',name:string,x:number,y:number,activate:()=>void){
 const node=uiNode(parent,name,x,y,180,60);
 roundImage(node,'propBase',0,0,180,60,'PropPlate');
 roundImage(node,'reward_icon',-48,0,35,35,'RewardVideoIcon');
 if(id==='undo')roundImage(node,'undo',18,0,44,36,'UndoArrow');
 else{
  roundImage(node,'paw',0,0,39,35,'SettingsPaw');
  roundImage(node,'plusThree',41,0,43,32,'ExtraSteps');
 }
 hit(node,activate);
 return node;
}
