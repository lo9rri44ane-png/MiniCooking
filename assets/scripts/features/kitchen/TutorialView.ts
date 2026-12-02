import {SwipeDirectionCue} from './SwipeDirectionCue';
import {breakfastImage} from './BreakfastArt';
import {Node,Graphics,Color,Button,Vec3,Tween,tween,BlockInputEvents,UIOpacity} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {TutorialFlow} from './TutorialFlow';
import type {GuideSequence,GuideEvent,GuideStep} from './TutorialFlow';
import type {Direction,Cell} from './Rules';

export interface GuideTarget {x:number;y:number;width:number;height:number;}
export interface TutorialOptions {
 target:(id:string)=>GuideTarget|undefined;
 move:(direction:Direction)=>Promise<boolean>;
 activate?:(target:string)=>Promise<boolean>;
 demo:()=>Cell[];
 completed:(id:string)=>void;
}
export class TutorialView {
 readonly flow:TutorialFlow;private parent:Node;private options:TutorialOptions;private layer:Node|null=null;private stopped=false;private pending=false;private saved=new Set<string>();private animated:object[]=[];private swipeCue:SwipeDirectionCue|null=null;
 constructor(parent:Node,sequences:GuideSequence[],options:TutorialOptions){this.parent=parent;this.flow=new TutorialFlow(sequences.map(sequence=>({...sequence,steps:sequence.steps.filter(step=>step.kind==='click'||step.kind==='swipe')})));this.options=options;this.render();}
 get active():boolean{return !this.stopped&&!this.flow.done;}
 private clear():void{this.swipeCue?.dispose();this.swipeCue=null;for(const n of this.animated)Tween.stopAllByTarget(n);this.animated=[];if(this.layer){this.layer.removeFromParent();this.layer.destroy();this.layer=null;}}
 stop():void{this.stopped=true;this.clear();}
 private advance(event:GuideEvent):void{if(!this.active||!this.flow.advance(event))return;for(const id of this.flow.completed)if(!this.saved.has(id)){this.saved.add(id);this.options.completed(id);}this.render();}
 private perform(operation:()=>Promise<boolean>,event:GuideEvent):void{
  if(this.pending||!this.active)return;this.pending=true;
  // Remove all guide UI while the real move or recipe action is being shown.
  if(this.layer)this.layer.active=false;
  void operation().then(ok=>{this.pending=false;if(!this.active)return;if(ok)this.advance(event);else{if(this.layer)this.layer.active=true;}}).catch(()=>{this.pending=false;if(this.active&&this.layer)this.layer.active=true;});
 }
 swipe(direction:Direction):boolean{
  if(!this.active)return false;if(this.pending)return true;const step=this.flow.step!;
  if(step.kind!=='swipe')return true;
  if(step.direction!==direction)return true;
  this.perform(()=>this.options.move(direction),{type:'swipe',direction});return true;
 }
 private outline(layer:Node,target:GuideTarget,clickable:boolean,activate?:()=>void,name?:string):void{
  const hit=uiNode(layer,name||(clickable?'GuideTarget':'GuideSwipeOutline'),target.x,target.y,target.width+12,target.height+12),g=(hit.getComponent(Graphics)||hit.addComponent(Graphics));
  g.clear();g.lineWidth=12;g.strokeColor=new Color(255,190,37,100);g.roundRect(-(target.width+12)/2,-(target.height+12)/2,target.width+12,target.height+12,12);g.stroke();
  g.lineWidth=6;g.strokeColor=new Color(255,201,48,255);g.roundRect(-(target.width+8)/2,-(target.height+8)/2,target.width+8,target.height+8,10);g.stroke();
  g.lineWidth=2;g.strokeColor=new Color(255,255,239,255);g.roundRect(-target.width/2,-target.height/2,target.width,target.height,9);g.stroke();
  const pulse=tween(hit).to(.5,{scale:new Vec3(1.018,1.018,1)}).to(.5,{scale:new Vec3(1,1,1)}).union().repeatForever();pulse.start();this.animated.push(hit);
  if(clickable){(hit.getComponent(Button)||hit.addComponent(Button));hit.on(Button.EventType.CLICK,()=>{if(!this.pending)activate?.();});}
 }
 private render():void{
  this.clear();if(!this.active)return;const step=this.flow.step!;
  const layer=uiNode(this.parent,'TutorialOverlay',0,0,720,1280);this.layer=layer;
  const target=(step.kind==='click'||step.kind==='swipe')&&step.target?this.options.target(step.target):undefined;
  if(step.kind==='click'&&!target){this.advance({type:'target',target:step.target!});return;}
  if(step.kind==='click'&&target){
   // Four non-overlapping input shields leave the actual target fully visible.
   const left=Math.max(-360,target.x-target.width/2-5),right=Math.min(360,target.x+target.width/2+5);
   const bottom=Math.max(-640,target.y-target.height/2-5),top=Math.min(640,target.y+target.height/2+5);
   const shade=(x1:number,y1:number,x2:number,y2:number)=>{
    const w=x2-x1,h=y2-y1;if(w<=0||h<=0)return;
    const strip=uiNode(layer,'FocusShade',(x1+x2)/2,(y1+y2)/2,w,h);
    const g=strip.getComponent(Graphics)||strip.addComponent(Graphics);
    g.fillColor=new Color(13,21,42,164);g.rect(-w/2,-h/2,w,h);g.fill();strip.addComponent(BlockInputEvents);
   };
   shade(-360,top,360,640);shade(-360,-640,360,bottom);
   shade(-360,bottom,left,top);shade(right,bottom,360,top);
  }
  if(target)this.outline(layer,step.kind==='swipe'?{...target,width:Math.max(1,target.width-42),height:Math.max(1,target.height-42)}:target,step.kind==='click',()=>this.perform(()=>this.options.activate?.(step.target!)||Promise.resolve(true),{type:'target',target:step.target!}));
  if(step.kind==='click'&&target){
   const aimX=target.x+Math.min(48,target.width*.18),aimY=target.y,dy=target.y>280?-58:58,dx=50;
   const arrow=uiNode(layer,'GuideClickArrow',aimX+dx,aimY+dy,92,62);breakfastImage(arrow,'ClickArrowArt','v15/ui/guide_arrow',0,0,92,62);arrow.angle=Math.atan2(-dy,-dx)*180/Math.PI;
   const opacity=arrow.getComponent(UIOpacity)||arrow.addComponent(UIOpacity);opacity.opacity=190;
   tween(arrow).to(.65,{position:new Vec3(aimX+dx*.84,aimY+dy*.84,0),scale:new Vec3(1.06,1.06,1)},{easing:'sineInOut'}).to(.65,{position:new Vec3(aimX+dx,aimY+dy,0),scale:new Vec3(.96,.96,1)},{easing:'sineInOut'}).union().repeatForever().start();
   tween(opacity).to(.65,{opacity:255},{easing:'sineInOut'}).to(.65,{opacity:190},{easing:'sineInOut'}).union().repeatForever().start();this.animated.push(arrow,opacity);
  }
  for(const id of step.kind==='swipe'?step.focus||[]:[]){const focus=this.options.target(id);if(focus)this.outline(layer,focus,false,undefined,'GuideFocus-'+id);}
  if(step.kind==='swipe'){const board=this.options.target('board');if(board)this.swipeCue=new SwipeDirectionCue(layer,step.direction!,board.x,board.y);}
 }
}
