import {Node,resources,SpriteFrame,UITransform} from 'cc';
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
 const width=node.getComponent(UITransform)!.width;
 roundImage(node,'reward_icon',-width*(chestnut ? .33 : .31),0,35,35,'RewardVideoIcon');
 if(chestnut)roundImage(node,'nut',-width*.13,0,37,37,'RewardChestnut');
 const font=title.length>3?23:30;
 label(node,title,width*(chestnut ? .19 : .11),0,width*(chestnut ? .47 : .59),50,font,'#4E3828').isBold=true;
 hit(node,activate);return node;
}

export function rewardProp(parent:Node,id:'undo'|'overtime',name:string,x:number,y:number,activate:()=>void){
 const node=uiNode(parent,name,x,y,187,63);
 const face=roundImage(node,'propBase',0,0,187,63,'PropPlate'),width=face.getComponent(UITransform)!.width;
 roundImage(face,'reward_icon',-width*.28,0,30,31,'RewardVideoIcon');
 if(id==='undo')roundImage(face,'undo',width*.13,0,40,34,'UndoArrow');
 else{
  roundImage(face,'paw',-1,0,29,29,'SettingsPaw');
  label(face,'+3',width*.23,0,48,36,25,'#553823').isBold=true;
 }
 hit(node,activate);
 return node;
}
