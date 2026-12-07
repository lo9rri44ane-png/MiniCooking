import {LabelOutline, Color, Mask, Node, Sprite, Tween, tween, UIOpacity, UITransform, Vec3} from 'cc';
import {uiNode} from '../../framework/cocos/UIService';
import {label} from '../kitchen/KitchenUI';
import {CROPS,Harvest} from './Harvest';

type Drop=ReturnType<Harvest['pick']>[number];
export type Picture=(p:Node,key:string,x:number,y:number,w:number,h:number,name?:string)=>Node;
const positions=[-209,0,209];
export const rackY=-447;
export const mouthX=(slot:number)=>positions[slot];

export function stencil(parent:Node,name:string,frame:import('cc').SpriteFrame,x:number,y:number,w:number,h:number){
    const size=frame.originalSize,fit=Math.min(w/size.width,h/size.height);
    const n=uiNode(parent,name,x,y,size.width*fit,size.height*fit),mask=n.addComponent(Mask);mask.type=Mask.Type.SPRITE_STENCIL;
    const sprite=n.getComponent(Sprite)!;sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;sprite.spriteFrame=frame;
    n.getComponent(UITransform)!.setContentSize(size.width*fit,size.height*fit);
    mask.alphaThreshold=.45;return n;
}

/** Glass and stencil share a full source canvas. The belt's travel range is -304…304 in the tray's local space. */
export function makeTrough(parent:Node,pic:Picture,frame:import('cc').SpriteFrame,y:number){
    const width=696,height=width*frame.originalSize.height/frame.originalSize.width;
    const cavity=stencil(parent,'TroughSilhouetteMask',frame,0,y,width,height);
    const bin=uiNode(cavity,'LooseIngredients',0,0,width,height);
    pic(parent,'tube-front',0,y,width,height);
    return bin;
}
export function makeRack(page:Node,pic:Picture,game:Harvest,flash:(x:number,y:number)=>void,jarMask?:import('cc').SpriteFrame,onSeal?:()=>void,layout?:{centerY:number;waitingY:number;scale:number}){
    const modern=!!jarMask, xs=modern?[-230,-3,228]:positions, centerY=layout?.centerY??(modern?-372:rackY);
    const waitingY=layout?.waitingY??-652,scale=layout?.scale??1;
    const waitingLayer=modern?uiNode(page,'WaitingJarWindow',0,0,720,1280):page;
    if(modern)waitingLayer.addComponent(Mask);
    const slots=xs.map((x,i)=>{
        const n=uiNode(page,'Jar-'+i,x,centerY,217,250);n.setScale(scale,scale,1);
        pic(n,modern?'jar-back':'open-glass',0,0,modern?217:170,modern?250:200);
        const cavity=jarMask?stencil(n,'JarSilhouetteMask',jarMask,0,0,217,250):n;
        const inside=uiNode(cavity,'InsideGlass',0,modern?-30:-20,132,115);
        if(modern)inside.setScale(1.36,1.36,1);else inside.addComponent(Mask);
        const settled:{x:number;y:number;r:number}[]=[];
        const pile=Array.from({length:45},(_,k)=>{
            const seed=(v:number)=>{const n=Math.sin(v*18.43+i*7.1)*43758.5453;return n-Math.floor(n);};
            const r=7+seed(k+41)*2.8;
            let best={x:0,y:Infinity};
            for(let t=0;t<6;t++){
                const x=(seed(k*19+t+3)-.5)*(121-2*r);
                let y=-55+r;
                for(const q of settled){
                    const span=(r+q.r)*.91,dx=x-q.x;
                    if(Math.abs(dx)<span)y=Math.max(y,q.y+Math.sqrt(span*span-dx*dx));
                }
                if(y<best.y)best={x,y};
            }
            settled.push({...best,r});
            const piece=pic(inside,'corn',best.x,best.y,2.2*r,2.2*r);
            piece.angle=seed(k+11)*174-87;piece.active=false;return piece;
        });
        pic(n,modern?'jar-front':'glass-wall',0,0,modern?217:170,modern?250:200);
        if(!modern)pic(n,'neck-tag',0,53,84,53);
        const badge=pic(n,'corn',modern?41:-5,modern?32:51,modern?36:30,modern?36:30);
        const cork=pic(n,'cork',0,85,modern?154:88,modern?60:34);
        const count=label(n,'',0,modern?-44:-12,154,84,modern?63:48,'#FFF7DD');count.isBold=true;
        const stroke=count.node.getComponent(LabelOutline)||count.node.addComponent(LabelOutline);
        stroke.width=3;stroke.color=new Color(97,65,39);
        const preview=uiNode(waitingLayer,'WaitingJar-'+i,x,modern?waitingY:-583,217,250);
        if(modern){
            pic(preview,'jar-back',0,0,217,250);
            pic(preview,'jar-front',0,0,217,250);
        }
        preview.setScale(scale,scale,1);
        const previewIcon=pic(preview,'corn',modern?41:0,modern?32:0,modern?36:42,modern?36:42,'NextCrop-'+i);
        const alpha=n.addComponent(UIOpacity);
        return {n,pile,settled,badge,count,cork,preview,previewIcon,alpha,queue:[] as {drop:Drop;next?:number}[],busy:false};
    });
    const frames=CROPS.map((_,i)=>{
        const icon=pic(page,CROPS[i],0,0,1,1);const f=icon.getComponent(Sprite)!.spriteFrame!;icon.destroy();return f;
    });
    function paint(i:number,j:{color:number;size:number;fill:number},next?:number){
        const v=slots[i];v.n.active=j.color>=0;v.preview.active=next!==undefined;
        if(next!==undefined)v.previewIcon.getComponent(Sprite)!.spriteFrame=frames[next];
        if(j.color<0)return;
        v.badge.getComponent(Sprite)!.spriteFrame=frames[j.color];
        const occupied=Math.ceil(v.pile.length*j.fill/j.size);
        v.pile.forEach((n,k)=>{const show=k<occupied;
            if(show&&!n.active){const q=v.settled[k];Tween.stopAllByTarget(n);n.setPosition(q.x+3,q.y+29);
                tween(n).to(.12,{position:new Vec3(q.x,q.y,0)},{easing:'quadIn'}).by(.055,{position:new Vec3(-1,3,0)}).to(.07,{position:new Vec3(q.x,q.y,0)}).start();}
            n.active=show;if(show)n.getComponent(Sprite)!.spriteFrame=frames[j.color];});
        v.count.string=String(j.size-j.fill);
    }
    slots.forEach((v,i)=>{v.cork.active=false;paint(i,game.jars[i],game.preview(i));});
    function drain(i:number){
        const v=slots[i];if(v.busy)return;
        while(v.queue.length){
            const {drop:d,next}=v.queue.shift()!;
            if(!d.full){paint(i,d.after,next);continue;}
            v.busy=true;
            paint(i,{color:d.color,size:d.capacity,fill:d.capacity},d.after.color<0?undefined:d.after.color);
            const number=v.count.node;
            tween(number).by(.055,{position:new Vec3(-5,0,0)}).by(.08,{position:new Vec3(10,0,0)}).by(.055,{position:new Vec3(-5,0,0)})
                .call(()=>{number.active=false;flash(xs[i],centerY-32*scale);}).start();
            const swap=()=>{
                v.cork.active=false;number.active=true;v.alpha.opacity=255;
                v.preview.setPosition(xs[i],modern?waitingY:-583);
                paint(i,layout?game.jars[i]:d.after,layout?game.preview(i):next);v.busy=false;drain(i);
            };
            tween(v.n).delay(.33).call(()=>{
                v.cork.active=true;v.cork.setPosition(0,modern?156:128);
                tween(v.cork).to(.18,{position:new Vec3(0,modern?102:82,0)},{easing:'quadIn'}).to(.08,{position:new Vec3(0,modern?106:85,0)}).start();
            }).delay(.24).call(()=>onSeal?.()).to(.055,{angle:-5}).to(.08,{angle:4}).to(.07,{angle:0})
            .call(()=>{
                flash(xs[i],centerY+54*scale);
                const promote=modern&&d.after.color>=0;
                tween(v.alpha).to(.16,{opacity:0}).call(()=>{if(!promote)swap();}).start();
                if(promote)tween(v.preview).to(.29,{position:new Vec3(xs[i],centerY,0)},{easing:'sineInOut'}).call(swap).start();
            }).start();
            return;
        }
    }
    return {refresh(){slots.forEach((v,i)=>{if(!v.busy&&!v.queue.length)paint(i,game.jars[i],game.preview(i));});},ready:(i:number)=>!slots[i].busy,arrive(slot:number,drop:Drop,next?:number){slots[slot].queue.push({drop,next});drain(slot);},
        get busy(){return slots.some(v=>v.busy||v.queue.length>0);},
        dispose(){for(const v of slots){v.queue.length=0;for(const t of [v.n,v.count.node,v.cork,v.alpha,v.preview])Tween.stopAllByTarget(t);}}};
}
