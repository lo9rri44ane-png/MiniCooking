import {_decorator,Canvas,Component,Graphics,Node,UITransform,view} from 'cc';
const {ccclass}=_decorator;

/** Expand the existing modal scrim and hit area without changing any of its child controls. */
@ccclass('ScreenShade')
export class ScreenShade extends Component{
 private signature='';
 lateUpdate(){
  const g=this.node.getComponent(Graphics),canvas=this.node.scene?.getComponentInChildren(Canvas);
  if(!g||!canvas)return;
  const visible=view.getVisibleSize(),scale=this.node.worldScale;
  const w=visible.width*canvas.node.worldScale.x/scale.x,h=visible.height*canvas.node.worldScale.y/scale.y;
  const tr=this.node.getComponent(UITransform)!,center=tr.convertToNodeSpaceAR(canvas.node.worldPosition);
  const next=[w,h,center.x,center.y].join('|');if(this.signature===next)return;this.signature=next;
  tr.setContentSize(w,h);tr.setAnchorPoint(.5-center.x/w,.5-center.y/h);
  g.clear();g.rect(center.x-w/2,center.y-h/2,w,h);g.fill();
 }
}
export function coverShade(node:Node){return node.getComponent(ScreenShade)??node.addComponent(ScreenShade);}

