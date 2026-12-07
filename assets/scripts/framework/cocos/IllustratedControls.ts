import {Button,Color,Label,Node,resources,Sprite,SpriteFrame,UITransform} from 'cc';
import {playUIFeedback,uiNode} from './UIService';
import {setTextStyle} from './TextStyles';

export type ControlKind='primary'|'secondary'|'compact'|'small';
const specifications={
 primary:{key:'primary',width:224,height:70,font:27},
 secondary:{key:'secondary',width:224,height:70,font:27},
 compact:{key:'compact',width:156,height:58,font:23},
 small:{key:'small',width:120,height:48,font:20},
 nav:{key:'nav',width:146,height:64,font:24},
} as const;
const controlPath=(key:string)=>'art/latest/'+(key==='arrow'?'select/select-back':key==='primary'||key==='secondary'?'round-hud/'+key:'illustrated/'+key);
export const illustratedPaths=['primary','secondary','compact','small','nav','arrow'].map(controlPath);
export function preloadIllustratedControls(){
 return Promise.all(illustratedPaths.map(path=>new Promise<SpriteFrame>((ok,no)=>
  resources.load(path+'/spriteFrame',SpriteFrame,(err,frame)=>err?no(err):ok(frame)))));
}
function paint(host:Node,name:string,key:string,x:number,width:number,height:number){
 const frame=resources.get(controlPath(key)+'/spriteFrame',SpriteFrame);
 if(!frame)throw Error('缺少手绘控件 '+key);
 const size=frame.originalSize,ratio=Math.min(width/size.width,height/size.height);
 const art=uiNode(host,name,x,0,width,height);
 const sprite=art.getComponent(Sprite)??art.addComponent(Sprite);sprite.type=Sprite.Type.SIMPLE;sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;sprite.spriteFrame=frame;
 art.getComponent(UITransform)!.setContentSize(size.width*ratio,size.height*ratio);
 return art.getComponent(UITransform)!;
}
function make(host:Node,id:string,title:string,x:number,y:number,kind:keyof typeof specifications,run:()=>void){
 const spec=specifications[kind],nav=kind==='nav';
 const node=uiNode(host,id,x,y,spec.width,spec.height);
 // The press target can be larger than the painted face; the face always keeps its native ratio.
 const face=paint(node,'ButtonFace',spec.key,0,spec.width,spec.height);
 if(nav)paint(node,'ReturnArrow','arrow',-40,22,24);
 const captionWidth=face.width-(nav?62:24),captionHeight=face.height-12;
 const caption=uiNode(node,'Label',nav?13:0,0,captionWidth,captionHeight);
 // Action prefabs already own their caption. Keep it above the newly attached painted face.
 caption.setSiblingIndex(node.children.length-1);
 caption.setPosition(nav?13:0,0);
 caption.getComponent(UITransform)!.setContentSize(captionWidth,captionHeight);
 const label=caption.getComponent(Label)??caption.addComponent(Label);setTextStyle(label,spec.font,true);label.color=new Color().fromHEX('#4E3828');
 label.string=title;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;
 label.horizontalAlign=Label.HorizontalAlign.CENTER;label.verticalAlign=Label.VerticalAlign.CENTER;
 if(!node.getComponent(Button))node.addComponent(Button);
 node.on(Button.EventType.CLICK,()=>{playUIFeedback();run();});
 return node;
}
export function illustratedButton(host:Node,id:string,title:string,x:number,y:number,kind:ControlKind,run:()=>void){
 return make(host,id,title,x,y,kind,run);
}
export function illustratedNav(host:Node,id:string,title:string,x:number,y:number,run:()=>void){
 return make(host,id,title,x,y,'nav',run);
}
