import {finishOpening} from './verify-opening.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='docs/verification/home-social';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try {
 const p=await browser.newPage({viewport:{width:760,height:1330}});

 p.on('pageerror',e=>console.error(e.message));
 await p.addInitScript(()=>{const clock=Date.now.bind(Date);window.clockOffset=0;Date.now=()=>clock()+window.clockOffset;});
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
  }console.log(await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)}));throw Error('Missing '+name);
 }
 const click=async n=>p.mouse.click(...await find(n));
 await finishOpening(p,find);
 await click('HomeOuting');await find('TownMap');
 const [x,y]=await find('TownMap'),[,by]=await find('OutingReturn'),k=(by-y)/555;
 const clip={x:x-360*k,y:y-640*k,width:720*k,height:1280*k};
 await p.screenshot({path:out+'/town-map.png',clip});
 await click('TownSign-fishing');await p.waitForTimeout(250);await p.screenshot({path:out+'/town-locked.png',clip});
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 await click('TownSign-garden');await find('Seed-0');await p.waitForTimeout(1800);await p.screenshot({path:out+'/garden.png',clip});
 await click('GardenAction');await click('GardenAction');assert.equal((await state()).week.plots[0].watered,1);
 await click('LeavePlace');await p.evaluate(()=>window.clockOffset+=4*720000);await p.waitForTimeout(1600);
 await click('TownSign-garden');await click('GardenAction');await click('ReceiptDone');
 const bag=(await state()).week.bag;assert.equal((bag['菜园青菜']||0)+(bag['★菜园青菜']||0),2);await click('LeavePlace');
 await p.evaluate(()=>{const key='minicooking.merge.v1',s=JSON.parse(localStorage.getItem(key));s.week.choices=[0,0,0,0];localStorage.setItem(key,JSON.stringify(s));});await p.waitForTimeout(1600);
 await click('TownSign-fishing');await click('FishingAction');await find('Bobber');
 const rod=await find('FishingAction');
 let biting=false;
 for(let i=0;i<75&&!biting;i++){
  biting=await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).some(l=>l.node.parent?.name==='FishingAction'&&l.node.activeInHierarchy&&l.string==='提竿');});
  if(!biting)await p.waitForTimeout(60);
 }
 assert.ok(biting);await p.mouse.click(...rod);await click('ReceiptDone');await p.screenshot({path:out+'/fishing.png',clip});assert.equal((await state()).week.fishCount,1);await click('LeavePlace');
 const before=(await state()).peanuts,item=Object.keys((await state()).week.bag).find(k=>k.includes('河鲜')||k.includes('锦鲤'));
 await click('TownSign-market');await find('MarketGrade');await p.screenshot({path:out+'/market.png',clip});
 if(item.startsWith('★'))await click('MarketGrade');
 await click(item.includes('河鲜')?'Sell-3':'Sell-4');await click('ReceiptDone');assert.equal((await state()).peanuts,before+(item.includes('河鲜')?4:16)*(item.startsWith('★')?5:1));await p.evaluate(()=>{const k='minicooking.merge.v1',s=JSON.parse(localStorage.getItem(k));s.week.bag['菜园青菜']=2;localStorage.setItem(k,JSON.stringify(s));});
 await click('LeavePlace');await click('TownSign-market');await click('StartStall');await click('Offer-菜园青菜');await click('Pack-菜园青菜');await click('Pack-菜园青菜');await click('ServeOrder');await click('ReceiptDone');
 assert.equal((await state()).week.stall.tip,2);
 await click('LeavePlace'); await click('OutingReturn');await find('HomeClock');
 console.log('外出地图及三处玩法验收通过');
}finally{await browser.close();}