import {artwork,hit} from '../../framework/cocos/SpriteControls';
export {artwork,hit} from '../../framework/cocos/SpriteControls';
import {addPrintBackground} from '../../framework/cocos/PrintBackground';
import {illustratedNav} from '../../framework/cocos/IllustratedControls';
import {sharedEnergy} from './SharedEnergy';
import {placeLesson} from './LifeGuide';
import {Color,Node,resources,Sprite,SpriteFrame,UITransform} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {energyWidget,label,root} from './KitchenUI';

export type GameKey='restaurant'|'packing'|'harvest'|'bubble'|'jigsaw';
type Tile={number:number;locked?:boolean;cleared?:boolean;perfect?:boolean;current?:boolean;run:()=>void};
type Tab={title:string;run:()=>void};
const imagePath=(key:string)=>key==='section'?'art/latest/ui/shared/header':key==='settings-sheet'?'art/latest/round-hud/sheet':key==='sheet'||key==='close'||key==='primary'||key==='secondary'?'art/latest/round-hud/'+key:key==='music'||key==='sound'?'art/latest/illustrated/'+key:key==='header'||key==='nut'||key==='settings-paw'?'art/latest/ui/shared/'+key:key==='background'||key==='back'?'art/latest/jigsaw/'+key:'art/latest/select/'+key;
export async function selectFrames(keys:string[]){
 const pairs=await Promise.all(keys.map(async key=>{
  const path=imagePath(key)+'/spriteFrame';
  const frame=resources.get(path,SpriteFrame)||await new Promise<SpriteFrame>((yes,no)=>resources.load(path,SpriteFrame,(err,v)=>err?no(err):yes(v)));
  return [key,frame] as const;
 }));
 return new Map(pairs);
}
export function pageBack(parent:Node,name:string,back:()=>void){
 illustratedNav(parent,name,'返回',264,561,back);
}
export function plate(parent:Node,name:string,frame:SpriteFrame,x:number,y:number,w:number,h:number){
 const sheet=resources.get('art/latest/round-hud/sheet/spriteFrame',SpriteFrame);
 // Only the large paper panel has an expandable unpainted centre. A badge is one complete illustration.
 if(frame!==sheet||w<160||h<144){
  const compact=resources.get('art/latest/illustrated/nav/spriteFrame',SpriteFrame);
  const header=resources.get('art/latest/ui/shared/header/spriteFrame',SpriteFrame);
  const smallPaper=frame===sheet&&w/h>1.6&&w/h<3.4||frame===header&&w/h<2.9;
  const badge=smallPaper&&compact?compact:frame===sheet&&w/h>=3.4&&header?header:frame;
  return artwork(parent,name,badge,x,y,w,h);
 }
 const n=uiNode(parent,name,x,y,w,h),s=n.getComponent(Sprite)??n.addComponent(Sprite);
 s.spriteFrame=frame;s.type=Sprite.Type.SLICED;s.sizeMode=Sprite.SizeMode.CUSTOM;
 n.getComponent(UITransform)!.setContentSize(w,h);return n;
}
export async function levelSelection(name:string,key:GameKey,tiles:Tile[],back:()=>void,options:{
 trophyHint?:()=>void;tab?:Tab;page?:number;pages?:number;changePage?:(i:number)=>void;extra?:(page:Node)=>void
}={}){
 const skin=await selectFrames(['header','nut','sheet','section','page-next','key','key-current','lock','check','shelf-'+key,...(key==='restaurant'?['perfect-trophy']:[])]);
 const page=root(name);
 addPrintBackground(page);
 plate(page,'LevelListSurface',skin.get('sheet')!,0,-58,674,994);
 energyWidget(page,sharedEnergy,-256,561,151,skin.get('header'),skin.get('nut'));
 pageBack(page,'SelectBack',back);
 const title=artwork(page,'SelectTitle',skin.get('header')!,0,561,330,80);
 label(title,({restaurant:'餐厅闯关',packing:'装盘收纳',harvest:'仓鼠囤粮',bubble:'泡泡囤粮',jigsaw:'旧物修补'})[key],0,0,250,56,35,'#56351F').isBold=true;
 const shelf=skin.get('shelf-'+key)!;
 const shelfWidth=622;
 const shelfHeight=shelfWidth*shelf.originalSize.height/shelf.originalSize.width;
 artwork(page,'GameShelf',shelf,0,439-26-shelfHeight/2,shelfWidth,shelfHeight);
 const tab=options.tab;
 const heading=artwork(page,'LevelSection',skin.get('section')!,0,157,425,80);
 const face=heading.getComponent(UITransform)!;
 const caption=label(heading,tab?tab.title+'  ›':'选择关卡',0,0,face.width*.82,face.height*.62,27,'#4E3828');
 caption.isBold=true;
 caption.enableWrapText=false;
 if(tab)hit(heading,tab.run);
 tiles.forEach((tile,i)=>{
  const frame=skin.get(tile.current?'key-current':'key')!;
  const card=artwork(page,'Level-'+tile.number,frame,((i%3)-1)*207,55-Math.floor(i/3)*134,182,111);
  label(card,String(tile.number),0,0,137,69,42,'#503923').isBold=true;
  if(tile.locked||tile.cleared)artwork(card,'Status',skin.get(tile.locked?'lock':'check')!,62,-29,28,27);
  if(tile.perfect!==undefined){
   const target=uiNode(card,'TrophyTarget',-60,-29,56,47);
   const trophy=artwork(target,'PerfectTrophy',skin.get('perfect-trophy')!,0,0,37,32).getComponent(Sprite)!;
   trophy.grayscale=!tile.perfect;
   if(options.trophyHint)hit(target,options.trophyHint);
  }
  const firstLesson=({restaurant:'firstBreakfast',packing:'firstPacking',harvest:'firstHarvest',bubble:'firstBubble',jigsaw:'firstRepair'} as const)[key];
  hit(card,tile.locked?tile.run:()=>placeLesson(page,firstLesson,skin.get('sheet')!,tile.run));
 });
 const index=options.page??0,pages=options.pages??1;
 if(pages>1&&options.changePage){
  const change=options.changePage;
  for(const dir of [-1,1]){const next=index+dir;if(next<0||next>=pages)continue;
   const n=artwork(page,dir<0?'PreviousPage':'NextPage',skin.get('page-next')!,dir*208,-482,120,77);
   if(dir<0)n.getComponent(Sprite)!.flipX=true;
   hit(n,()=>change(next));}
  label(page,(index+1)+' / '+pages,0,-482,152,55,32,'#55331E').isBold=true;
 }
 options.extra?.(page);return {node:page};
}
