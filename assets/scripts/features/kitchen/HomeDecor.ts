import {BlockInputEvents,Color,Graphics,Mask,Node,Rect,resources,ScrollView,Sprite,SpriteFrame,tween,Tween,UITransform,Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {coverScreen,coverShade} from '../../framework/cocos/ScreenBackdrop';
import {artwork,hit} from './LevelSelection';
import {label} from './KitchenUI';
import {homePaper} from './HomePaper';
import {homeShop} from './HomeStyleShop';
import {decorIds,slots,styleNeed,furnishings,wearables} from './HomeStyleRules';
import type {wardrobeSkin} from './Wardrobe';

const ids=decorIds;
const names=['小家','床','床头柜','书柜','沙发','地毯','壁画','盆栽'];
const coords=[null,[-172,193,335,275],[-7,262,165,245],[205,292,300,320],[240,35,177,155],[0,-160,544,260],[-278,420,125,170],[-289,-176,145,226]] as const;
const paths=['cabin','sea','cabin-items','sea-items','cabin-shelf','sea-shelf','cabin-rug','sea-rug'];
const cuts=[[48,72,411,352],[608,72,184,340],[952,32,332,403],[1420,154,300,260],[35,526,420,270],[600,497,200,310],[985,480,244,350]];

function loadDecorFrame(name:string):Promise<SpriteFrame>{
 const path='art/latest/home/decor/'+name+'/spriteFrame';
 return resources.get(path,SpriteFrame)?Promise.resolve(resources.get(path,SpriteFrame)!):new Promise((ok,no)=>resources.load(path,SpriteFrame,(e,f)=>e?no(e):ok(f)));
}
export function decorRoom(set:number){return loadDecorFrame(paths[set]);}
export function selectedDecor(){return homeShop.read().homeStyle.decor.slice();}
export async function homeDecor(page:Node,floor:Node,ui:Node[],art:Map<string,SpriteFrame>,notify:(message:string)=>void,wardrobe:Awaited<ReturnType<typeof wardrobeSkin>>,selected:number[]){
 const sources:SpriteFrame[]=[],items:SpriteFrame[][]=[[],[]];
 const sets=new Map<number,Promise<void>>();
 function loadSet(set:number){
  let task=sets.get(set);if(task)return task;
  task=Promise.all([set,set+2,set+4,set+6].map(i=>loadDecorFrame(paths[i]))).then(([background,atlas,shelf,rug])=>{
   sources[set]=background;sources[set+2]=atlas;
   for(let i=0;i<7;i++){
    const frame=new SpriteFrame();
    if(i===2||i===4){const single=i===2?shelf:rug;frame.texture=single.texture;frame.rect=single.rect.clone();}
    else{frame.texture=atlas.texture;frame.rect=new Rect(...cuts[i] as [number,number,number,number]);}
    frame.originalSize=frame.rect.size;items[set].push(frame);
   }
  }).catch(e=>{sets.delete(set);throw e;});
  sets.set(set,task);return task;
 }
 await Promise.all(Array.from(new Set(selected),loadSet));
 const room=floor.getComponent(Sprite)!;room.spriteFrame=sources[selected[0]];
 // The original room and its seven anchors occupy the central 941 × 1672 pixels.
 // The painting continues on all four sides for phone and tablet aspect ratios.
 floor.getComponent(UITransform)!.setContentSize(1693*720/941,2424*1280/1672);
 const bleed=artwork(page,'RoomBleed',sources[selected[0]],0,0,720,1280);
 bleed.setSiblingIndex(floor.getSiblingIndex());coverScreen(bleed);
 const furniture=uiNode(page,'Furniture',0,0,720,1280);furniture.setSiblingIndex(floor.getSiblingIndex()+1);
 const nodes:Node[]=[];
 for(let i=1;i<8;i++){
  const [x,y,w,h]=coords[i]!;
  nodes[i]=artwork(furniture,'Furniture-'+ids[i],items[selected[i]][i-1],x,y,w,h);
 }
 nodes[2].setSiblingIndex(nodes[1].getSiblingIndex());
 let mode:Node|undefined,tab=0,list:Node|undefined,peanut:SpriteFrame,offer:Node|undefined;
 let categoryPosition=-335;
 function paint(i:number,set:number,animate:boolean){
  if(i===0){room.spriteFrame=sources[set];bleed.getComponent(Sprite)!.spriteFrame=sources[set];return;}
  const n=nodes[i],frame=items[set][i-1],bounds=coords[i]!,size=frame.originalSize;
  const fit=Math.min(bounds[2]/size.width,bounds[3]/size.height);
  n.getComponent(Sprite)!.spriteFrame=frame;n.getComponent(UITransform)!.setContentSize(size.width*fit,size.height*fit);
  if(animate){Tween.stopAllByTarget(n);const y=coords[i]![1];n.setPosition(n.position.x,y+35);tween(n).to(.22,{position:new Vec3(n.position.x,y-4,0)},{easing:'quadIn'}).to(.08,{position:new Vec3(n.position.x,y+4,0)}).to(.1,{position:new Vec3(n.position.x,y,0)}).start();}
 }
 function stopFocus(){
  for(let i=1;i<8;i++){Tween.stopAllByTarget(nodes[i]);nodes[i].setPosition(nodes[i].position.x,coords[i]![1]);}
 }
 function equip(i:number,set:number){
  try{
   const {account,paid}=homeShop.apply({decor:i,set});selected[i]=account.homeStyle.decor[i];
   offer?.destroy();offer=undefined;refresh();paint(i,set,true);notify(paid?'已购入并布置 · −'+paid+' 花生':'已换好');
  }catch(e){notify(e instanceof Error?e.message:'装修保存失败，请重试');}
 }
 function preview(i:number){
  if(!mode||offer)return;
  const account=homeShop.read(),item=furnishings[i],reason=styleNeed(account,item);
  stopFocus();paint(i,1,false);
  offer=uiNode(mode,'DecorOffer',0,0,720,1280);offer.addComponent(BlockInputEvents);
  const shade=offer.addComponent(Graphics);shade.fillColor=new Color(41,28,18,70);coverShade(offer);
  const panel=homePaper(offer,'DecorOfferPaper',art.get('sheet')!,0,-463,584,284);
  label(panel,item.name,0,88,320,49,33,'#56351F').isBold=true;
  artwork(panel,'PricePeanut',peanut,-162,22,34,34);label(panel,String(item.price),-120,22,55,39,26,'#604125');
  label(panel,reason||('现有 '+account.peanuts+' 花生'),60,22,303,43,23,'#604125');
  illustratedButton(panel,'CancelDecorOffer','收起预览',-127,-65,'secondary',()=>{paint(i,selected[i],false);offer?.destroy();offer=undefined;refresh();});
  if(!reason)illustratedButton(panel,'BuyDecorItem',account.peanuts<item.price?'还差 '+(item.price-account.peanuts)+' 花生':'买下布置',127,-65,'primary',()=>equip(i,1));
 }
 function refresh(){
  if(!mode)return;
  stopFocus();
  if(tab>0){const n=nodes[tab],y=coords[tab]![1];tween(n).repeatForever(tween().to(.65,{position:new Vec3(n.position.x,y+9,0)},{easing:'sineInOut'}).to(.65,{position:new Vec3(n.position.x,y,0)},{easing:'sineInOut'})).start();}
  if(list){
   const previous=list.getChildByPath('DecorPanel/DecorCategories/CategoriesContent');
   if(previous)categoryPosition=previous.position.x;
   list.removeFromParent();list.destroy();
  }
  list=uiNode(mode,'DecorList',0,0,720,1280);
  const account=homeShop.read();
  const purse=artwork(list,'DecorWallet',art.get('header')!,-238,555,167,62);
  artwork(purse,'Peanut',peanut,-40,0,36,36);label(purse,String(account.peanuts),17,0,86,44,27,'#56351F').isBold=true;
  const panel=homePaper(list,'DecorPanel',art.get('sheet')!,0,-496,720,290);
  const scrollNode=uiNode(panel,'DecorCategories',0,94,670,68);
  scrollNode.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
  const content=uiNode(scrollNode,'CategoriesContent',0,0,1040,68);content.getComponent(UITransform)!.setAnchorPoint(0,.5);content.setPosition(-335,0);
  const scroll=scrollNode.addComponent(ScrollView);scroll.content=content;scroll.horizontal=true;scroll.vertical=false;scroll.elastic=false;
  content.setPosition(categoryPosition,0);
  const savedPosition=categoryPosition;
  setTimeout(()=>{if(content.isValid)content.setPosition(savedPosition,0);},0);
  names.forEach((name,i)=>{
   const b=illustratedButton(content,'Category-'+ids[i],name,65+i*130,0,'small',()=>{tab=i;refresh();});
   if(i===tab)artwork(b,'Check',art.get('check')!,43,16,22,22);
  });
  for(let set=0;set<2;set++){
   const b=homePaper(panel,'DecorItem-'+set,art.get('sheet')!,(set-.5)*230,-33,193,155);
   const item=furnishings[tab],purchased=set===0||account.homeStyle.owned.includes(item.id);
   artwork(b,'DecorIcon',tab===0?sources[set]:items[set][tab-1],0,21,140,82);
   label(b,set?item.name:(tab?'木屋'+names[tab]:'小木屋'),0,-29,163,29,20,'#56351F');
   if(!purchased){artwork(b,'PricePeanut',peanut,-16,-56,23,23);label(b,String(item.price),16,-56,46,25,18,'#604125');}
   else label(b,'已拥有',0,-55,150,25,16,'#735439');
   if(set===selected[tab])artwork(b,'Check',art.get('check')!,54,50,32,32);
   hit(b,()=>{if(purchased)equip(tab,set);else preview(tab);});
  }
 }
 function openMode(){
  if(mode)return;const visible=ui.filter(n=>n.active);visible.forEach(n=>n.active=false);
  mode=uiNode(page,'DecorMode',0,0,720,1280);
  illustratedNav(mode,'DecorClose','回家',244,555,()=>{stopFocus();mode?.destroy();mode=undefined;list=undefined;visible.forEach(n=>n.active=true);});
  refresh();
 }
 function showAlbum(archive?:()=>void){
  if(page.getChildByName('CollectionAlbum'))return;
  const overlay=uiNode(page,'CollectionAlbum',0,0,720,1280);overlay.addComponent(BlockInputEvents);
  const shade=overlay.addComponent(Graphics);shade.fillColor=new Color(40,26,17,150);shade.rect(-2048,-2048,4096,4096);shade.fill();
  const panel=homePaper(overlay,'AlbumPanel',art.get('sheet')!,0,0,650,970);
  label(panel,'图鉴',0,424,240,60,42,'#56351F').isBold=true;
  illustratedNav(panel,'AlbumClose','回家',218,425,()=>overlay.destroy());
  let contents:Node|undefined;
  function render(kind:number){
   if(contents){contents.removeFromParent();contents.destroy();}
   contents=uiNode(panel,'AlbumContent',0,0,650,900);
   for(let i=0;i<2;i++)illustratedButton(contents,'AlbumTab-'+i,i?'衣帽间':'家具',(i-.5)*250,350,i===kind?'primary':'secondary',()=>render(i));
   if(kind===1){
    const list=contents,account=homeShop.read(),owned=wearables.filter(i=>account.homeStyle.owned.includes(i.id));
    label(list,'我的装扮',0,263,400,48,28,'#56351F').isBold=true;
    void wardrobe.prepare(owned).then(()=>{
     if(!list.isValid||contents!==list)return;
     const entries=[...slots.map((slot,i)=>({slot,index:0,name:['橘子帽','家常围裙','木锅铲'][i]})),...owned.map(i=>({slot:i.slot!,index:i.index,name:i.name}))];
     entries.forEach((item,i)=>{
      const card=homePaper(list,'AlbumWear-'+item.slot+'-'+item.index,art.get('sheet')!,((i%3)-1)*162,140-Math.floor(i/3)*145,143,132);
      artwork(card,'ItemIcon',wardrobe.frame('front',item.slot,item.index),0,12,88,72);label(card,item.name,0,-43,131,31,19,'#56351F');
     });
    }).catch(()=>notify('装扮图鉴加载失败，可再打开一次'));
    return;
   }
   const owned=homeShop.read().homeStyle.owned;
   for(let set=0;set<2;set++){
    label(contents,set?'海景房':'小木屋',0,255-set*330,350,50,30,'#56351F').isBold=true;
    for(let i=0;i<8;i++){
     const x=(i%4-1.5)*140,y=160-set*330-Math.floor(i/4)*120;
     const card=homePaper(contents,'Album-'+set+'-'+ids[i],art.get('sheet')!,x,y,126,106);
     const icon=artwork(card,'Image',i?items[set][i-1]:sources[set],0,0,108,90);
     if(set&&!owned.includes(furnishings[i].id))icon.getComponent(Sprite)!.grayscale=true;
    }
   }
  }
  if(archive)illustratedButton(panel,'TownArchive','渡口藏品征集',0,-401,'primary',()=>{overlay.destroy();archive();});
  render(0);
 }
 let preparing=false;
 async function prepare(show:()=>void){
  if(preparing)return;preparing=true;
  try{
   const walletPath='art/latest/merge/peanut/spriteFrame';
   const [coin]=await Promise.all([resources.get(walletPath,SpriteFrame)||new Promise<SpriteFrame>((ok,no)=>resources.load(walletPath,SpriteFrame,(e,f)=>e?no(e):ok(f))),loadSet(0),loadSet(1)]);peanut=coin;
   if(page.activeInHierarchy&&!mode&&!page.getComponentsInChildren(BlockInputEvents).some(c=>c.enabledInHierarchy))show();
  }
  catch{if(page.isValid)notify('家具图册加载失败，可再试一次');}
  finally{preparing=false;}
 }
 page.once(Node.EventType.NODE_DESTROYED,()=>{for(const group of items)for(const frame of group)frame.destroy();});
 return {open:()=>void prepare(openMode),album:(archive?:()=>void)=>void prepare(()=>showAlbum(archive))};
}

