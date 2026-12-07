import {registerCollectionRound,settleCollectionRound} from '../kitchen/SharedEnergy';
import {artwork,hit,levelSelection,selectFrames} from '../kitchen/LevelSelection';
import {coverScreen,touchLocal} from '../../framework/cocos/ScreenBackdrop';
import {illustratedNav} from '../../framework/cocos/IllustratedControls';
import {riverClears,settleRiverGame} from '../kitchen/RiverGameLink';
import {Button,Color,EventTouch,UIOpacity,Node,Rect,Size,Sprite,SpriteFrame,UITransform,Vec3,resources,Tween,tween} from 'cc';
import {UIService,uiNode} from '../../framework/cocos/UIService';
import {序列帧播放器} from '../../framework/cocos/序列帧播放器';
import {root,label,choicePanel} from '../kitchen/KitchenUI';
import {animationPlayer,playKitchenClip} from '../kitchen/KitchenAnimationLibrary';
import {CROPS,Harvest} from '../harvest/Harvest';
import {Transport} from '../harvest/HarvestTransport';
import {makeRack,makeTrough} from '../harvest/HarvestJars';
import {BubbleBoard,bubbleAmmo,bubbleStages,makeBubbleLevel,Bubble,Point} from './BubbleRules';
import {markFormalControls} from '../kitchen/BattleUI';
import {KitchenSound} from '../kitchen/KitchenSound';
const load=(p:string)=>new Promise<SpriteFrame>((ok,no)=>resources.load(p+'/spriteFrame',SpriteFrame,(e,f)=>e?no(e):ok(f)));
const instructionPaper='art/latest/demo2/guide',swapPaper='art/latest/illustrated/compact';
export const bubblePaths=[instructionPaper,swapPaper,...['tube-mask','tube-front','jar-mask','jar-back','jar-front',...CROPS].map(k=>'art/latest/harvest/pantry/'+k),...['burst','film','background','launcher','aim-dot'].map(k=>'art/latest/bubble/'+k),...['cork','glint'].map(k=>'art/latest/harvest/butterfly/'+k)];
export function registerBubble(ui:UIService){let selected=0;
 ui.register('bubble-select',()=>{
  const cleared=riverClears('fish');
  return levelSelection('BubbleSelect','bubble',bubbleStages.map((_,i)=>({number:i+1,current:i===selected,cleared:cleared.includes(String(i+1)),
   run:()=>{selected=i;void ui.go('bubble-play');}})),()=>void ui.go('town-fishing'));
 });
 registerCollectionRound(ui,'bubble-play','bubble-select',async()=>{
 const keys=['tube-mask','tube-front','jar-mask','jar-back','jar-front',...CROPS],frames=await Promise.all(keys.map(k=>load('art/latest/harvest/pantry/'+k))),shell=await load('art/latest/bubble/burst');
 // Cork is shared with the existing harvest artwork, not regenerated.
 const cork=await load('art/latest/harvest/butterfly/cork');const art=new Map(keys.map((k,i)=>[k,frames[i]]));art.set('cork',cork);art.set('background',await load('art/latest/bubble/background'));art.set('launcher',await load('art/latest/bubble/launcher'));art.set('aim-dot',await load('art/latest/bubble/aim-dot'));art.set('glint',await load('art/latest/harvest/butterfly/glint'));
 const [skin,paper,swapFace]=await Promise.all([selectFrames(['header']),load(instructionPaper),load(swapPaper)]);
 art.set('film',await load('art/latest/bubble/film'));
 const pauseFrame=await load('art/latest/round-hud/pause');
 const page=root('BubblePlay'),nodes=new Map<number,Node>(),board=new BubbleBoard(makeBubbleLevel(selected)),sound=new KitchenSound();
 let dead=false,paused=false,shooting=false,ended=false,falling=0,turn=0,swapped=false,next=bubbleAmmo(selected,0,board.bubbles);
 const pic=(p:Node,k:string,x:number,y:number,w:number,h:number,name=k)=>{const n=uiNode(p,name,x,y,w,h),s=n.addComponent(Sprite);s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;s.spriteFrame=art.get(k)!;const z=s.spriteFrame.originalSize,f=Math.min(w/z.width,h/z.height);n.getComponent(UITransform)!.setContentSize(z.width*f,z.height*f);return n;};
 coverScreen(pic(page,'background',0,0,720,1280));markFormalControls(page);
 const fx=Array.from({length:24},(_,i)=>{const f=new SpriteFrame(),w=shell.texture.width/6,h=shell.texture.height/4;f.reset({texture:shell.texture,rect:new Rect(i%6*w,Math.floor(i/6)*h,w,h),originalSize:new Size(w,h)});return f;});
 const visual=uiNode(page,'Bubbles',0,0,720,1280);
 function bubble(b:Bubble){const p=board.center(b.row,b.col),n=uiNode(visual,'Bubble-'+b.id,p.x,p.y,44,44);pic(n,CROPS[b.color],0,0,32,32,'Food');pic(n,'film',0,0,44,44,'BubbleFront');nodes.set(b.id,n);return n;}
 board.bubbles.forEach(bubble);
 const source={x:0,y:-254},actor=uiNode(page,'HamsterLauncher',-65,-260,140,140),player=animationPlayer(actor,140,140);void playKitchenClip(player,'hamster/idle_empty',true);
 const gun=pic(page,'launcher',0,-282,82,82),ammo=pic(page,CROPS[next],0,-254,34,34,'CurrentFood');
 pic(page,'film',0,-254,49,49,'AmmoShell');
 let upcoming=bubbleAmmo(selected,1,board.bubbles);
 artwork(page,'SwapPlate',swapFace,147,-291,156,58);
 const preview=pic(page,CROPS[upcoming],101,-291,30,30,'NextFood');
 pic(page,'film',101,-291,40,40,'NextShell');
 const nextLabel=label(page,'点击换珠',170,-291,85,36,20,'#493422');
 nextLabel.isBold=true;
 const aim=uiNode(page,'Aim',0,0,720,1280),dots:Node[]=[];const clearAim=()=>dots.forEach(n=>n.active=false);
 function showAmmo(n:Node,color:number,box:number){
  const frame=art.get(CROPS[color])!,size=frame.originalSize,k=Math.min(box/size.width,box/size.height);
  n.getComponent(Sprite)!.spriteFrame=frame;n.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);
 }
 const counts=[0,1,2].map(c=>board.bubbles.filter(b=>b.color===c).length);
 const game=new Harvest({plants:[],queue:[],lanes:counts.map((count,c)=>Array.from({length:Math.ceil(count/12)},(_,i)=>({color:'YRBGOW'[c],size:Math.min(12,count-i*12)})))}),transport=new Transport(game,180,()=>!board.bubbles.length&&!shooting&&!falling);
 // A future flight must not complete the shared transport before the board clears.
 const lower=uiNode(page,'ReusedHarvest',0,0,720,1280);
 const trayY=-400,bin=makeTrough(lower,pic,art.get('tube-mask')!,trayY);
 const sparkle=(x:number,y:number)=>{const n=pic(page,'glint',x,y,65,65);tween(n).to(.35,{scale:new Vec3(1.6,1.6,1)}).call(()=>n.destroy()).start();};const rack=makeRack(lower,pic,game,sparkle,art.get('jar-mask'),()=>sound.play('cook_done'),{centerY:-530,waitingY:-690,scale:.62});const beltNodes=new Map<number,Node>();let inFlight=0;const sealing=new Set<number>();
 function land(color:number,x:number){const id=game.plants.length;game.plants.push({x:0,y:0,color,picked:false});const item=transport.collect(id,x);if(item)beltNodes.set(id,pic(bin,CROPS[color],item.x,item.y,item.size,item.size));}
 function pop(b:Bubble){const n=nodes.get(b.id);if(!n)return;nodes.delete(b.id);n.getChildByName('BubbleFront')!.destroy();const burst=uiNode(visual,'Burst24',n.position.x,n.position.y,66,66),p=burst.addComponent(序列帧播放器);p.anchorCanvasWidth=66;p.anchorCanvasHeight=66;void p.playFrames(fx,{fps:48,loop:false,onComplete:()=>burst.destroy()});falling++;const endX=Math.max(-285,Math.min(285,n.position.x));tween(n).to(.55,{position:new Vec3(endX,trayY+39,0)},{easing:'quadIn'}).call(()=>{if(!dead){falling--;land(b.color,endX);sound.play('harvest_drop');}n.destroy();}).start();}
 let blocked=false;let direction:Point={x:0,y:1};
 function target(e:EventTouch){
  const p=touchLocal(page,e);
  direction={x:p.x-source.x,y:Math.max(40,p.y-source.y)};
  gun.angle=-Math.atan2(direction.x,direction.y)*180/Math.PI;
  clearAim();const path=board.trace(source,direction).points;
  let dot=0,left=17;
  const mark=(x:number,y:number,scale:number)=>{
   const n=dots[dot]??(dots[dot]=pic(aim,'aim-dot',0,0,19,19));dot++;
   n.active=true;n.setPosition(x,y);n.setScale(scale,scale,1);
  };
  for(let i=1;i<path.length&&dot<78;i++){
   const a=path[i-1],b=path[i],d=Math.hypot(b.x-a.x,b.y-a.y);
   if(!d)continue;
   for(;left<d&&dot<78;left+=26)mark(a.x+(b.x-a.x)*left/d,a.y+(b.y-a.y)*left/d,1);
   left-=d;
  }
  const end=path[path.length-1];if(end&&path.length>1)mark(end.x,end.y,1.6);
 }
 const touch=uiNode(page,'ShooterInput',0,100,660,900);let finger:number|null=null;
 touch.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{if(!paused&&!shooting&&!ended&&board.bubbles.length>0&&finger===null){finger=e.getID();target(e);}});touch.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>{if(e.getID()===finger)target(e);});
 touch.on(Node.EventType.TOUCH_CANCEL,()=>{finger=null;clearAim();});
 touch.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{if(e.getID()!==finger)return;finger=null;if(paused||ended||shooting||!board.bubbles.length)return;target(e);clearAim();const result=board.shoot(source,direction,next);if(!result.valid)return;game.reserveSupply(next);rack.refresh();sound.play('fly');shooting=true;const shot=uiNode(visual,'FlyingBubble',source.x,source.y,44,44);pic(shot,CROPS[next],0,0,32,32);pic(shot,'film',0,0,44,44,'BubbleFront');
 let t=tween(shot);for(let i=1;i<result.path.length;i++){const a=result.path[i-1],b=result.path[i];t=t.to(Math.hypot(b.x-a.x,b.y-a.y)/1000,{position:new Vec3(b.x,b.y)});}t.call(()=>{shot.destroy();if(dead)return;const b=result.added!;bubble(b);const cleared=[...result.removed,...result.dropped];cleared.forEach(pop);if(cleared.length){sound.play('bubble');const amplitude=Math.min(4,1+cleared.length/6);tween(visual).by(.04,{position:new Vec3(amplitude,0)}).by(.06,{position:new Vec3(-amplitude*2,0)}).to(.08,{position:new Vec3()}).start();}shooting=false;blocked=board.bubbles.some(v=>board.center(v.row,v.col).y<source.y+board.config.radius*2);turn++;swapped=false;
 next=board.bubbles.some(v=>v.color===upcoming)?upcoming:bubbleAmmo(selected,turn,board.bubbles);
 upcoming=bubbleAmmo(selected,turn+1,board.bubbles);showAmmo(preview,upcoming,30);showAmmo(ammo,next,34);nextLabel.string='点击换珠';
 }).start();});
 const heading=artwork(page,'LevelHeading',skin.get('header')!,0,607,360,62);
 const headingWidth=heading.getComponent(UITransform)!.width;
 const title=label(heading,'第'+(selected+1)+'关 · '+bubbleStages[selected].name,0,2,headingWidth-20,41,24,'#4E3828');
 title.enableWrapText=false;title.isBold=true;
 const instructions=artwork(page,'StageGuide',paper,0,551,430,46);
 const tip=label(instructions,bubbleStages[selected].tip,0,1,instructions.getComponent(UITransform)!.width-22,32,21,'#493422');
 tip.enableWrapText=false;
 const swap=uiNode(page,'SwapFood',147,-291,156,58);
 hit(swap,()=>{
  if(dead||ended||paused||shooting||!board.bubbles.length)return;
  if(swapped){ui.notify('发射后可以再次换珠');return;}
  if(next===upcoming){ui.notify('两颗都是同一种食材');return;}
  [next,upcoming]=[upcoming,next];swapped=true;
  showAmmo(ammo,next,34);showAmmo(preview,upcoming,30);nextLabel.string='本发已换';
  sound.play('step');
 });
 illustratedNav(page,'BubbleBack','选关',-271,587,()=>void ui.go('bubble-select'));
 function setPause(value:boolean){paused=value;finger=null;clearAim();for(const tr of page.getComponentsInChildren(UITransform)){const n=tr.node;for(const target of [n,...n.components])value?Tween.pauseAllByTarget(target):Tween.resumeAllByTarget(target);}for(const p of page.getComponentsInChildren(序列帧播放器))value?p.pause():p.resume();value?sound.pause():sound.resume();}
 const pause=artwork(page,'Pause',pauseFrame,292,588,64,64);pause.addComponent(Button);pause.on(Button.EventType.CLICK,()=>{if(paused||ended)return;setPause(true);choicePanel(page,'休息一下','准备好了继续收集',[{title:'继续开工',run:()=>setPause(false)},{title:'重试本关',run:()=>void ui.go('bubble-play')},{title:'选关',run:()=>void ui.go('bubble-select')},{title:'回到钓场',run:()=>void ui.go('town-fishing')}],false,{formal:true});});
 function tick(dt:number){if(dead||paused||ended)return;transport.step(Math.min(dt,.04),(p,slot,d)=>{beltNodes.get(p.id)?.destroy();beltNodes.delete(p.id);inFlight++;if(d.full)sealing.add(slot);const nextJar=game.preview(slot),grain=pic(page,CROPS[p.color],p.x,trayY+p.y,22,22,'JarDrop');tween(grain).to(.23,{position:new Vec3([-230,-3,228][slot],-480,0)},{easing:'quadIn'}).call(()=>{grain.destroy();if(dead)return;inFlight--;sound.play('harvest_drop');rack.arrive(slot,d,nextJar);if(d.full)sealing.delete(slot);}).start();},i=>!sealing.has(i)&&rack.ready(i));for(const p of transport.pieces){const n=beltNodes.get(p.id);if(n){n.active=p.age>=p.entry;n.setPosition(p.x,p.y);n.angle=p.angle;}}if(blocked||game.status==='lost'||(!board.bubbles.length&&!shooting&&!falling&&!transport.pieces.length&&!inFlight&&!rack.busy)){ended=true;const lost=blocked||game.status==='lost';const practice=lost?'':settleRiverGame('fish',String(selected+1));settleCollectionRound(page,!lost);sound.play(lost?'lose':'win');choicePanel(page,blocked?'气泡碰到发射器啦':lost?'输送槽满啦':'收集完成啦！',practice, [...(!lost&&selected+1<bubbleStages.length?[{title:'下一关',run:()=>{selected++;void ui.go('bubble-play');}}]:[]),{title:'重试本关',run:()=>void ui.go('bubble-play')},{title:'选关',run:()=>void ui.go('bubble-select')},{title:'回到钓场',run:()=>void ui.go('town-fishing')}],false,{formal:true});}}
 player.schedule(tick,0);return{node:page,dispose:()=>{dead=true;sound.dispose();player.unschedule(tick);player.stop();rack.dispose();for(const tr of page.getComponentsInChildren(UITransform))for(const target of [tr.node,...tr.node.components])Tween.stopAllByTarget(target);page.once(Node.EventType.NODE_DESTROYED,()=>fx.forEach(f=>f.destroy()));}};
 });
}

