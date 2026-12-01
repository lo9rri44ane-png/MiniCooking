import {sharedEnergy} from './SharedEnergy';
import {Button,Color,Node,resources,Sprite,SpriteFrame,UITransform} from 'cc';
import {playUIFeedback,uiNode} from '../../framework/cocos/UIService';
import {energyWidget,label,root} from './KitchenUI';

export type GameKey='restaurant'|'packing'|'harvest'|'bubble'|'jigsaw';
type Tile={number:number;locked?:boolean;cleared?:boolean;perfect?:boolean;current?:boolean;run:()=>void};
type Tab={title:string;run:()=>void};
const imagePath=(key:string)=>key==='music_icon'||key==='sound_icon'?'art/latest/ui/settings/'+key:key==='background'||key==='back'?'art/latest/jigsaw/'+key:'art/latest/select/'+key;
export async function selectFrames(keys:string[]){
 const pairs=await Promise.all(keys.map(async key=>{
  const path=imagePath(key)+'/spriteFrame';
  const frame=resources.get(path,SpriteFrame)||await new Promise<SpriteFrame>((yes,no)=>resources.load(path,SpriteFrame,(err,v)=>err?no(err):yes(v)));
  return [key,frame] as const;
 }));
 return new Map(pairs);
}
export function artwork(parent:Node,name:string,frame:SpriteFrame,x:number,y:number,width:number,height:number){
 const size=frame.originalSize,k=Math.min(width/size.width,height/size.height);
 const n=uiNode(parent,name,x,y,size.width*k,size.height*k),s=n.addComponent(Sprite);
 s.spriteFrame=frame;s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;
 n.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);return n;
}
export function hit(n:Node,run:()=>void){n.addComponent(Button);n.on(Button.EventType.CLICK,()=>{playUIFeedback();run();});}
function plate(parent:Node,name:string,frame:SpriteFrame,x:number,y:number,w:number,h:number){
 const n=uiNode(parent,name,x,y,w,h),s=n.addComponent(Sprite);
 frame.insetLeft=frame.insetRight=23;frame.insetBottom=frame.insetTop=24;
 s.spriteFrame=frame;s.type=Sprite.Type.SLICED;s.sizeMode=Sprite.SizeMode.CUSTOM;
 n.getComponent(UITransform)!.setContentSize(w,h);return n;
}
export async function levelSelection(name:string,key:GameKey,tiles:Tile[],back:()=>void,options:{
 tab?:Tab;page?:number;pages?:number;changePage?:(i:number)=>void;extra?:(page:Node)=>void
}={}){
 const skin=await selectFrames(['chestnut-energy','background','select-back','key','key-muted','key-current','lock','check','title-'+key,'shelf-'+key,...(key==='restaurant'?['perfect-trophy']:[])]);
 const page=root(name);
 artwork(page,'SelectBackdrop',skin.get('background')!,0,0,720,1280);
 energyWidget(page,sharedEnergy,-256,561,151,skin.get('chestnut-energy'));
 hit(artwork(page,'SelectBack',skin.get('select-back')!,297,561,82,76),back);
 artwork(page,'SelectTitle',skin.get('title-'+key)!,0,567,350,80);
 artwork(page,'GameShelf',skin.get('shelf-'+key)!,0,396,670,216);
 const tab=options.tab;
 const heading=plate(page,'LevelSection',skin.get('key-muted')!,0,239,tab?370:270,58);
 label(heading,tab?tab.title+'  ›':'选择关卡',0,0,tab?340:250,48,27,'#FFFFFF').isBold=true;
 if(tab)hit(heading,tab.run);
 tiles.forEach((tile,i)=>{
  const frame=skin.get(tile.locked?'key-muted':tile.current?'key-current':'key')!;
  const card=plate(page,'Level-'+tile.number,frame,((i%3)-1)*210,103-Math.floor(i/3)*161,184,142);
  label(card,String(tile.number),0,0,152,88,48,'#FFFFFF').isBold=true;
  if(tile.locked||tile.cleared)artwork(card,'Status',skin.get(tile.locked?'lock':'check')!,61,-39,30,30);
  if(tile.perfect!==undefined){
   const trophy=artwork(card,'PerfectTrophy',skin.get('perfect-trophy')!,-58,-38,43,43).getComponent(Sprite)!;
   trophy.grayscale=!tile.perfect;
   if(!tile.perfect)trophy.color=new Color(183,194,209,205);
  }
  hit(card,tile.run);
 });
 const index=options.page??0,pages=options.pages??1;
 if(pages>1&&options.changePage){
  const change=options.changePage;
  for(const dir of [-1,1]){const next=index+dir;if(next<0||next>=pages)continue;
   const n=plate(page,dir<0?'PreviousPage':'NextPage',skin.get('key')!,dir*173,-537,91,72);
   label(n,dir<0?'‹':'›',0,1,64,66,46,'#FFFFFF').isBold=true;hit(n,()=>change(next));}
  label(page,(index+1)+' / '+pages,0,-537,152,55,25,'#20386C');
 }
 options.extra?.(page);return {node:page};
}
