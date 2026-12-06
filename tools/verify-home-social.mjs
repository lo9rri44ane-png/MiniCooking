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
  }throw Error('Missing '+name);
 }
 const click=async n=>p.mouse.click(...await find(n));
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.home-social.v1')));
 const shot=async name=>{const [x,y]=await find('HamsterHome'),[bx]=await find('Furniture-bed'),k=(x-bx)/172;
 await p.screenshot({path:out+'/'+name+'.png',clip:{x:x-360*k,y:y-640*k,width:k*720,height:k*1280}});};
 await finishOpening(p,find);
 await find('RoomMailbox');await shot('home');await click('WallCalendar');await click('Date-3');await shot('calendar');await click('NextMonth');await click('SocialClose');
 await click('RoomMailbox');await click('Letter-0');assert.equal((await save()).letters[0].read,true);await shot('letter');await click('SocialClose');
 await p.evaluate(()=>window.clockOffset+=61000);await click('DoorKnock');await find('Dialogue');await p.waitForTimeout(1900);await shot('talk');
 for(let i=0;i<8&&(await save()).visit;i++){await click('Dialogue');await p.waitForTimeout(90);}
 assert.equal((await save()).offerDay,1);assert.equal((await save()).visit,null);
 await p.evaluate(()=>window.clockOffset+=1440000);await find('DoorKnock');
 await p.evaluate(()=>window.clockOffset+=120000);await p.waitForTimeout(900);
 assert.equal((await save()).visit,null);assert.equal((await save()).letters[0].kind,'missed');
 await click('RoomMailbox');await click('Letter-0');await click('AcceptLetter');assert.equal((await save()).offerDay,3);
 await click('SocialClose');await click('HomeStart');await find('Cell-55');
 const merge=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 assert.equal((await merge()).task,undefined);
 const drag=async(a,b)=>{await p.mouse.move(...await find('Cell-'+a));await p.mouse.down();await p.mouse.move(...await find('Cell-'+b),{steps:7});await p.mouse.up();};
 await drag(22,23);await p.mouse.dblclick(...await find('Cell-24'),{delay:60});
 await click('Order-0');await click('Order-1');await find('Popup-reward');await click('ModalContinue');
 await find('Popup-level');await click('ModalContinue');await find('NeighborRequest');
 assert.equal((await merge()).task.day,1);
 const [cx,cy]=await find('MergePage'),left=await find('Cell-0'),right=await find('Cell-6'),scale=(right[0]-left[0])/546;
 await p.screenshot({path:out+'/commission.png',clip:{x:cx-360*scale,y:cy-640*scale,width:720*scale,height:1280*scale}});
 await click('NeighborRequest');assert.equal((await merge()).peanuts,11);assert.equal((await merge()).done.length,0);
 await click('MergeBack');await find('RoomMailbox');
 const wallet=await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).find(l=>l.node.parent.name==='Wallet').string;});
 assert.equal(wallet,'11');
 await click('OpenDecor');await click('Category-room');await click('DecorItem-1');await click('DecorClose');await shot('home-sea');
 await click('OpenWardrobe');await click('Tab-held');await click('Item-held-0');await click('WardrobeClose');
 await click('ChestnutEnergy');await find('EnergyDialog');await click('EnergyClose');
 await click('OpenSettings');await click('SoundToggle');await click('SoundToggle');await click('SettingsClose');
 await click('WeekBag');await click('旧钥匙');await find('HomeModal-BagItem');await click('BagBack');await click('SocialClose');
 console.log('家园日历、邮箱、敲门对话、超时信件及委托入口通过');
}finally{await browser.close();}
