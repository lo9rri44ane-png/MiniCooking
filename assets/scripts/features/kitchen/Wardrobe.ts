import {Animation,AnimationClip,BlockInputEvents,Color,Graphics,instantiate,isValid,Node,Prefab,resources,Sprite,SpriteFrame,tween,Tween,UITransform,Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {illustratedButton,illustratedNav} from '../../framework/cocos/IllustratedControls';
import {coverShade} from '../../framework/cocos/ScreenBackdrop';
import {artwork,hit} from './LevelSelection';
import {label} from './KitchenUI';
import {homePaper} from './HomePaper';
import {homeShop} from './HomeStyleShop';
import {slots,styleNeed,wearable,wearables,type Slot,type StyleItem} from './HomeStyleRules';

const sides=['Front','Back'] as const;
const captions={hat:'帽子',clothes:'服装',held:'工具'},baseNames={hat:'橘子帽',clothes:'家常围裙',held:'木锅铲'};
const ink='#56351F';
function loadFrame(path:string):Promise<SpriteFrame>{
 const key='art/latest/'+path+'/spriteFrame',ready=resources.get(key,SpriteFrame);
 return ready?Promise.resolve(ready):new Promise((yes,no)=>resources.load(key,SpriteFrame,(e,f)=>e?no(e):yes(f)));
}
export async function wardrobeSkin(actor:Node){
 const frames=new Map<string,SpriteFrame>(),look={...homeShop.read().homeStyle.worn};
 for(const side of sides)for(const part of actor.getChildByName(side)!.getComponentsInChildren(Sprite)){
  const slot=part.node.name as Slot;if(slots.includes(slot))frames.set(side.toLowerCase()+'-'+slot+'-0',part.spriteFrame!);
 }
 async function prepare(items:StyleItem[]){
  await Promise.all(items.flatMap(item=>sides.map(async side=>{
   const key=side.toLowerCase()+'-'+item.slot+'-'+item.index;
   if(!frames.has(key))frames.set(key,await loadFrame('home/wear/'+item.id+'-'+side.toLowerCase()));
  })));
 }
 function frame(side:string,slot:Slot,index=look[slot]){return frames.get(side+'-'+slot+'-'+Math.max(0,index))!;}
 function apply(target:Node,trial?:StyleItem){
  for(const side of sides)for(const part of target.getChildByName(side)!.getComponentsInChildren(Sprite)){
   const slot=part.node.name as Slot;if(!slots.includes(slot))continue;
   const index=trial?.slot===slot?trial.index:look[slot],image=frame(side.toLowerCase(),slot,index);
   part.enabled=index>=0;
   if(image&&part.spriteFrame!==image){
    const base=frame(side.toLowerCase(),slot,0).originalSize;
    part.sizeMode=Sprite.SizeMode.CUSTOM;part.trim=false;part.spriteFrame=image;
    part.getComponent(UITransform)!.setContentSize(base.width,base.height);
   }
  }
 }
 await prepare(wearables.filter(item=>look[item.slot!]===item.index));apply(actor);
 return {look,frame,prepare,apply,wear(slot:Slot,index:number){
  const result=homeShop.apply({slot,index});Object.assign(look,result.account.homeStyle.worn);apply(actor);return result;
 }};
}
type Skin=Awaited<ReturnType<typeof wardrobeSkin>>;
export async function showWardrobe(page:Node,art:Map<string,SpriteFrame>,skin:Skin,prefab:Prefab,idle:AnimationClip,notify:(s:string)=>void){
 if(page.getChildByName('WardrobeDialog'))return;
 const layer=uiNode(page,'WardrobeDialog',0,0,720,1280);layer.addComponent(BlockInputEvents);
 const shade=layer.addComponent(Graphics);shade.fillColor=new Color(40,26,17,150);coverShade(layer);
 const panel=homePaper(layer,'WardrobePanel',art.get('sheet')!,0,0,650,923);
 label(panel,'衣帽间',0,389,240,65,43,ink).isBold=true;
 illustratedNav(panel,'WardrobeClose','回家',222,387,()=>layer.destroy());
 try{
  const [,peanut]=await Promise.all([skin.prepare(wearables),loadFrame('merge/peanut')]);
  if(!isValid(layer,true))return;
  artwork(panel,'WardrobePeanut',peanut,-249,388,40,40);
  const amount=label(panel,'',-185,388,84,38,27,ink);amount.isBold=true;
  const portrait=instantiate(prefab);panel.addChild(portrait);portrait.name='WardrobePreview';portrait.setPosition(-68,186);portrait.setScale(.8,.8,1);
  const anim=portrait.getComponent(Animation)!;anim.clips=[...anim.clips,idle];anim.defaultClip=idle;anim.play(idle.name);
  let tab:Slot='hat',owned=true,controls:Node|undefined,trial:StyleItem|undefined;
  function equip(slot:Slot,index:number){
   try{
    const {paid}=skin.wear(slot,index);trial=undefined;owned=true;render();
    Tween.stopAllByTarget(portrait);portrait.setScale(.75,.75,1);tween(portrait).to(.19,{scale:new Vec3(.8,.8,1)},{easing:'backOut'}).start();
    notify(paid?'已购入并穿戴 · −'+paid+' 花生':index<0?'已卸下':'已换上');
   }catch(e){notify(e instanceof Error?e.message:'穿戴保存失败，请重试');}
  }
  function render(){
   const account=homeShop.read();amount.string=String(account.peanuts);skin.apply(portrait,trial);
   if(controls){controls.removeFromParent();controls.destroy();}
   controls=uiNode(panel,'WardrobeControls',0,0,620,900);const parent=controls;
   function card(id:string,x:number,y:number,w:number,h:number,activate:()=>void){
    const n=homePaper(parent,id,art.get('sheet')!,x,y,w,h);hit(n,activate);return n;
   }
   for(const [i,slot] of slots.entries()){
    const n=card('Equipment-'+slot,208,285-i*87,86,81,()=>{tab=slot;owned=true;trial=undefined;render();});
    const index=skin.look[slot];if(index>=0)artwork(n,'Equipped',skin.frame('front',slot,index),0,0,65,63);
    else label(n,'空',0,0,54,38,25,ink);
   }
   for(const [i,title] of ['已拥有','未拥有'].entries())
    illustratedButton(parent,'Filter-'+i,title,(i-.5)*242,8,owned===(i===0)?'primary':'secondary',()=>{owned=i===0;trial=undefined;render();});
   slots.forEach((slot,i)=>{
    const n=illustratedButton(parent,'Tab-'+slot,captions[slot],(i-1)*183,-77,'compact',()=>{tab=slot;trial=undefined;render();});
    if(slot===tab)artwork(n,'Check',art.get('check')!,55,18,24,24);
   });
   const items=wearables.filter(item=>item.slot===tab&&account.homeStyle.owned.includes(item.id)===owned);
   const indices=[...(owned?[0]:[]),...items.map(item=>item.index)];
   if(!indices.length)label(parent,'这一栏已收齐',0,-211,430,55,28,ink);
   indices.forEach((index,i)=>{
    const item=wearable(tab,index),selected=owned?skin.look[tab]===index:trial?.id===item?.id;
    const n=card('Item-'+tab+'-'+index,(i-(indices.length-1)/2)*175,-218,157,168,()=>{
     if(owned){if(selected&&tab==='clothes')return;equip(tab,selected?-1:index);return;}
     trial=item;render();
    });
    artwork(n,'ItemIcon',skin.frame('front',tab,index),0,24,98,79);
    label(n,item?.name??baseNames[tab],0,-35,145,31,21,ink).isBold=true;
    if(!owned&&item){artwork(n,'PricePeanut',peanut,-18,-60,24,24);label(n,String(item.price),16,-60,44,28,19,ink);}
    if(selected)artwork(n,'Selected',art.get('check')!,55,56,26,26);
   });
   if(!owned&&trial){
    const item=trial,reason=styleNeed(account,item);
    if(reason)label(parent,reason,0,-363,495,54,25,ink);
    else illustratedButton(parent,'BuyWardrobeItem',account.peanuts<item.price?'还差 '+(item.price-account.peanuts)+' 花生':'买下换上',0,-365,'primary',()=>equip(tab,item.index));
   }
  }
  render();
 }catch(e){if(isValid(layer,true)){layer.destroy();notify(e instanceof Error?e.message:'衣帽间加载失败');}}
}
