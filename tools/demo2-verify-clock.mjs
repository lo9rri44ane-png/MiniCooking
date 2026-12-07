import {chromium} from 'playwright';
import {phoneViewport} from './verify-workstation-device.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']});
const page=await browser.newPage({viewport:{width:900,height:1440},storageState:'docs/verification/first-week/career-save.json'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.clock.install();
async function view(){return page.evaluate(async()=>{if(!window.System)return{labels:[],nodes:[]};const c=await System.import('cc'),s=c.director.getScene();return{nodes:s?.getComponentsInChildren(c.UITransform).filter(t=>t.node.activeInHierarchy).map(t=>t.node.name)||[],labels:s?.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)||[],clock:s?.getComponentsInChildren(c.Label).find(l=>l.node.name==='Demo2TimeRemaining')?.string};});}
async function wait(fn){for(let i=0;i<600;i++){const s=await view();if(fn(s))return s;await page.waitForTimeout(100);}throw Error('timeout '+JSON.stringify(await view()));}
async function click(title,name){await page.evaluate(async({title,name})=>{const c=await System.import('cc'),b=c.director.getScene().getComponentsInChildren(c.Button).reverse().find(b=>b.node.activeInHierarchy&&(name?b.node.name===name:b.node.getComponentInChildren(c.Label)?.string===title));if(!b)throw Error('missing '+title+' '+name);b.node.emit(c.Button.EventType.CLICK);},{title,name});}
async function point(name){
 await wait(s=>s.nodes.includes(name));
 return page.evaluate(async name=>{
  const c=await System.import('cc'),s=c.director.getScene(),cam=s.getComponentInChildren(c.Canvas).cameraComponent;
  const tr=s.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
  const v=cam.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3())),cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();
  return [r.x+v.x*r.width/cv.width,r.y+(cv.height-v.y)*r.height/cv.height];
 },name);
}
try{
 await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 await point('HomeOuting');await phoneViewport(page);
 for(const name of ['HomeOuting','TownSign-market','Station-packing','Level-1'])await page.mouse.click(...await point(name));
 await wait(s=>s.clock?.startsWith('剩余 '));
 await click(null,'Demo2PauseButton');await wait(s=>s.nodes.includes('PackingPause'));const paused=(await view()).clock;
 await page.clock.fastForward(60000);assert.equal((await view()).clock,paused,'pause freezes sixty seconds');
 await click(null,'PackingResume');await page.clock.fastForward(2000);assert.notEqual((await view()).clock,paused,'resume consumes time');
 await page.evaluate(async()=>{const c=await System.import('cc');c.game.emit(c.Game.EVENT_HIDE);c.game.emit(c.Game.EVENT_SHOW);});
 await wait(s=>s.nodes.includes('PackingPause'));await click(null,'PackingResume');
 await page.clock.fastForward(301000);await wait(s=>s.nodes.includes('PackingTimeout'));await page.clock.fastForward(1000);
 assert.equal((await view()).nodes.filter(s=>s==='PackingTimeout').length,1);
 const out=process.env.DEMO2_VERIFY_OUT??'docs/verification/demo2/expansion';
 await mkdir(out,{recursive:true});await page.clock.resume();await page.locator('#GameCanvas').screenshot({path:out+'/time-expired.png'});
 await click(null,'PackingContinue');await wait(s=>s.clock?.startsWith('剩余 4:59')||s.clock==='剩余 5:00');
 assert.deepEqual(errors,[]);
 await writeFile(out+'/clock-report.json',JSON.stringify({pauseSixtySeconds:true,backgroundPause:true,resumeConsumesTime:true,expirySingleModal:true,retryResetsTime:true,isolatedBrowser:true,errors},null,2));console.log('通过手动暂停、后台暂停、超时只结算一次、重试恢复五分钟。');
}finally{await browser.close();}
