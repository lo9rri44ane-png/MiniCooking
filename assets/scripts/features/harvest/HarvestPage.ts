import {registerCollectionRound,settleCollectionRound} from '../kitchen/SharedEnergy';
import {levelSelection} from '../kitchen/LevelSelection';
import {KitchenSound} from '../kitchen/KitchenSound';
import {pixelField,Transport} from './HarvestTransport';
import {makeRack,mouthX,rackY,stencil} from './HarvestJars';
import {Pattern,prepareField} from './HarvestCampaign';
import {Color, LabelOutline, Button, Rect, Size, Mask, EventTouch, JsonAsset, Node, resources, Sprite, SpriteFrame, tween, Tween, UITransform, Vec3} from 'cc';
import {UIService, uiNode} from '../../framework/cocos/UIService';
import {action, choicePanel, label, root, rect, pageHeading, pageArt} from '../kitchen/KitchenUI';
import {animationPlayer, playKitchenClip} from '../kitchen/KitchenAnimationLibrary';
import {contactAt, CROPS, Harvest} from './Harvest';

const directory='art/latest/harvest/butterfly/';
const grains=Array.from(CROPS);
const pantry='art/latest/harvest/pantry/';
export function harvestKeys(belt:boolean,selected:number){
        const keys=['garden','soil-tile','cloth-pocket','cloth-front','open-glass','glass-wall','cork','neck-tag',...CROPS.slice(0,3).map(c=>'ripe-'+c),...grains,'paw','dust','soil','leaves','impact','glint'];
        const newArt=['scene','plaque','board-mask','tube-mask','tube-front','jar-back','jar-mask','jar-front','base-'+selected];
        newArt.push('whole-grains');
        if(belt)keys.push(...newArt);
    return {keys,newArt};
}
export function harvestPaths(count:number){
 const paths=new Set<string>();
 for(const belt of [true,false])for(let i=0;i<(belt?count:1);i++){
  const {keys,newArt}=harvestKeys(belt,i);
  for(const k of keys)paths.add((belt&&(newArt.includes(k)||grains.some(c=>c===k))?pantry:k==='garden'?'art/latest/harvest/':directory)+k);
 }
 return [...paths];
}
function loadFrame(key:string,pantryAsset=false):Promise<SpriteFrame>{
    return new Promise((resolve,reject)=>resources.load((pantryAsset?pantry:key==='garden'?'art/latest/harvest/':directory)+key+'/spriteFrame',SpriteFrame,(e,f)=>e?reject(e):resolve(f)));
}
function loadLevel(belt:boolean):Promise<JsonAsset>{
    return new Promise((resolve,reject)=>resources.load(directory+(belt?'pixel-fields':'campaign'),JsonAsset,(e,a)=>e?reject(e):resolve(a)));
}
function image(parent:Node,name:string,frame:SpriteFrame,x:number,y:number,w:number,h:number){
    const n=new Node(name);n.layer=parent.layer;parent.addChild(n);n.setPosition(x,y);n.addComponent(UITransform);
    const s=n.addComponent(Sprite);s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;s.spriteFrame=frame;
    const f=frame.originalSize,k=Math.min(w/f.width,h/f.height);
    n.getComponent(UITransform)!.setContentSize(f.width*k,f.height*k);
    return n;
}
export function registerHarvest(ui:UIService){
    let selected=0,belt=true;
    ui.register('harvest',async()=>{
        const patterns=(await loadLevel(belt)).json as Pattern[];
        return levelSelection('HarvestSelect','harvest',patterns.map((_,i)=>({number:i+1,current:i===selected,
         run:()=>{selected=i;void ui.go('harvest-play');}})),()=>void ui.go('demo-select'),{tab:{title:belt?'传送带':'布袋',run:()=>{belt=!belt;selected=0;void ui.go('harvest');}}});
    });
    registerCollectionRound(ui,'harvest-play','harvest',async()=>{
        const {keys,newArt}=harvestKeys(belt,selected);
        const [frames,data]=await Promise.all([Promise.all(keys.map(k=>loadFrame(k,belt&&(newArt.includes(k)||grains.some(c=>c===k))))),loadLevel(belt)]);
        const bagY=belt?-144:-278;
        const pattern=(data.json as Pattern[])[selected];
        const pixel=belt?pixelField(pattern):undefined;
        const level=pixel??prepareField(pattern);
        const art=new Map(keys.map((k,i)=>[k,frames[i]])),game=new Harvest(level);
        const transport=pixel?new Transport(game,pixel.capacity):undefined;
        const page=root('HarvestPage');
        const pic=(parent:Node,key:string,x:number,y:number,w:number,h:number,name=key)=>image(parent,name,art.get(key)!,x,y,w,h);
        pic(page,belt?'scene':'garden',0,0,720,1280);
        const cols=pixel?.cols??1,rows=pixel?.rows??1;
        const sx=belt?685/(cols*level.pitch):.94,sy=belt?514/(rows*level.pitch):.94;
        const yc=belt?220:32+90*sy,Y=(v:number)=>yc+(v-90)*sy;
        let board=page;
        if(belt){
            label(page,selected===4?'蝴蝶拼画':level.name,0,512,260,52,38,'#603823').isBold=true;
            const back=pic(page,'plaque',-267,586,156,46,'BackToMaps');back.addComponent(Button);
            label(back,'‹ 选关',0,0,114,38,23,'#683E2A');
            back.on(Button.EventType.CLICK,()=>void ui.go('harvest'));
            board=stencil(page,'PictureFrameMask',art.get('board-mask')!,0,yc,685,514);
            pic(board,'base-'+selected,0,0,685,514);
        }else{
            pageHeading(page,level.name,549);action(page,'选关',-281,548,134,60,()=>void ui.go('harvest'));
            rect(page,'FieldBorder',0,113,659,661,'#97724B',25);
            const soil=rect(page,'FieldMap',0,114,646,646,'#B58B62',20);
            const terrain=uiNode(soil,'TerrainTiles',0,0,640,640);terrain.addComponent(Mask);
            for(let r=0;r<8;r++)for(let c=0;c<9;c++)pic(terrain,'soil-tile',-320+c*143+71,-320+r*81+40,145,83);
        }
        const counter=label(page,'已收 0 / '+game.plants.length,belt?191:0,belt?586:475,320,39,24,'#603916');counter.isBold=true;
        const world=uiNode(board,'GardenBed',0,0,720,1280);
        const wy=belt?-90*sy:32;
        world.setScale(sx,sy,1);world.setPosition(0,wy);
        // A shared texture contains complete fruits. The map selects a fruit and
        // a material variation; no portion of the reference picture is rendered.
        const grainFrames:SpriteFrame[]=belt?Array.from({length:CROPS.length*3},(_,i)=>{
            const frame=new SpriteFrame(),tile=128;
            frame.reset({texture:art.get('whole-grains')!.texture,
                rect:new Rect(i%CROPS.length*tile,Math.floor(i/CROPS.length)*tile,tile,tile),originalSize:new Size(tile,tile)});
            return frame;
        }):[];
        const plants=game.plants.map((p,i)=>{
            if(belt){
                const row=Math.floor(i/cols),col=i%cols;
                const variant=Number(pattern.variantRows?.[row]?.[col]??0);
                const frame=grainFrames[variant*CROPS.length+p.color];
                const diameter=level.pitch*(1.36+.052*Math.sin(i*3.7));
                const n=image(world,'Grain-'+i,frame,p.x,p.y,diameter,diameter);
                n.setScale(1,sx/sy,1);
                const tilt=Math.sin(i*4.7)*23;
                n.angle=tilt;
                return {n,tilt};
            }
            const size=level.pitch*((belt?1.12:1.18)+.055*Math.sin(i*2.46));
            const n=pic(world,(belt?'':'ripe-')+CROPS[p.color],p.x+Math.sin(i*63)*size*.04,p.y+size*.065,size,size);
            n.angle=Math.sin(i*14)*(belt?17:5);
            return {n,tilt:n.angle};
        });
        let x=belt?200:-296,y=belt?8:-206,tx=x,ty=y;
        const actor=uiNode(belt?page:world,'Gatherer',belt?sx*x:x,belt?Y(y)+16:y+16,95,95),player=animationPlayer(actor,95,95);

        let clip='';function pose(key:string){if(key!==clip){clip=key;void playKitchenClip(player,'hamster/'+key,true);}}
        pose('idle_empty');
        const bag=Array.from({length:belt?0:8},(_,i)=>{
            const holder=uiNode(page,'Pocket-'+i,(i-3.5)*78,bagY,77,85);
            pic(holder,'cloth-pocket',0,0,73,86);
            const opening=uiNode(holder,'PocketOpening',0,38,63,48);
            opening.addComponent(Mask);
            const grain=pic(opening,'corn',0,-2,45,45);
            pic(holder,'cloth-front',0,0,73,86);
            return grain;
        });
        const beltNodes=new Map<number,Node>();
        let beltLabel:ReturnType<typeof label>|undefined,bin:Node|undefined;
        if(transport){
            // The same registered contour is shared by the interior and the painted front glass.
            const cavity=stencil(page,'TroughSilhouetteMask',art.get('tube-mask')!,-8,-131,686,129);
            bin=uiNode(cavity,'LooseIngredients',8,bagY+131,655,100);
            pic(page,'tube-front',-8,-131,686,129);
            beltLabel=label(page,'',0,-52,390,32,25,'#FFF6DB');beltLabel.isBold=true;
            const outline=beltLabel.node.getComponent(LabelOutline)??beltLabel.node.addComponent(LabelOutline);
            outline.width=3;outline.color=new Color(94,55,32);
        }
        function refresh(){
            counter.string='已收 '+game.collected+' / '+game.plants.length;
            if(transport){beltLabel!.string=(transport.speedMultiplier===2?'收尾 ×2  ':'输送量  ')+transport.pieces.length+' / '+transport.capacity;return;}
            const carried=game.bag.flatMap((n,c)=>Array<number>(n).fill(c));
            bag.forEach((n,i)=>{n.active=i<carried.length;if(n.active)n.getComponent(Sprite)!.spriteFrame=art.get(grains[carried[i]])!;});
        }
        refresh();
        const touch=uiNode(page,'FieldTouch',0,belt?yc:118,belt?685:675,belt?514:644);
        const effects=uiNode(page,'GrainEffects',0,0,720,1280);
        const pool:Node[]=[],active=new Set<Node>();
        function effect(key:string,px:number,py:number,size:number){
            const n=pool.pop()??pic(effects,key,0,0,size,size);
            n.getComponent(Sprite)!.spriteFrame=art.get(key)!;
            const f=art.get(key)!.originalSize,k=size/Math.max(f.width,f.height);
            n.getComponent(UITransform)!.setContentSize(f.width*k,f.height*k);
            n.setPosition(px,py);n.setScale(1,1,1);n.angle=0;n.active=true;active.add(n);return n;
        }
        function recycle(n:Node){active.delete(n);n.active=false;pool.push(n);}
        function puff(key:string,px:number,py:number,size:number,dx:number,dy:number){
            const n=effect(key,px,py,size);
            tween(n).by(.16,{position:new Vec3(dx,dy,0)},{easing:'quadOut'}).by(.23,{position:new Vec3(dx*.4,-dy*.85,0),scale:new Vec3(-.94,-.94,0)}).call(()=>recycle(n)).start();
        }
        function fly(color:number,ax:number,ay:number,bx:number,by:number,delay:number,land?:()=>void){
            const n=effect(grains[color],ax,ay,21);n.setScale(0,0,1);
            tween(n).delay(delay).call(()=>n.setScale(1,1,1)).to(.12,{position:new Vec3(ax+(bx-ax)*.22,ay+24,0)})
                .to(.19,{position:new Vec3(bx,by,0)},{easing:'quadIn'}).call(()=>{recycle(n);land?.();}).start();
        }
        const sound=new KitchenSound();
        let queuedPicks=0,nextPickSound=0;
        let time=0,lastPulse=-1,shake=0,finish=Infinity,shown=false;
        let finger:number|null=null,stride=0,foot=1;
        const rack=makeRack(page,pic,game,(x,y)=>puff('glint',x,y,58,0,16),belt?art.get('jar-mask'):undefined,()=>{sound.play('cook_done');shake=1.6;});
        let inFlight=0;const sealing=new Set<number>();
        function gather(i:number){
            const p=game.plants[i],item=transport?.collect(i),drops=transport?[]:game.pick(i);plants[i].n.active=false;
            if(!belt||i%6===0)puff(belt?grains[p.color]:'leaves',p.x*sx,Y(p.y)+11,23,-18,24);if(!belt||i%13===0)puff('dust',p.x*sx,Y(p.y),15,18,12);
            queuedPicks=Math.min(4,queuedPicks+1);
            if(time-lastPulse>.14){shake=1;lastPulse=time;}
            if(item){
                const n=pic(bin!,grains[p.color],item.x,item.y,item.size,item.size);n.active=false;beltNodes.set(i,n);
                const flying=effect(grains[p.color],sx*p.x,Y(p.y),level.pitch);
                const picked=plants[i].n;
                flying.getComponent(Sprite)!.spriteFrame=picked.getComponent(Sprite)!.spriteFrame;
                const extent=picked.getComponent(UITransform)!.width*sx;
                flying.getComponent(UITransform)!.setContentSize(extent,extent);flying.angle=picked.angle;
                tween(flying).by(.055,{position:new Vec3(8,14,0)}).to(item.entry-.055,{position:new Vec3(item.x,bagY+38,0)},{easing:'quadIn'}).call(()=>recycle(flying)).start();
            }else fly(p.color,sx*p.x,Y(p.y)+13,0,bagY,0);
            for(const d of drops){
                const next=game.preview(d.slot);inFlight++;
                fly(d.color,0,bagY,mouthX(d.slot),rackY+80,.31,()=>{
                    inFlight--;sound.play('harvest_drop');rack.arrive(d.slot,d,next);
                    if(!d.full)puff('impact',mouthX(d.slot)+33,rackY+40,19,5,8);
                });
            }
            refresh();if(game.status!=='playing'){finger=null;finish=time+1;pose(game.status==='won'?'win':'full');}
        }
        function follow(){
            const ax=x,ay=y,dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
            if(finger!==null&&d>.05){
                const step=d;x+=dx/d*step;y+=dy/d*step;stride+=step;
                pose('move_'+(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'up':'down')));
                actor.setPosition(belt?sx*x:x,(belt?Y(y):y)+16+2*Math.abs(Math.sin(stride*.1)));
                const ahead=belt?undefined:plants.find(v=>v.n.active&&v.n.position.y<y);
                if(!belt)actor.setSiblingIndex(ahead?ahead.n.getSiblingIndex():world.children.length-1);
                if(stride>=24){stride%=24;foot=-foot;puff('paw',sx*x+foot*6,Y(y)-7,15,0,0);puff('dust',sx*x,Y(y)-8,13,-6,6);}
                const contacts=game.plants.map((p,i)=>({i,t:p.picked?Infinity:contactAt(ax,ay,x,y,p.x,p.y,level.pickupRadius)})).filter(v=>Number.isFinite(v.t)).sort((a,b)=>a.t-b.t);
                for(const hit of contacts){if(game.status!=='playing')break;gather(hit.i);}
            }else if(game.status==='playing')pose(!belt&&game.load>=4?'idle_full':'idle_empty');
        }
        function aim(e:EventTouch){
            const p=e.getUILocation(),v=page.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x,p.y));
            tx=Math.max(-308,Math.min(308,v.x/sx));ty=Math.max(-218,Math.min(398,90+(v.y-yc)/sy));follow();
        }
        touch.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{if(finger===null&&game.status==='playing'){finger=e.getID()??0;aim(e);}});
        touch.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>{if(finger===(e.getID()??0))aim(e);});
        const release=(e:EventTouch)=>{if(finger===(e.getID()??0)){if(game.status==='playing')aim(e);finger=null;tx=x;ty=y;if(game.status==='playing')pose('idle_empty');}};
        touch.on(Node.EventType.TOUCH_END,release);touch.on(Node.EventType.TOUCH_CANCEL,release);
        function tick(elapsed:number){
            const dt=Math.min(.04,elapsed);time+=dt;
            if(queuedPicks>0&&time>=nextPickSound){sound.pickup();queuedPicks--;nextPickSound=time+.055;}
            if(transport){
                transport.step(dt,(p,slot,d)=>{
                    beltNodes.get(p.id)?.destroy();beltNodes.delete(p.id);inFlight++;if(d.full)sealing.add(slot);
                    const next=game.preview(slot);
                    fly(p.color,mouthX(slot),bagY+p.y,[-230,-3,228][slot],-266,0,()=>{
                        inFlight--;sound.play('harvest_drop');rack.arrive(slot,d,next);if(d.full)sealing.delete(slot);
                    });
                },slot=>!sealing.has(slot)&&rack.ready(slot));
                for(const p of transport.pieces){
                    const n=beltNodes.get(p.id)!;if(p.age<p.entry)continue;n.active=true;n.setPosition(p.x,p.y);n.angle=p.angle;
                }
                refresh();
                if(game.status==='won'&&finish===Infinity){finger=null;finish=time+.8;pose('win');}
            }
            plants.forEach((v,i)=>{if(v.n.active){const p=game.plants[i],dist=Math.hypot(p.x-x,p.y-y);if(!belt||dist<75||v.n.angle!==v.tilt)v.n.angle=v.tilt+(belt?0:Math.sin(time*2+i*.2)*2)+Math.max(0,58-dist)*(p.x>x?-.28:.28);}});
            shake=Math.max(0,shake-dt*9);board.setPosition(shake*2.8*Math.sin(time*105), (belt?yc:0)+shake*1.8*Math.cos(time*87));
            if(!shown&&time>finish&&!inFlight&&!rack.busy){shown=true;settleCollectionRound(page,game.status==='won');sound.play(game.status==='won'?'win':'lose');choicePanel(page,game.status==='won'?'粮仓装满啦！':(belt?'输送槽满啦':'粮袋装满啦'),game.status==='won'?level.name+'已收完。':'先收当前粮罐需要的颜色。',[
                {title:'再玩本关',run:()=>void ui.go('harvest-play')},{title:'选择粮田',run:()=>void ui.go('harvest')}],false);}
        }
        player.schedule(tick,0);
        return {node:page,dispose:()=>{sound.dispose();rack.dispose();player.unschedule(tick);player.stop();page.once(Node.EventType.NODE_DESTROYED,()=>grainFrames.forEach(f=>f.destroy()));for(const n of active)Tween.stopAllByTarget(n);}};
    });
}
