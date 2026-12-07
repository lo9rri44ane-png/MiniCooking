import {homeSocial} from './HomeSocial';
import {readHomeTime} from './HomeClock';
import {homeDecor,selectedDecor,decorRoom} from './HomeDecor';
import {wardrobeSkin,showWardrobe} from './Wardrobe';
import {Animation, AnimationClip, EventTouch, instantiate, Node, Prefab, resources, SpriteFrame, tween, Tween, UITransform, Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {touchLocal} from '../../framework/cocos/ScreenBackdrop';
import {artwork, hit, plate, selectFrames} from './LevelSelection';
import {energyWidget, label, root} from './KitchenUI';
import {sharedEnergy} from './SharedEnergy';

export async function hamsterHome(start:()=>void, outing:()=>void, settings:(page:Node)=>void, notify:(message:string)=>void){
 const selected=selectedDecor();
 const actions=['wardrobe','outing','stove','decorate','album'];
 const [art, room, prefab, idle,icons]=await Promise.all([
  selectFrames(['header','nut','settings','primary','sheet','close','check','settings-paw','page-next']),
  decorRoom(selected[0]),
  new Promise<Prefab>((ok,no)=>resources.load('HamsterWardrobe',Prefab,(error,asset)=>error?no(error):ok(asset))),
  new Promise<AnimationClip>((ok,no)=>resources.load('IdleFront',AnimationClip,(error,asset)=>error?no(error):ok(asset))),
  Promise.all(actions.map(key=>new Promise<SpriteFrame>((ok,no)=>resources.load('art/latest/home/actions/'+key+'/spriteFrame',SpriteFrame,(err,frame)=>err?no(err):ok(frame))))),
 ]);
 const page=root('HamsterHome');
 const floor=artwork(page,'HomeRoom',room,0,0,720,1280);
 const feet=uiNode(page,'HamsterPosition',0,-170,1,1);
 const actor=instantiate(prefab);
 feet.addChild(actor);
 const skin=await wardrobeSkin(actor);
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
  const p=touchLocal(page,event);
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
 function homeAction(host:Node,id:string,title:string,key:string,x:number,y:number,w:number,h:number,main=false){
  const n=uiNode(host,id,x,y,w,h),compact=w<110,iconSize=compact?58:87;
  artwork(n,'ActionIcon',icons[actions.indexOf(key)],0,compact?10:15,iconSize,iconSize);
  const caption=artwork(n,'ActionTag',art.get(main?'primary':'header')!,0,compact?-28:-39,compact?84:140,compact?31:43);
  label(caption,title,0,1,compact?78:124,compact?29:36,compact?18:23,'#4E3828').isBold=true;
  return n;
 }
 const button=homeAction(page,'HomeStart','料理台','stove',227,-545,175,120,true);
 const outside=homeAction(page,'HomeOuting','外出','outing',0,-545,175,120);
 const clock=artwork(page,'HomeClock',art.get('header')!,-65,561,213,66);
 const clockText=label(clock,'',0,0,215,58,24,'#62452F');clockText.isBold=true;
 const tick=()=>{const t=readHomeTime();clockText.string='第'+t.day+'天  '+t.time;};tick();
 const growth=uiNode(page,'GrowthMenu',-225,-547,201,93);
 const closet=homeAction(growth,'OpenWardrobe','衣帽间','wardrobe',0,2,175,120);
 const social=await homeSocial(page,art,notify,start);
 social.bind('wardrobe',closet,()=>showWardrobe(page,art,skin,prefab,idle,notify));
 social.bind('merge',button,start);social.bind('outing',outside,outing);
 const decor=await homeDecor(page,floor,[energy,settingsButton,button,outside,growth,input,clock,social.scene],art,notify,skin,selected);
 const decorate=homeAction(growth,'OpenDecor','装修','decorate',-47,110,96,96);social.bind('decor',decorate,decor.open);
 const album=homeAction(growth,'OpenAlbum','图鉴','album',62,110,96,96);social.bind('album',album,()=>decor.album(social.archive));
 social.tick();
 const timer=setInterval(()=>{tick();social.tick();},500);
 return {node:page,dispose:()=>{clearInterval(timer);social.dispose();Tween.stopAllByTarget(feet);animation.stop();}};
}
