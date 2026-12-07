import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {enterRepair,repairContext} from './verify-jigsaw-entry.mjs';
const out='docs/verification/jigsaw/opening';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const p=await browser.newPage(repairContext),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await enterRepair(p,7,async()=>{
  const heading=await p.evaluate(async()=>{const c=await System.import('cc'),node=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='SelectTitle'&&t.node.activeInHierarchy).node;return node.getComponentInChildren(c.Label).string;});
  assert.equal(heading,'旧物修补');
  await p.locator('#GameCanvas').screenshot({path:'docs/verification/jigsaw/illustrated/selection.png'});
  await p.evaluate(async()=>{
    const c=await System.import('cc');
     window.captures={};window.bannerAlpha=[];
     c.director.on(c.Director.EVENT_AFTER_DRAW,()=>{
      const page=c.director.getScene()?.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='JigsawPage')?.node;
      if(!page)return;
      const board=page.getChildByName('Board'),pieces=page.getChildByName('Pieces'),intro=page.getChildByName('JigsawOpening');
      if(!intro||!board.getComponent(c.Graphics).enabled||!board.getChildByName('Goal-0').activeInHierarchy)return;
      const tiles=board.children.filter(n=>n.name==='tile').map(n=>n.getComponent(c.UIOpacity).opacity);
      const alpha=pieces.children.map(n=>n.getComponent(c.UIOpacity)?.opacity??255);
      const banner=intro.getChildByName('RoundOpening'),ready=page.getChildByName('BoardInput');
      if(banner)window.bannerAlpha.push(banner.getComponent(c.UIOpacity)?.opacity??255);let phase;
      if(tiles.some(a=>a>50&&a<205)&&!banner&&alpha.every(a=>a===0))phase='1-tiles';
      if(tiles.every(a=>a===255)&&banner?.getComponent(c.UIOpacity)?.opacity>230&&alpha.every(a=>a===0))phase='2-banner';
      if(!banner&&alpha.some(a=>a===255)&&alpha.some(a=>a===0))phase='3-drop';
      if(ready&&alpha.every(a=>a===255))phase='4-ready';
      if(phase&&!window.captures[phase])window.captures[phase]=document.querySelector('#GameCanvas').toDataURL('image/png').split(',')[1];
     });
 });});
 await p.waitForFunction(()=>window.captures&&Object.keys(window.captures).length===4,null,{timeout:25000});
 const alpha=await p.evaluate(()=>window.bannerAlpha), peak=alpha.findIndex(a=>a>=250);
 assert.ok(peak>0 && alpha.slice(0,peak+1).every((a,i)=>!i||a>=alpha[i-1]),'banner fades in monotonically: '+alpha.join(','));
 console.log('Banner fade',alpha.slice(0,peak+1));
 const shots=await p.evaluate(()=>window.captures);
 for(const [phase,encoded] of Object.entries(shots))await writeFile(out+'/'+phase+'.png',Buffer.from(encoded,'base64'));
 assert.deepEqual(errors,[]);console.log(Object.keys(shots));
}finally{await browser.close();}
