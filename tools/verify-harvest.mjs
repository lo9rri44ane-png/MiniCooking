import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='docs/verification/harvest/whole-food';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']});
try {
    const p=await browser.newPage({viewport:{width:500,height:880}});
    p.on('pageerror',e=>console.error(e.message));
    await p.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
    async function labels(){return p.evaluate(async()=>{if(!window.System)return [];const c=await System.import('cc');return c.director?.getScene()?.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)||[];});}
    async function until(label){for(let i=0;i<450;i++){if((await labels()).includes(label))return;await p.waitForTimeout(200);}throw Error('等待超时 '+JSON.stringify(await labels()));}
    await until('选择玩法');
    await p.evaluate(async()=>{const c=await System.import('cc');c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.getComponentInChildren(c.Label)?.string==='选择玩法').node.emit(c.Button.EventType.CLICK);});
    await until('仓鼠囤粮');
    await until('热玩');
    await p.evaluate(async()=>{
        const c=await System.import('cc'),play=c.AudioSource.prototype.play;
        window.harvestAudio=[];
        c.AudioSource.prototype.play=function(){window.harvestAudio.push({name:this.clip?.name,ms:performance.now()});return play.call(this);};
    });
    await p.evaluate(async()=>{const c=await System.import('cc'),b=c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.activeInHierarchy&&b.node.getComponentInChildren(c.Label)?.string==='仓鼠囤粮');b.node.emit(c.Button.EventType.CLICK);});
    await until('第5关 · 蝴蝶花田');
    await p.screenshot({path:out+'/select.png'});
    await p.evaluate(async()=>{const c=await System.import('cc'),b=c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.getComponentInChildren(c.Label)?.string==='第5关 · 蝴蝶花田');b.node.emit(c.Button.EventType.CLICK);});
    await until('已收 0 / 1530');
    await p.waitForTimeout(500);
    const canvas=p;
    await canvas.screenshot({path:out+'/field.png'});
    const point=async(x,y)=>p.evaluate(async({x,y})=>{
        const c=await System.import('cc'),s=c.director.getScene(),board=s.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HarvestPage');
        const camera=s.getComponentInChildren(c.Canvas).cameraComponent;
        const v=camera.worldToScreen(board.convertToWorldSpaceAR(new c.Vec3(x,y)));
        const cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();
        return {x:r.x+v.x*r.width/cv.width,y:r.y+(cv.height-v.y)*r.height/cv.height};
    },{x,y});
    const start=await point(244,142),end=await point(0,200);
    await p.mouse.move(start.x,start.y);await p.mouse.down();await p.mouse.move(end.x,end.y,{steps:5});
    for(let i=0;i<14;i++){if(i===5){const wing=await point(-135,70);await p.mouse.move(wing.x,wing.y,{steps:5});}if(i===9){const lower=await point(-175,-46);await p.mouse.move(lower.x,lower.y,{steps:5});}await p.screenshot({path:out+'/motion-'+String(i).padStart(2,'0')+'.png'});await p.waitForTimeout(25);}
    await canvas.screenshot({path:out+'/sweep.png'});await p.mouse.up();
    const progress=await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).map(l=>l.string).find(s=>s.startsWith('已收'));});
    const layerCheck=await p.evaluate(async()=>{
        const c=await System.import('cc'),scene=c.director.getScene();
        const find=n=>scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===n)?.node;
        const trough=find('TroughSilhouetteMask'),loose=find('LooseIngredients');
        const jars=[0,1,2].map(i=>find('Jar-'+i));
        return {tube:loose.parent===trough&&trough.getComponent(c.Mask).type===c.Mask.Type.SPRITE_STENCIL&&trough.getSiblingIndex()<find('tube-front').getSiblingIndex(),
            jars:jars.every(j=>{const m=j.getChildByName('JarSilhouetteMask');return m.getComponent(c.Mask).type===c.Mask.Type.SPRITE_STENCIL&&m.getChildByName('InsideGlass')&&j.getChildByName('jar-back').getSiblingIndex()<m.getSiblingIndex()&&m.getSiblingIndex()<j.getChildByName('jar-front').getSiblingIndex();}),
            grainCount:scene.getComponentsInChildren(c.UITransform).filter(t=>t.node.name.startsWith('Grain-')).length};
    });
    assert.ok(layerCheck.tube&&layerCheck.jars);assert.equal(layerCheck.grainCount,1530);
    assert.match(progress,/已收 [1-9]/);console.log(progress);
    const cues=await p.evaluate(()=>window.harvestAudio);
    const picks=cues.filter(c=>/^pickup[123]$/.test(c.name));
    assert.ok(picks.length>=3,'repeated pickup cues');assert.ok(cues.some(c=>c.name==='harvest_drop'),'soft jar landing');
    console.log('pickup cues:',picks.length,'jar landings:',cues.filter(c=>c.name==='harvest_drop').length);
    // Approach a remaining blueberry in tiny increments; compare consecutive real touch states.
    await p.evaluate(async()=>{const c=await System.import('cc');c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.name==='BackToMaps').node.emit(c.Button.EventType.CLICK);});
    await until('第5关 · 蝴蝶花田');
    await p.evaluate(async()=>{const c=await System.import('cc');c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.getComponentInChildren(c.Label)?.string==='第5关 · 蝴蝶花田').node.emit(c.Button.EventType.CLICK);});
    await until('已收 0 / 1530');
    const state=()=>p.evaluate(async()=>{
        const c=await System.import('cc'),s=c.director.getScene(),page=s.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HarvestPage');
        const mask=page.node.getChildByName('PictureFrameMask'),world=mask.getChildByName('GardenBed'),base=mask.getChildByName('base-4');
        return {base:base.active&&base.getSiblingIndex()<world.getSiblingIndex(),grains:world.children.map(n=>{
            const q=page.convertToNodeSpaceAR(n.worldPosition);
            return {id:n.name,on:n.active,blue:n.getComponent(c.Sprite).spriteFrame.rect.x===256,x:q.x,y:q.y};
        })};
    });
    let x=202,y=150,pos=await point(x,y);await p.mouse.move(pos.x,pos.y);await p.mouse.down();
    let single=false;
    for(let k=0;k<90&&!single;k++){
        const before=await state(),nearest=before.grains.filter(g=>g.blue&&g.on).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
        const dx=nearest.x-x,dy=nearest.y-y,dist=Math.hypot(dx,dy);
        const shot=await p.screenshot();x+=dx/dist*2;y+=dy/dist*2;pos=await point(x,y);await p.mouse.move(pos.x,pos.y);
        const after=await state(),diff=after.grains.filter((g,i)=>before.grains[i].on!==g.on);
        if(diff.length===1&&diff[0].blue&&!diff[0].on){
            assert.ok(before.base&&after.base);const {writeFile}=await import('node:fs/promises');
            await writeFile(out+'/one-blue-before.png',shot);await p.screenshot({path:out+'/one-blue-after.png'});
            console.log('single blueberry',diff[0].id,'removed, other 1529 unchanged');single=true;
        }
    }
    await p.mouse.up();assert.ok(single,'single blueberry removal');
}finally{await browser.close();}
