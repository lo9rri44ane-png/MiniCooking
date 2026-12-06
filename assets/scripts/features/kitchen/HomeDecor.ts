import {BlockInputEvents,Color,Graphics,Mask,Node,Rect,resources,ScrollView,Sprite,SpriteFrame,sys,tween,Tween,UITransform,Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {artwork,hit,plate} from './LevelSelection';
import {label} from './KitchenUI';

const ids=['room','bed','table','shelf','sofa','rug','picture','plant'] as const;
const names=['小家','床','床头柜','书柜','沙发','地毯','壁画','盆栽'];
const coords=[null,[-172,193,335,275],[-7,262,165,245],[205,292,300,320],[240,35,177,155],[0,-160,544,260],[-278,420,125,170],[-289,-176,145,226]] as const;
const paths=['cabin','sea','cabin-items','sea-items','cabin-shelf','sea-shelf'];
const cuts=[[48,72,411,352],[608,72,184,340],[952,32,332,403],[1420,154,300,260],[35,526,420,270],[600,497,200,310],[985,480,244,350]];
const key='minicooking-home-decor-v1';

async function load(){
 return Promise.all(paths.map(name=>new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/home/decor/'+name+'/spriteFrame',SpriteFrame,(e,f)=>e?no(e):ok(f)))));
}
export async function homeDecor(page:Node,floor:Node,ui:Node[],art:Map<string,SpriteFrame>,notify:(message:string)=>void,wardrobe:Map<string,SpriteFrame>){
 const sources=await load();
 const items:SpriteFrame[][]=[[],[]];
 for(let set=0;set<2;set++){
  const source=sources[set+2],size=source.originalSize;
  for(let i=0;i<7;i++){
   if(i===2){
    const frame=new SpriteFrame();frame.texture=sources[4+set].texture;
    frame.rect=sources[4+set].rect.clone();frame.originalSize=frame.rect.size;
    items[set].push(frame);continue;
   }
   const frame=new SpriteFrame();frame.texture=source.texture;
   const [x,y,w,h]=cuts[i];frame.rect=new Rect(x,y,w,h);
   frame.originalSize=frame.rect.size;items[set].push(frame);
  }
 }
 let selected=Array(8).fill(0);
 try{const data=JSON.parse(sys.localStorage.getItem(key)||'null');if(Array.isArray(data)&&data.length===8)selected=data.map(x=>x===1?1:0);}catch{}
 const room=floor.getComponent(Sprite)!;room.spriteFrame=sources[selected[0]];
 const furniture=uiNode(page,'Furniture',0,0,720,1280);furniture.setSiblingIndex(floor.getSiblingIndex()+1);
 const nodes:Node[]=[];
 for(let i=1;i<8;i++){
  const [x,y,w,h]=coords[i]!;
  nodes[i]=artwork(furniture,'Furniture-'+ids[i],items[selected[i]][i-1],x,y,w,h);
 }
 nodes[2].setSiblingIndex(nodes[1].getSiblingIndex());
 let mode:Node|undefined,tab=0,list:Node|undefined;
 let categoryPosition=-335;
 function update(i:number,set:number,animate:boolean){
  selected[i]=set;
  sys.localStorage.setItem(key,JSON.stringify(selected));
  if(i===0){room.spriteFrame=sources[set];return;}
  const n=nodes[i];n.getComponent(Sprite)!.spriteFrame=items[set][i-1];
  if(animate){Tween.stopAllByTarget(n);const y=coords[i]![1];n.setPosition(n.position.x,y+35);tween(n).to(.22,{position:new Vec3(n.position.x,y-4,0)},{easing:'quadIn'}).to(.08,{position:new Vec3(n.position.x,y+4,0)}).to(.1,{position:new Vec3(n.position.x,y,0)}).start();}
 }
 function stopFocus(){
  for(let i=1;i<8;i++){Tween.stopAllByTarget(nodes[i]);nodes[i].setPosition(nodes[i].position.x,coords[i]![1]);}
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
  const panel=plate(list,'DecorPanel',art.get('sheet')!,0,-496,720,290);
  const scrollNode=uiNode(panel,'DecorCategories',0,94,670,68);
  scrollNode.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
  const content=uiNode(scrollNode,'CategoriesContent',0,0,1040,68);content.getComponent(UITransform)!.setAnchorPoint(0,.5);content.setPosition(-335,0);
  const scroll=scrollNode.addComponent(ScrollView);scroll.content=content;scroll.horizontal=true;scroll.vertical=false;scroll.elastic=false;
  content.setPosition(categoryPosition,0);
  const savedPosition=categoryPosition;
  setTimeout(()=>{if(content.isValid)content.setPosition(savedPosition,0);},0);
  names.forEach((name,i)=>{const b=plate(content,'Category-'+ids[i],art.get(i===tab?'primary':'sheet')!,65+i*130,0,122,60);label(b,name,0,0,115,50,22,i===tab?'#FFFFFF':'#56351F').isBold=true;hit(b,()=>{tab=i;refresh();});});
  for(let set=0;set<2;set++){
   const b=plate(panel,'DecorItem-'+set,art.get(set===selected[tab]?'primary':'sheet')!,-210+set*180,-42,155,155);
   artwork(b,'DecorIcon',tab===0?sources[set]:items[set][tab-1],0,5,128,120);
   if(set===selected[tab])artwork(b,'Check',art.get('check')!,54,50,32,32);
   hit(b,()=>{update(tab,set,false);refresh();update(tab,set,true);notify('更换成功');});
  }
 }
 function open(){
  if(mode)return;ui.forEach(n=>n.active=false);
  mode=uiNode(page,'DecorMode',0,0,720,1280);
  const close=artwork(mode,'DecorClose',art.get('close')!,300,555,60,60);
  hit(close,()=>{stopFocus();mode?.destroy();mode=undefined;list=undefined;ui.forEach(n=>n.active=true);});
  refresh();
 }
 function album(archive?:()=>void){
  if(page.getChildByName('CollectionAlbum'))return;
  const overlay=uiNode(page,'CollectionAlbum',0,0,720,1280);overlay.addComponent(BlockInputEvents);
  const shade=overlay.addComponent(Graphics);shade.fillColor=new Color(40,26,17,150);shade.rect(-360,-640,720,1280);shade.fill();
  const panel=plate(overlay,'AlbumPanel',art.get('sheet')!,0,0,650,970);
  label(panel,'图鉴',0,424,240,60,42,'#56351F').isBold=true;
  hit(artwork(panel,'AlbumClose',art.get('close')!,265,425,55,55),()=>overlay.destroy());
  let contents:Node|undefined;
  function render(kind:number){
   if(contents){contents.removeFromParent();contents.destroy();}
   contents=uiNode(panel,'AlbumContent',0,0,650,900);
   for(let i=0;i<2;i++){const b=plate(contents,'AlbumTab-'+i,art.get(i===kind?'primary':'sheet')!,(i-.5)*250,350,230,65);label(b,i?'衣帽间':'家具',0,0,210,60,30,i===kind?'#FFFFFF':'#56351F').isBold=true;hit(b,()=>render(i));}
   if(kind===1){label(contents,'默认装扮',0,263,400,48,28,'#56351F').isBold=true;['hat','clothes','held'].forEach((slot,i)=>{const f=wardrobe.get(slot);if(f)artwork(contents,'Wear-'+slot,f,(i-1)*145,120,112,112);});return;}
   for(let set=0;set<2;set++){
    label(contents,set?'海景房':'小木屋',0,255-set*330,350,50,30,'#56351F').isBold=true;
    for(let i=0;i<8;i++){
     const x=(i%4-1.5)*140,y=160-set*330-Math.floor(i/4)*120;
     const card=plate(contents,'Album-'+set+'-'+ids[i],art.get('sheet')!,x,y,126,106);
     artwork(card,'Image',i?sources[set+2]&&items[set][i-1]:sources[set],0,0,108,90);
    }
   }
  }
  if(archive){const submit=plate(panel,'TownArchive',art.get('primary')!,0,-401,280,65);label(submit,'渡口藏品征集',0,0,254,56,27,'#FFFFFF');hit(submit,()=>{overlay.destroy();archive();});}
  render(0);
 }
 return {open,album};
}

