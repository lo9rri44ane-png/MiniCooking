import {Node,resources,SpriteFrame} from 'cc';
import {artwork,hit,plate} from './LevelSelection';
import {label} from './KitchenUI';

const textures={
 resting:'round-hud/resting',stocked:'round-hud/stocked',sheet:'round-hud/sheet',primary:'round-hud/primary',secondary:'round-hud/secondary',reward_icon:'ui/shared/reward-icon',close:'round-hud/close',nut:'ui/shared/nut',notice:'round-hud/notice',joy:'round-hud/joy',steps:'round-hud/steps',full:'round-hud/full',sad:'round-hud/sad',
 pause:'round-hud/pause',level:'round-hud/level',counter:'round-hud/sheet',trophy:'select/perfect-trophy',
 undo:'restaurant/undo',plusThree:'restaurant/plus-three',paw:'ui/shared/settings-paw',propBase:'ui/shared/prop-base',opening:'round-hud/opening'
};
export const roundHudPaths=Object.values(textures).map(path=>'art/latest/'+path);
export function roundImage(parent:Node,key:keyof typeof textures,x:number,y:number,w:number,h:number,name:string){
 const path='art/latest/'+textures[key]+'/spriteFrame';
 const frame=resources.get(path,SpriteFrame);
 if(!frame)throw Error('缺少界面资源 '+path);
 if(['sheet','primary','secondary','counter'].includes(key))return plate(parent,name,frame,x,y,w,h);
 return artwork(parent,name,frame,x,y,w,h);
}
export function roundButton(parent:Node,key:'pause'|'level',name:string,x:number,y:number,w:number,h:number,run:()=>void){
 const node=roundImage(parent,key,x,y,w,h,'RoundControl');
 node.name=name;hit(node,run);return node;
}
export function openingCard(parent:Node,title:string,goal:string){
 const node=roundImage(parent,'opening',0,0,440,150,'RoundOpening');
 label(node,title,0,28,246,65,43,'#59341E').isBold=true;
 label(node,goal,0,-29,309,39,23,'#FFFFFF').isBold=true;
 return node;
}
