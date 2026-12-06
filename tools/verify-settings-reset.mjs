import {finishOpening} from './verify-opening.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';


const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try {
 const p=await browser.newPage({viewport:{width:760,height:1330}});
 p.on('pageerror',e=>console.error(e.message));
 await p.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
 async function find(name){
  for(let i=0;i<350;i++){
   const point=await p.evaluate(async name=>{
    if(!window.System)return null;
    const c=await System.import('cc'),scene=c.director?.getScene(),tr=scene?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
    if(!tr)return null;
    const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect(),w=cam.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3()));
    return [r.x+w.x*r.width/cv.width,r.y+(cv.height-w.y)*r.height/cv.height];
   },name);
   if(point)return point;await p.waitForTimeout(120);
  }throw Error('Missing '+name);
 }
 const click=async n=>p.mouse.click(...await find(n));
 await finishOpening(p,find);
 const record=k=>p.evaluate(k=>localStorage.getItem(k),k);
 const key='minicooking.merge.v1',before=await record(key);
 await p.evaluate(()=>localStorage.setItem('verification.other','keep'));
 await click('OpenSettings');await click('MusicToggle');
 const enabled=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.endsWith('.settings')).map(k=>[k,localStorage.getItem(k)]));
 assert.ok(enabled.length);
 await click('GMToggle');await click('GMResetSave');await click('Action-关闭');
 assert.equal(await record(key),before);
 await click('GMResetSave');await click('Action-确认清档');await find('HomeModal-Story');
 assert.equal(await record(key),null);
 assert.equal(await record('verification.other'),'keep');
 for(const [k,v] of enabled)assert.equal(await record(k),v);
 console.log('取消保留原档，确认后回到首章，声音设置和无关数据保留');
}finally{await browser.close();}
