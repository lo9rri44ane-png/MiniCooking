import {_decorator,Canvas,Component,EventTouch,Node,Sprite,UITransform,Vec3,view} from 'cc';
const {ccclass}=_decorator;

/** Cover the visible canvas in the coordinate system of the scene, including the margins outside the HUD. */
@ccclass('ScreenBackdrop')
export class ScreenBackdrop extends Component {
 minimumWidth=0;
 centerY=0;
 private basis:Node|null=null;
 private last='';
 private point=new Vec3();
 onEnable(){this.last='';}
 lateUpdate(){
  const parent=this.node.parent,frame=this.node.getComponent(Sprite)?.spriteFrame;
  if(!parent||!frame)return;
  if(!this.basis||!this.basis.isValid){
   let n:Node|null=parent;while(n&&!n.getComponent(Canvas))n=n.parent;
   if(!n)return;this.basis=n;
  }
  const bounds=view.getVisibleSize(),world=parent.worldScale,origin=this.basis.worldPosition;
  const width=bounds.width*this.basis.worldScale.x/world.x,height=bounds.height*this.basis.worldScale.y/world.y;
  parent.getComponent(UITransform)!.convertToNodeSpaceAR(origin,this.point);
  const size=frame.originalSize,stamp=[width,height,this.point.x,this.point.y,size.width,size.height,this.minimumWidth,this.centerY].join('|');
  if(this.last===stamp)return;this.last=stamp;
  const k=Math.max(width/size.width,this.minimumWidth/size.width,(height+2*Math.abs(this.centerY))/size.height);
  this.node.getComponent(UITransform)!.setContentSize(size.width*k,size.height*k);
  this.node.setPosition(this.point.x,this.point.y+this.centerY,0);
 }
}
export function coverScreen(node:Node,minimumWidth=0,centerY=0){
 const backdrop=node.getComponent(ScreenBackdrop)??node.addComponent(ScreenBackdrop);
 backdrop.minimumWidth=minimumWidth;backdrop.centerY=centerY;return backdrop;
}

export {coverShade} from './ScreenShade';

/** Pointer locations arrive in screen pixels. The UI camera accounts for its viewport and safe-area offset. */
export function touchLocal(node:Node,event:EventTouch):Vec3{
 const p=event.getLocation(),camera=node.scene!.getComponentInChildren(Canvas)!.cameraComponent!;
 const local=node.getComponent(UITransform)!.convertToNodeSpaceAR(camera.screenToWorld(new Vec3(p.x,p.y,0)));
 local.z=0;return local;
}
