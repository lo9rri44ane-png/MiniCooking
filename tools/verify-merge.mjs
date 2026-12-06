import {finishOpening} from './verify-opening.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='docs/verification/merge';await mkdir(out,{recursive:true});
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
 const drag=async (a,b)=>{await p.mouse.move(...await find('Cell-'+a));await p.mouse.down();await p.mouse.move(...await find('Cell-'+b),{steps:8});await p.mouse.up();};
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 const snap=async name=>{
  const center=await find('MergePage'),a=await find('Cell-0'),b=await find('Cell-6');
  const scale=(b[0]-a[0])/(6*91);
  await p.screenshot({path:out+'/'+name+'.png',clip:{x:center[0]-360*scale,y:center[1]-640*scale,width:720*scale,height:1280*scale}});
 };
 await finishOpening(p,find);
 await click('HomeStart');await find('Cell-55');await snap('board');
 await drag(22,23);assert.equal((await state()).cells[23].ice,false);
 await p.mouse.dblclick(...await find('Cell-24'),{delay:60});assert.equal((await state()).energy,99);
 await click('Order-0');await click('Order-1');await find('Popup-reward');await snap('reward');
 await p.reload({waitUntil:'domcontentloaded'});await click('HomeStart');await find('Popup-reward');
 await click('ModalContinue');await find('Popup-level');assert.equal((await state()).energy,109);
 await snap('level');await click('ModalContinue');assert.equal((await state()).pending,null);
 await drag(24,25);await find('Popup-tool');await snap('tool');await click('ModalContinue');
 const dragLabels=()=>p.evaluate(async()=>{
  const c=await System.import('cc'),fx=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Effects'&&t.node.parent?.name==='MergePage').node;
  return fx.getComponentsInChildren(c.Label).filter(l=>l.string==='Ⅱ').map(l=>l.node.parent.name);
 });
 for(const [from,to] of [[25,24],[24,25],[25,24],[24,25]]){
  await p.mouse.move(...await find('Cell-'+from));await p.mouse.down();await p.mouse.move(...await find('Cell-'+to),{steps:8});
  assert.deepEqual(await dragLabels(),['HeldItem']);await p.mouse.up();await p.waitForTimeout(80);
  assert.deepEqual(await dragLabels(),[]);assert.equal((await state()).cells[to].item.tier,2);
 }
 await click('Cell-25');await click('OpenDetail');await find('Popup-detail');await snap('detail');
 await click('Close');
 for(let i=0;i<12;i++){await p.mouse.dblclick(...await find('Cell-25'),{delay:40});}
 assert.ok((await state()).cells[25].item.until>Date.now());
 await click('Refill');await click('Cancel');const initialMoney=(await state()).peanuts;
 await click('Refill');await find('Popup-refill');await p.waitForTimeout(150);await snap('refill');await click('ConfirmRefill');await p.waitForTimeout(220);assert.equal((await state()).peanuts,initialMoney-5);assert.equal((await state()).cells[25].item.until,undefined);
 await click('MergeBack');await click('HomeCollection');await find('BannerViewport');
 console.log('通过：解冻、生产、交单、重启领奖、升级、工具和图鉴、家园双入口');
} finally {await browser.close();}
