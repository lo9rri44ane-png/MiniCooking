import {finishOpening} from './verify-opening.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='docs/verification/home-social';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try {
 const p=await browser.newPage({viewport:{width:760,height:1330}});
 p.on('pageerror',e=>console.error(e.message));
 await p.addInitScript(()=>{
  const clock=Date.now.bind(Date);window.clockOffset=0;Date.now=()=>clock()+window.clockOffset;
  // This legacy household owned both formerly free furniture sets before the shop was introduced.
  if(!localStorage.getItem('minicooking.merge.v1')&&!localStorage.getItem('minicooking-home-decor-v1'))localStorage.setItem('minicooking-home-decor-v1',JSON.stringify(Array(8).fill(0)));
 });
 await p.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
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
 await find('HomeModal-Story');await p.evaluate(async()=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(720,1280);});await p.waitForTimeout(180);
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
 await click('NeighborRequest');assert.equal((await merge()).peanuts,13);assert.equal((await merge()).done.length,0);
 await click('MergeBack');await find('RoomMailbox');
 const wallet=await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).find(l=>l.node.parent.name==='Wallet').string;});
 assert.equal(wallet,'13');
 await click('OpenDecor');
 const slots=['room','bed','table','shelf','sofa','rug','picture','plant'];
 for(let i=0;i<slots.length;i++){
  if(i===5){
   const [x,y]=await find('DecorCategories'),[bx]=await find('Furniture-bed'),[hx]=await find('HamsterHome'),ratio=(hx-bx)/172;
   await p.mouse.move(x+270*ratio,y);await p.mouse.down();await p.mouse.move(x-265*ratio,y,{steps:15});await p.mouse.up();await p.waitForTimeout(320);
  }
  await click('Category-'+slots[i]);await click('DecorItem-1');
 }
 await click('DecorClose');await p.waitForTimeout(1100);await shot('home-sea');
 const decor=await p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')).homeStyle.decor);assert.deepEqual(decor,Array(8).fill(1));
 await click('OpenWardrobe');await click('Tab-held');await click('Item-held-0');await click('WardrobeClose');
 await click('ChestnutEnergy');await find('EnergyDialog');await click('EnergyClose');
 await click('OpenSettings');await click('SoundToggle');await click('SoundToggle');await click('SettingsClose');
 await click('WeekBag');await click('旧钥匙');await find('HomeModal-BagItem');await click('BagBack');await click('SocialClose');
 const layouts=[];
 for(const [name,device,width,height] of [['tall','Apple iPhone 14 Pro',393,852],['tablet','Apple iPad 10.2',810,1080]]){
  await p.setViewportSize({width:Math.max(width+40,760),height:Math.max(height+75,982)});
  // Apply the device's frame only to this browser. Creator's toolbar device
  // selection is shared by other previews of the project.
  await p.evaluate(async([w,h])=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(w,h);},[width,height]);
  await p.waitForTimeout(650);
  const layout=await p.evaluate(async()=>{
   const c=await System.import('cc'),scene=c.director.getScene(),canvas=scene.getComponentInChildren(c.Canvas).cameraComponent;
   const node=name=>scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
   const cv=document.querySelector('#GameCanvas'),area=cv.getBoundingClientRect();
   const extent=name=>{const t=node(name),points=[[-.5,-.5],[.5,.5]].map(([x,y])=>canvas.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3(x*t.width,y*t.height))));
    return {left:points[0].x,bottom:points[0].y,right:points[1].x,top:points[1].y};};
   return {pixels:[cv.width,cv.height],room:extent('HomeRoom'),margin:extent('RoomBleed'),
    controls:Object.fromEntries(['HomeClock','HomeStart','HomeOuting','WeekPhone','OpenWardrobe'].map(id=>[id,extent(id)])),
    anchors:['bed','table','shelf','sofa','rug','picture','plant'].map(key=>{const p=node('Furniture-'+key).node.position;return [key,p.x,p.y];}),
    clip:{x:Math.max(0,area.x),y:Math.max(0,area.y),width:Math.min(innerWidth,area.right)-Math.max(0,area.x),height:Math.min(innerHeight,area.bottom)-Math.max(0,area.y)}};
  });
  const {left,right,top,bottom}=layout.margin;assert.ok(left<=1&&bottom<=1&&right>=layout.pixels[0]-1&&top>=layout.pixels[1]-1,'室内画幅铺到可见边缘');
  assert.deepEqual(layout.pixels,[width,height],'设备使用指定画幅');
  for(const [id,b] of Object.entries(layout.controls)){
   assert.ok(b.left>=-1&&b.bottom>=-1&&b.right<=width+1&&b.top<=height+1,name+'／'+id+' 超出可见区 '+JSON.stringify(b));
  }
  await p.screenshot({path:out+'/room-'+name+'.png',clip:layout.clip});layouts.push({name,device,...layout});
 }
 assert.deepEqual(layouts[0].anchors,layouts[1].anchors);await writeFile(out+'/room-layout.json',JSON.stringify(layouts,null,2)+'\n');
 console.log('家园日历、信箱、敲门、超时委托、八个装修槽位、长屏与平板裁切通过');
}finally{await browser.close();}
