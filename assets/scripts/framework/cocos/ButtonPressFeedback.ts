import {Button,Color,EventTouch,Game,game,Graphics,isValid,Label,Node,Sprite,UITransform} from 'cc';

/** Capture pointer feedback before a button callback can replace its page. */
export function installButtonPressFeedback(root:Node):()=>void {
    const held=new Map<number,{button:Button;restore:()=>void}>();
    function release(id:number){
        const press=held.get(id);
        if(!press)return;
        held.delete(id);press.restore();
    }
    function clear(){for(const id of Array.from(held.keys()))release(id);}
    function start(event:EventTouch){
        const id=event.getID()??0;
        release(id);
        let node=event.target as Node|null;
        while(node&&node!==root&&!node.getComponent(Button))node=node.parent;
        const button=node?.getComponent(Button);
        if(!node||!button?.enabledInHierarchy||!button.interactable)return;
        if(Array.from(held.values()).some(press=>press.button===button))return;
        const sprites=node.getComponentsInChildren(Sprite).filter(s=>s.enabledInHierarchy&&s.spriteFrame&&!s.grayscale);
        for(const sprite of sprites)sprite.grayscale=true;
        const captions=node.getComponentsInChildren(Label).filter(l=>l.enabledInHierarchy);
        const colors=captions.map(l=>l.color.clone());
        for(const caption of captions){
            const c=caption.color,v=Math.round(.3*c.r+.59*c.g+.11*c.b);
            caption.color=new Color(v,v,v,c.a);
        }
        // Transparent hit areas (including close icons printed on a panel) need their own tint.
        let shade:Node|undefined;
        if(!node.getComponentsInChildren(Sprite).some(s=>s.enabledInHierarchy&&s.spriteFrame)){
            const t=node.getComponent(UITransform)!;
            shade=new Node('PressedTint');shade.layer=node.layer;node.addChild(shade);
            shade.addComponent(UITransform).setContentSize(t.width,t.height);
            const g=shade.addComponent(Graphics);g.fillColor=new Color(84,85,92,145);
            g.roundRect(-t.anchorX*t.width,-t.anchorY*t.height,t.width,t.height,Math.min(14,t.height/3));g.fill();
        }
        const restore=()=>{
            for(const sprite of sprites)if(isValid(sprite,true)&&button.interactable)sprite.grayscale=false;
            captions.forEach((l,i)=>{if(isValid(l,true))l.color=colors[i];});
            if(shade&&isValid(shade,true))shade.destroy();
            node.off(Node.EventType.NODE_DESTROYED,onDestroy);
        };
        const onDestroy=()=>release(id);
        node.once(Node.EventType.NODE_DESTROYED,onDestroy);
        held.set(id,{button,restore});
    }
    function move(event:EventTouch){
        const id=event.getID()??0,press=held.get(id);
        if(press&&!press.button.node.getComponent(UITransform)!.hitTest(event.getLocation()))release(id);
    }
    const end=(event:EventTouch)=>release(event.getID()??0);
    const bindings=[
        [Node.EventType.TOUCH_START,start],[Node.EventType.TOUCH_MOVE,move],
        [Node.EventType.TOUCH_END,end],[Node.EventType.TOUCH_CANCEL,end]
    ] as const;
    for(const [type,handler] of bindings)root.on(type,handler,undefined,true);
    game.on(Game.EVENT_HIDE,clear);
    return ()=>{
        for(const [type,handler] of bindings)root.off(type,handler,undefined,true);
        game.off(Game.EVENT_HIDE,clear);clear();
    };
}
