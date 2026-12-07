import {BlockInputEvents,Color,instantiate,Label,Node,Prefab,resources,Sprite,SpriteFrame,sys,UITransform} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {parse} from '../merge/MergeRules';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {cast,newWeek} from './FirstWeek';
import {homePaper} from './HomePaper';
import {label} from './KitchenUI';
import {artwork,hit} from '../../framework/cocos/SpriteControls';
import {lessons,type Lesson} from './LifeGuideRules';

export function guideRead(id:Lesson){
 return parse(sys.localStorage.getItem(mergeSaveKey),Date.now()).week?.guides?.includes(id)??false;
}
export function rememberGuide(id:Lesson,offer?:string){
 const state=parse(sys.localStorage.getItem(mergeSaveKey),Date.now()),week=state.week??newWeek();
 if(!week.guides?.includes(id))sys.localStorage.setItem(mergeSaveKey,JSON.stringify({...state,week:{...week,...(offer?{guideOffer:offer}:{}),guides:[...(week.guides??[]),id]}}));
}
// Used on location and activity entry. The player can see the actual workbench behind the dialogue.
export function placeLesson(parent:Node,id:Lesson,paper:SpriteFrame,enter=()=>{}){
 if(guideRead(id)){enter();return;}
 if(parent.getChildByName('LocationLesson'))return;
 const [person,title,line]=lessons[id],layer=uiNode(parent,'LocationLesson',0,0,720,1280);
 layer.getComponent(UITransform)!.setContentSize(2400,3200);layer.addComponent(BlockInputEvents);
 const hero=resources.get('HamsterWardrobe',Prefab);
 if(hero){
  const listener=instantiate(hero);listener.name='GuideListener';layer.addChild(listener);
  listener.setPosition(-199,-201);listener.setScale(.54,.54,1);
  for(const part of listener.getComponentsInChildren(Sprite))part.color=new Color(218,211,198);
 }
 const face=['rabbit','bear','otter','fox','magpie'][person];
 resources.load('art/latest/home/social/'+face+'/spriteFrame',SpriteFrame,(err,frame)=>{
  if(!err&&layer.isValid&&layer.parent)artwork(layer,'GuideSpeaker',frame,204,-202,160,176);
 });
 const box=homePaper(layer,'GuideDialogue',paper,0,-422,658,257);
 label(box,cast[person][0]+' · '+title,0,82,560,44,25).isBold=true;
 const words=label(box,'',0,-3,555,114,26);words.horizontalAlign=Label.HorizontalAlign.LEFT;
 label(box,'继续 ▾',218,-87,102,37,19);
 let i=0,closed=false;
 const timer=setInterval(()=>{words.string=line.slice(0,++i);if(i>=line.length)clearInterval(timer);},32);
 layer.once(Node.EventType.NODE_DESTROYED,()=>clearInterval(timer));
 hit(box,()=>{
  if(closed)return;
  if(i<line.length){i=line.length;clearInterval(timer);words.string=line;return;}
  closed=true;rememberGuide(id);layer.removeFromParent();layer.destroy();enter();
 });
}
