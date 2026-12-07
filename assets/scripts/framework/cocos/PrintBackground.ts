import {prefabAssetPath} from './PrefabPaths';
import {_decorator,Canvas,Component,instantiate,Node,Prefab,resources,Sprite,UITransform,Vec3,view} from 'cc';

const {ccclass,property}=_decorator;
export const PRINT_BACKGROUND_PATH=prefabAssetPath('PrintBackground');

@ccclass('PrintBackground')
export class PrintBackground extends Component {
    @property(Sprite) print:Sprite|null=null;
    @property({min:0.05,tooltip:'印花原图的显示比例'}) patternScale=.76;
    @property({min:1,tooltip:'向左上移动一个完整图案周期所需的秒数'}) loopSeconds=70;
    private phase=0;
    private tileWidth=0;
    private tileHeight=0;
    private canvas:Node|null=null;
    private center=new Vec3();

    onEnable(){
        this.resize();
        this.node.on(Node.EventType.SIZE_CHANGED,this.resize,this);
    }
    onDisable(){this.node.off(Node.EventType.SIZE_CHANGED,this.resize,this);}
    private resize(){
        const image=this.print,frame=image?.spriteFrame;
        if(!image||!frame)return;
        const viewport=this.node.getComponent(UITransform)!;
        const scale=Math.max(.05,this.patternScale);
        this.tileWidth=frame.originalSize.width*scale;
        this.tileHeight=frame.originalSize.height*scale;
        image.node.setScale(scale,scale,1);
        image.node.getComponent(UITransform)!.setContentSize(
            (viewport.width+this.tileWidth+2)/scale,(viewport.height+this.tileHeight+2)/scale
        );
        this.positionPrint();
    }
    private positionPrint(){
        this.print?.node.setPosition((.5-this.phase)*this.tileWidth,(this.phase-.5)*this.tileHeight);
    }
    update(dt:number){
        const parent=this.node.parent;
        if(parent){
            if(!this.canvas?.isValid)this.canvas=this.node.scene?.getComponentInChildren(Canvas)?.node??null;
            if(this.canvas){
                const size=view.getVisibleSize(),scale=parent.worldScale,viewScale=this.canvas.worldScale;
                const w=size.width*viewScale.x/scale.x,h=size.height*viewScale.y/scale.y,t=this.node.getComponent(UITransform)!;
                if(Math.abs(t.width-w)>.01||Math.abs(t.height-h)>.01)t.setContentSize(w,h);
                parent.getComponent(UITransform)!.convertToNodeSpaceAR(this.canvas.worldPosition,this.center);
                if(Math.abs(this.node.position.x-this.center.x)>.01||Math.abs(this.node.position.y-this.center.y)>.01)this.node.setPosition(this.center.x,this.center.y,0);
            }
        }
        this.phase=(this.phase+dt/Math.max(1,this.loopSeconds))%1;
        this.positionPrint();
    }
}

export function addPrintBackground(parent:Node,width=720,height=1280){
    const template=resources.get(PRINT_BACKGROUND_PATH,Prefab);
    if(!template)throw Error('公共印花背景尚未载入');
    const node=instantiate(template);
    node.getComponent(UITransform)!.setContentSize(width,height);
    parent.addChild(node);
    return node;
}
