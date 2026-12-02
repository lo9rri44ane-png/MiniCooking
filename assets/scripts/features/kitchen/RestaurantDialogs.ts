import {BlockInputEvents,Color,Graphics,isValid,LabelOutline,Node,Sprite,tween,UIOpacity,UITransform,Vec3} from 'cc';
import {uiNode,UIService} from '../../framework/cocos/UIService';
import {roundImage} from './RoundHud';
import {hit} from './LevelSelection';
import {gmButton,label} from './KitchenUI';
import {rewardButton} from './RewardButton';

type Kind='pause'|'win'|'steps'|'full'|'lost';
interface Actions {
 perfect:boolean;trophyHint:()=>void;stats:string; gm:boolean; preview:boolean;
 close:()=>void; primary:()=>void; secondary:()=>void; debug?:()=>void;
}
const headings={pause:'暂停',win:'关卡完成',steps:'没步数了',full:'食材装不下了',lost:'挑战失败'};
function caption(parent:Node,value:string,x:number,y:number,w:number,size:number,ink='#55331E'){
 const text=label(parent,value,x,y,w,size*1.5,size,ink);text.isBold=true;return text;
}
export function roundDialog(page:Node,kind:Kind,actions:Actions){
 const overlay=uiNode(page,'RestaurantDialog',0,0,720,1280);
 overlay.addComponent(BlockInputEvents);
 const shade=overlay.addComponent(Graphics);shade.fillColor=new Color(17,26,52,155);shade.rect(-360,-640,720,1280);shade.fill();
 const pause=kind==='pause',w=pause?572:608,h=pause?202:460;
 const panel=roundImage(overlay,'sheet',0,0,w,h,'DialogSurface');
 {
  const plate=panel.getComponent(Sprite)!;
  const frame=plate.spriteFrame!;frame.insetLeft=frame.insetRight=frame.insetTop=frame.insetBottom=40;
  plate.type=Sprite.Type.SLICED;panel.getComponent(UITransform)!.setContentSize(w,h);
 }
 caption(panel,headings[kind],0,h/2-49,w-130,42).node.name='DialogTitle';
 const guard=(fn:()=>void)=>()=>{if(isValid(overlay,true))fn();};
 if(pause||kind==='steps'||kind==='full'){
  hit(roundImage(panel,'close',w/2-49,h/2-46,51,51,'DialogClose'),guard(actions.close));
 }
 function buttonPair(left:string,right:string,y:number){
  for(const [title,key,x,run] of [[left,'secondary',-137,actions.secondary],[right,'primary',137,actions.primary]] as const){
   const node=roundImage(panel,key,x,y,247,72,'Dialog-'+title);
   const titleLabel=caption(node,title,0,1,220,32,'#FFFFFF');
   if(key==='secondary'){
    const outline=titleLabel.node.getComponent(LabelOutline)||titleLabel.node.addComponent(LabelOutline);
    outline.color=new Color(153,103,39);outline.width=1.5;
   }
   hit(node,guard(run));
  }
 }
  if(actions.debug)gmButton(overlay,'ReviveGM','关卡 GM',-h/2-50,guard(actions.debug));
 if(pause){buttonPair('退出','继续',-40);return overlay;}
 const portrait=kind==='win'?'joy':kind==='lost'?'sad':kind;
 const actor=roundImage(panel,portrait,0,kind==='win'?49:29,248,kind==='win'?177:210,'ResultHamster');
 if(kind==='win'){
  const trophy=roundImage(panel,'trophy',-153,-67,48,43,'ResultTrophy');
  trophy.getComponent(Sprite)!.grayscale=!actions.perfect;
  hit(trophy,guard(actions.trophyHint));
  caption(panel,actions.stats,32,-67,315,26);
  buttonPair('返回','下一关',-151);
 }else if(kind==='lost'){
  buttonPair('退出','重试',-151);
 }else{
  rewardButton(panel,0,-121,'复活',guard(actions.primary));
  if(actions.preview)caption(panel,'测试版免广告',0,-181,200,19);

 }
 return overlay;
}
