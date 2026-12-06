import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='docs/verification/first-week';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try {
 const p=await browser.newPage({viewport:{width:760,height:1330}});
 p.on('pageerror',e=>console.error(e.message));
 await p.addInitScript(()=>{const clock=Date.now.bind(Date);window.offset=0;Date.now=()=>clock()+window.offset;});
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
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 const shot=async(name)=>{const [x,y]=await find('HamsterHome'),[bx]=await find('Furniture-bed'),k=(x-bx)/172;
 await p.screenshot({path:out+'/'+name+'.png',clip:{x:x-360*k,y:y-640*k,width:k*720,height:1280*k}});};
 async function chapterChoice(d){
  await find('HomeModal-Story');
  for(let line=0;line<2;line++){
   await p.waitForTimeout(1900);await click('StoryNext');
  }
  await find('StoryChoice'+(d%2));
  if(d===1)await shot('opening-choice');
  await click('StoryChoice'+(d%2));await click('SkipDialogue');await find('ReceiptDone');
  if(d===1)await shot('received-key');
  await click('ReceiptDone');
  assert.equal((await state()).week.choices.length,d);
 }
 await chapterChoice(1);
 await click('HomeStart');await click('DiscoveryBook');await click('Entry-bread1');await click('Entry-berry1');
 assert.equal((await state()).peanuts,2);await click('Close');await click('MergeBack');
 await shot('home');await click('WeekBag');await find('HomeModal-Bag');await click('SocialClose');
 for(let d=1;d<=7;d++){
  if(d===2){
   // Isolated test funds simulate additional kitchen earnings for the six-day route.
   await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('minicooking.merge.v1'));s.peanuts+=50;localStorage.setItem('minicooking.merge.v1',JSON.stringify(s));});
  }
  if(d>1){await p.evaluate(()=>window.offset+=720000);}
  await click('HamsterNeed');await click('MakeMeal');await click('ReceiptDone');await click('MakeMeal');if(d===1){await find('HomeModal-MealAction');await shot('cooking');}await find('EatMeal');if(d===1)await shot('plated');await click('EatMeal');await find('HomeModal-Market');
  if(d===4)await click('BuyMedicine');
  if(d===6){await click('FundPantry');await click('ReceiptDone');}
  await click('SocialClose');
  if(d===6){await click('WeekPhone');await shot('phone');await click('Dial2');await click('SkipDialogue');await click('ReceiptDone');await click('SocialClose');}
  if(d===7){await click('HomeStart');
   for(const [a,b] of [[22,23],[30,36]]){
    await p.mouse.move(...await find('Cell-'+a));await p.mouse.down();await p.mouse.move(...await find('Cell-'+b),{steps:7});await p.mouse.up();
    await click('Cell-'+b);await click('OpenDetail');await click('PackSupper');await click('ReceiptDone');
   }
   await click('MergeBack');await click('OpenAlbum');await click('TownArchive');await click('Donate0');await click('ReceiptDone');await click('SocialClose');}
  if(d>1)await chapterChoice(d);
 }
 console.log('七日剧情、花生、用药、试灯电话、征集、开业及料理图鉴通过');
}finally{await browser.close();}
