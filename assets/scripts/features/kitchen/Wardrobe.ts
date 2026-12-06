import {tween,Tween,Vec3,Animation, AnimationClip, BlockInputEvents, Color, Graphics, instantiate, Node, Prefab, Sprite, SpriteFrame, sys} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {artwork,hit,plate} from './LevelSelection';
import {label} from './KitchenUI';

const slots=['hat','clothes','held'] as const;
type Slot=typeof slots[number];
type Look=Record<Slot,number>;
const captions={hat:'帽子',clothes:'服装',held:'工具'};
const storageKey='kitchen-wardrobe-prefab-v1';

export function wardrobeSkin(actor:Node){
 const frames=new Map<string,SpriteFrame>();
 const look:Look={hat:0,clothes:0,held:0};
 try{
  const saved=JSON.parse(sys.localStorage.getItem(storageKey)||'{}');
  for(const slot of ['hat','held'] as const)if(saved?.[slot]===-1)look[slot]=-1;
 }catch{/* Default to the complete prefab outfit. */}
 for(const side of ['Front','Back']){
  for(const part of actor.getChildByName(side)!.getComponentsInChildren(Sprite)){
   if(slots.includes(part.node.name as Slot))frames.set(side.toLowerCase()+'-'+part.node.name,part.spriteFrame!);
  }
 }
 function frame(side:string,slot:Slot){return frames.get(side+'-'+slot)!;}
 function apply(target:Node){
  for(const side of ['Front','Back']){
   for(const part of target.getChildByName(side)!.getComponentsInChildren(Sprite)){
    const slot=part.node.name as Slot;
    if(slots.includes(slot))part.enabled=look[slot]>=0;
   }
  }
 }
 apply(actor);
 return {look,frame,apply,wear(slot:Slot,index:number){
  if(slot==='clothes'&&index<0)return;
  const next={...look,[slot]:index};
  sys.localStorage.setItem(storageKey,JSON.stringify(next));Object.assign(look,next);apply(actor);
 }};
}

export function showWardrobe(page:Node,art:Map<string,SpriteFrame>,skin:Awaited<ReturnType<typeof wardrobeSkin>>,prefab:Prefab,idle:AnimationClip,notify:(s:string)=>void){
 if(page.getChildByName('WardrobeDialog'))return;
 const layer=uiNode(page,'WardrobeDialog',0,0,720,1280);layer.addComponent(BlockInputEvents);
 const shade=layer.addComponent(Graphics);shade.fillColor=new Color(40,26,17,150);shade.rect(-360,-640,720,1280);shade.fill();
 const panel=plate(layer,'WardrobePanel',art.get('sheet')!,0,0,650,833);
 const ink='#56351F';
 artwork(panel,'TitlePaw',art.get('settings-paw')!,-87,350,43,43);
 label(panel,'衣帽间',22,350,240,65,44,ink).isBold=true;
 hit(artwork(panel,'WardrobeClose',art.get('close')!,265,348,57,57),()=>layer.destroy());
 const portrait=instantiate(prefab);panel.addChild(portrait);portrait.setPosition(-68,140);portrait.setScale(.9,.9,1);
 const anim=portrait.getComponent(Animation)!;anim.clips=[...anim.clips,idle];anim.defaultClip=idle;anim.play(idle.name);
 let tab:Slot='hat',owned=true,controls:Node|undefined;
 function render(){
  skin.apply(portrait);
  if(controls){controls.removeFromParent();controls.destroy();}
  controls=uiNode(panel,'WardrobeControls',0,0,620,810);
  const parent=controls;
  function button(name:string,caption:string,x:number,y:number,w:number,h:number,active:boolean,click:()=>void){
   const n=plate(parent,name,art.get(active?'primary':'sheet')!,x,y,w,h);
   if(caption)label(n,caption,0,0,w-8,h-4,25,active?'#FFFFFF':ink).isBold=true;
   hit(n,click);return n;
  }
  function equip(slot:Slot,index:number){
   try{skin.wear(slot,index);render();Tween.stopAllByTarget(portrait);portrait.setScale(.85,.85,1);tween(portrait).to(.19,{scale:new Vec3(.9,.9,1)},{easing:'backOut'}).start();notify(index<0?'已卸下':'穿戴成功');}catch{notify('穿戴保存失败，请重试');}
  }
  slots.forEach((slot,i)=>{
   const index=skin.look[slot];
   const n=button('Equipment-'+slot,index<0?'空':'',210,246-i*91,84,80,false,()=>{tab=slot;owned=true;render();});
   if(index>=0)artwork(n,'Equipped',skin.frame('front',slot),0,0,63,61);
  });
  for(const [i,title] of ['已拥有','未拥有'].entries()){
   button('Filter-'+i,title,(i-.5)*202,-48,186,58,owned===(i===0),()=>{owned=i===0;render();});
  }
  slots.forEach((slot,i)=>{
   const selected=tab===slot;
   const n=button('Tab-'+slot,'',(i-1)*197,-127,184,65,selected,()=>{tab=slot;render();});
   artwork(n,'TabIcon',skin.frame('front',slot),-47,0,49,45);
   label(n,captions[slot],24,0,98,54,26,selected?'#FFFFFF':ink).isBold=true;
  });
  if(!owned){label(parent,'暂无未拥有的装扮',0,-260,440,56,27,ink);return;}
  {
   const index=0;
   const selected=skin.look[tab]===index;
   const n=button('Item-'+tab+'-'+index,'',-206+index*157,-257,142,145,selected,()=>{
    if(selected){if(tab!=='clothes')equip(tab,-1);return;}
    equip(tab,index);
   });
   artwork(n,'ItemIcon',skin.frame('front',tab),0,0,104,93);
   if(selected)artwork(n,'Selected',art.get('check')!,52,50,33,33);
  }
 }
 render();
}
