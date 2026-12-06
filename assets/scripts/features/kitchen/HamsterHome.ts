import {homeSocial} from './HomeSocial';
import {readHomeTime} from './HomeClock';
import {homeDecor} from './HomeDecor';
import {wardrobeSkin,showWardrobe} from './Wardrobe';
import {Animation, AnimationClip, EventTouch, instantiate, Node, Prefab, resources, SpriteFrame, tween, Tween, UITransform, Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {artwork, hit, plate, selectFrames} from './LevelSelection';
import {energyWidget, label, root} from './KitchenUI';
import {sharedEnergy} from './SharedEnergy';

export async function hamsterHome(start:()=>void, collection:()=>void, outing:()=>void, settings:(page:Node)=>void, notify:(message:string)=>void){
 const [art, room, prefab, idle]=await Promise.all([
  selectFrames(['header','nut','settings','primary','sheet','close','check','settings-paw']),
  new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/home/room/spriteFrame',SpriteFrame,(error,frame)=>error?no(error):ok(frame))),
  new Promise<Prefab>((ok,no)=>resources.load('HamsterWardrobe',Prefab,(error,asset)=>error?no(error):ok(asset))),
  new Promise<AnimationClip>((ok,no)=>resources.load('IdleFront',AnimationClip,(error,asset)=>error?no(error):ok(asset))),
 ]);
 const page=root('HamsterHome');
 const floor=artwork(page,'HomeRoom',room,0,0,720,1280);
 const feet=uiNode(page,'HamsterPosition',0,-170,1,1);
 const actor=instantiate(prefab);
 feet.addChild(actor);
 const skin=wardrobeSkin(actor);
 const scale=.57;
 actor.setPosition(0,158.5*scale);
 actor.setScale(scale,scale,1);
 const animation=actor.getComponent(Animation)!;
 animation.clips=[...animation.clips,idle];
 animation.defaultClip=idle;
 animation.playOnLoad=true;
 let clip='WalkFront',back=false,right=true,walking=false;
 function rest(){
  walking=false;
  back=false;right=true;
  actor.setScale(scale,scale,1);
  animation.play(idle.name);
 }
 actor.getChildByName('Front')!.active=true;
 actor.getChildByName('Back')!.active=false;
 function walk(event:EventTouch){
  const point=event.getUILocation();
  const p=floor.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(point.x,point.y));
  // The open floor lies below the slippers and cushion and above the foreground plant.
  if(p.y>0||p.y< -490)return;
  const target=new Vec3(Math.max(-245,Math.min(245,p.x)),Math.max(-390,Math.min(-38,p.y)),0);
  const dx=target.x-feet.position.x,dy=target.y-feet.position.y;
  const distance=Math.hypot(dx,dy);
  if(distance<3)return;
  Tween.stopAllByTarget(feet);
  if(Math.abs(dy)>4)back=dy>0;
  if(Math.abs(dx)>4)right=dx>0;
  const next=back?'WalkBack':'WalkFront';
  actor.setScale((right?1:-1)*scale,scale,1);
  if(!walking||next!==clip){
   clip=next;
   animation.play(clip);
   const state=animation.getState(clip);
   state.wrapMode=AnimationClip.WrapMode.Loop;
   state.speed=.65;
  }
  walking=true;
  tween(feet).to(distance/135,{position:target}).call(rest).start();
 }
 // A single input surface below the HUD also accepts touches over the character.
 const input=uiNode(page,'HomeFloorInput',0,0,720,1280);
 input.on(Node.EventType.TOUCH_START,walk);
 input.on(Node.EventType.TOUCH_MOVE,walk);
 energyWidget(page,sharedEnergy,-256,561,151,art.get('header'),art.get('nut'));
 const energy=page.getChildByName('ChestnutEnergy')!;
 const settingsButton=artwork(page,'OpenSettings',art.get('settings')!,292,554,78,78);
 hit(settingsButton,()=>settings(page));
 const button=plate(page,'HomeStart',art.get('primary')!,224,-545,204,82);
 label(button,'料理台',0,0,165,66,40,'#FFFFFF').isBold=true;
 hit(button,start);
 const outside=plate(page,'HomeOuting',art.get('primary')!,0,-545,172,82);
 label(outside,'外出',0,0,150,66,34,'#FFFFFF').isBold=true;
 hit(outside,outing);
 const games=plate(page,'HomeCollection',art.get('primary')!,-251,461,174,68);
 label(games,'小游戏',0,0,154,56,28,'#FFFFFF').isBold=true;hit(games,collection);
 const clock=plate(page,'HomeClock',art.get('header')!,-65,561,213,66);
 const clockText=label(clock,'',0,0,215,58,24,'#62452F');clockText.isBold=true;
 const tick=()=>{const t=readHomeTime();clockText.string='第'+t.day+'天  '+t.time;};tick();
 const growth=uiNode(page,'GrowthMenu',-241,-545,172,82);
 const closet=plate(growth,'OpenWardrobe',art.get('primary')!,0,0,172,82);
 label(closet,'衣帽间',0,0,155,66,34,'#FFFFFF').isBold=true;
 hit(closet,()=>showWardrobe(page,art,skin,prefab,idle,notify));
 const wardrobeFrames=new Map(['hat','clothes','held'].map(slot=>[slot,skin.frame('front',slot as 'hat'|'clothes'|'held')]));
 const social=await homeSocial(page,art,notify);
 const decor=await homeDecor(page,floor,[energy,settingsButton,button,outside,growth,input,games,clock,social.scene],art,notify,wardrobeFrames);
 const decorate=plate(growth,'OpenDecor',art.get('primary')!,0,96,172,74);
 label(decorate,'装修',0,0,150,60,30,'#FFFFFF').isBold=true;hit(decorate,decor.open);
 const album=plate(growth,'OpenAlbum',art.get('primary')!,0,182,172,74);
 label(album,'图鉴',0,0,150,60,30,'#FFFFFF').isBold=true;hit(album,()=>decor.album(social.archive));
 const timer=setInterval(()=>{tick();social.tick();},500);
 return {node:page,dispose:()=>{clearInterval(timer);social.dispose();Tween.stopAllByTarget(feet);animation.stop();}};
}
