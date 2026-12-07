import {installButtonPressFeedback} from './ButtonPressFeedback';
import {PrefabSlot} from './PrefabSlot';
import {PrefabSurface} from './PrefabSurface';
import {prefabNode} from './PrefabFactory';
import { fitWithin } from '../core/UILayout';
import { Node, UITransform, Graphics, Color, Label, Button, Layers, BlockInputEvents, Widget, SafeArea, isValid, Sprite, SpriteFrame, resources, tween, UIOpacity, Vec3 } from 'cc';
import { AsyncRouter } from '../core/AsyncRouter';
import {setTextStyle,setButtonTextStyle} from './TextStyles';
export type UITheme=(node:Node,role:'button'|'panel')=>void;
let pageFeedback:((id:string)=>void)|null=null;export function setUIPageFeedback(value:((id:string)=>void)|null):void{pageFeedback=value;}
let feedback:(()=>void)|null=null;export function setUIFeedback(value:(()=>void)|null):void{feedback=value;}export function playUIFeedback():void{feedback?.();}
let theme:UITheme|null=null;export function setUITheme(value:UITheme|null):void{theme=value;}
export interface PageView {
    node: Node;
    activate?: () => boolean | void;
    dispose?: () => void;
}
export function uiNode(parent: Node, name: string, x: number, y: number, width: number, height: number): Node { const node = prefabNode(name,parent); const surface=node.getComponent(PrefabSurface);if(surface)surface.runtimeBound=true; node.layer = Layers.Enum.UI_2D; if(node.parent!==parent)parent.addChild(node); if(!node.getComponent(PrefabSlot)?.preserveLayout){node.setPosition(x, y); (node.getComponent(UITransform)||node.addComponent(UITransform)).setContentSize(width, height);} return node; }
export function box(node: Node, color: string): void { const size = node.getComponent(UITransform)!.contentSize, g = node.getComponent(Graphics)||node.addComponent(Graphics); g.clear();if(node.getComponent(Sprite)?.spriteFrame){g.enabled=false;return;} if(!node.getComponent(PrefabSlot)?.preserveStyle)g.fillColor = new Color().fromHEX(color); g.roundRect(-size.width / 2, -size.height / 2, size.width, size.height, 16); g.fill(); }
export function text(parent: Node, value: string, x: number, y: number, width: number, height = 55, size = 25): Label { const node = uiNode(parent, 'Text', x, y, width, height); const label = node.getComponent(Label)||node.addComponent(Label); label.string = value; if(!node.getComponent(PrefabSlot)?.preserveStyle){setTextStyle(label,size); label.color = new Color().fromHEX('#704421');} label.horizontalAlign = Label.HorizontalAlign.CENTER; label.verticalAlign = Label.VerticalAlign.CENTER; label.overflow = Label.Overflow.SHRINK; return label; }
export function button(parent: Node, title: string, x: number, y: number, width: number, handler: () => unknown, onError: (e: unknown) => void): Node { if(theme)width=Math.min(width,66*5.82);const node = uiNode(parent, 'Button-' + title, x, y, width, 66); box(node, '#267E76');theme?.(node,'button'); const hit=node.getComponent(UITransform)!;const caption=text(node, title, 0, 0, hit.width - 24, hit.height-4,Math.min(28,hit.height*.44));setButtonTextStyle(caption,Math.min(28,hit.height*.44),!!theme); if(!node.getComponent(Button))node.addComponent(Button); node.on(Button.EventType.CLICK, () => { try {
    playUIFeedback();void Promise.resolve(handler()).catch(onError);
}
catch (e) {
    onError(e);
} }); return node; }
function stretch(node: Node): void { const w = node.addComponent(Widget); w.isAlignLeft = w.isAlignRight = w.isAlignTop = w.isAlignBottom = true; w.left = w.right = w.top = w.bottom = 0; w.alignMode = Widget.AlignMode.ON_WINDOW_RESIZE; w.updateAlignment(); }
const navigationDeclined = Symbol();
export class UIService {
    readonly pages: Node;
    readonly overlays: Node;
    readonly safe: Node;
    private layouts = new Map<Node, () => void>();
    private resize = () => { for (const child of this.pages.children)
        this.fitPage(child); for (const fn of this.layouts.values())
        fn(); };
    private fitPage(node: Node): void { const size = this.safe.getComponent(UITransform)!.contentSize, content = node.getComponent(UITransform)!.contentSize, scale = fitWithin(content.width, content.height, size.width, size.height); node.setScale(scale, scale, 1); }
    private track(node: Node, layout: () => void): void { this.layouts.set(node, layout); node.once(Node.EventType.NODE_DESTROYED, () => this.layouts.delete(node)); layout(); }
    beforePage?: (id:string)=>Promise<void>;
    private factories = new Map<string, () => PageView | Promise<PageView>>();
    private router: AsyncRouter<PageView>;
    private toast: Node | null = null;
    private closed = false;
    private removePressFeedback:()=>void;
    constructor(root: Node, width: number, height: number) { this.safe = uiNode(root, 'SafeArea', 0, 0, width, height); stretch(this.safe); this.removePressFeedback=installButtonPressFeedback(this.safe); this.safe.addComponent(SafeArea); this.pages = uiNode(this.safe, 'Pages', 0, 0, width, height); stretch(this.pages); this.overlays = uiNode(this.safe, 'Overlays', 0, 0, width, height); stretch(this.overlays); this.router = new AsyncRouter(async (id) => { const make = this.factories.get(id); if (!make)
        throw Error('页面未注册：' + id); if(this.beforePage)await this.beforePage(id); return make(); }, view => { if(view.activate?.()===false)throw navigationDeclined; this.pages.addChild(view.node); this.fitPage(view.node); }, view => { view.dispose?.(); if (isValid(view.node))
        view.node.destroy(); }); this.safe.on(Node.EventType.SIZE_CHANGED, this.resize, this); }
    register(id: string, make: () => PageView | Promise<PageView>): void { if (this.factories.has(id))
        throw Error('页面重复注册：' + id); this.factories.set(id, make); }
    go(id: string): Promise<boolean> { return this.router.go(id).then(changed=>{if(changed&&!this.closed)pageFeedback?.(id);return changed;},error=>{if(error===navigationDeclined)return false;throw error;}); }
    notify(message:string,chestnutChange?:string):void {
        if(this.closed)return;
        if(this.toast&&isValid(this.toast,true))this.toast.destroy();
        const size=this.safe.getComponent(UITransform)!.contentSize;
        const scale=Math.min(size.width/720,size.height/1280);
        const wide=message.length>16,h=62;
        const w=Math.min(size.width/scale-28,Math.max(270,chestnutChange?410:message.length*31+106));
        const toast=uiNode(this.overlays,'FeedbackNotice',0,0,w,h);
        this.toast=toast;
        const image=(node:Node,key:string,width:number,height?:number)=>{
            const sprite=node.getComponent(Sprite)||node.addComponent(Sprite);
            const path='art/latest/'+(['nut','reward-icon'].includes(key)?'ui/shared/':'round-hud/')+key+'/spriteFrame';
            const apply=(frame:SpriteFrame)=>{
                if(!isValid(node,true))return;
                const size=frame.originalSize,factor=Math.min(width/size.width,height===undefined?Infinity:height/size.height);
                sprite.type=Sprite.Type.SIMPLE;sprite.spriteFrame=frame;sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
                node.getComponent(UITransform)!.setContentSize(size.width*factor,size.height*factor);
            };
            const frame=resources.get(path,SpriteFrame);
            if(frame)apply(frame);
            else resources.load(path,SpriteFrame,(error,loaded)=>{if(!error)apply(loaded);});
        };
        image(uiNode(toast,'NoticeWash',0,0,w,h),'notice',w);
        const caption=(value:string,x:number,width:number)=>{
            const lbl=text(toast,value,x,0,width,h-4,29);
            lbl.overflow=Label.Overflow.RESIZE_HEIGHT;lbl.enableWrapText=true;lbl.isBold=true;lbl.color=new Color(83,48,24);
            lbl.updateRenderData(true);
            const height=Math.max(h,lbl.node.getComponent(UITransform)!.height+16);
            toast.getComponent(UITransform)!.setContentSize(w,height);
        };
        if(chestnutChange){
            caption(message,-46,167);image(uiNode(toast,'Chestnut',37,0,42,42),'nut',42,42);caption(chestnutChange,83,64);
        }else caption(message,0,w-75);
        toast.setScale(scale,scale,1);toast.setPosition(0,145*scale);
        const opacity=toast.addComponent(UIOpacity);opacity.opacity=0;
        const hold=wide?1.6:.65;
        tween(opacity).to(.15,{opacity:255}).delay(hold).to(.48,{opacity:0}).start();
        tween(toast).delay(hold-.1).by(.75,{position:new Vec3(0,52*scale,0)}).call(()=>{
            if(this.toast===toast)this.toast=null;toast.destroy();
        }).start();
    }
    popup(title: string, message: string): void { if (this.closed)
        return; const size = this.safe.getComponent(UITransform)!.contentSize; const overlay = uiNode(this.overlays, 'Popup', 0, 0, size.width, size.height); stretch(overlay); if(!overlay.getComponent(BlockInputEvents))overlay.addComponent(BlockInputEvents); const card = uiNode(overlay, 'Dialog', 0, 0, 560, 720); box(card, '#FFF0D0');theme?.(card,'panel'); text(card, title, 0, 230, 450, 70, 32); text(card, message, 0, 10, 460, 300, 22); button(card, '关闭', 0, -190, 420, () => overlay.destroy(), e => this.notify(String(e))); this.track(overlay, () => { if (!isValid(card))
        return; const available = this.safe.getComponent(UITransform)!.contentSize, scale = fitWithin(560, 720, available.width, available.height, 24); card.setScale(scale, scale, 1); }); }
    dispose(): void { if (this.closed)
        return; this.closed = true; this.removePressFeedback(); this.safe.off(Node.EventType.SIZE_CHANGED, this.resize, this); this.layouts.clear(); this.router.dispose(); this.factories.clear(); if (isValid(this.safe))
        this.safe.destroy(); }
}
