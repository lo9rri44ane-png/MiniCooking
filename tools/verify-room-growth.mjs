import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {finishOpening} from './verify-opening.mjs';

const out='docs/verification/first-week';
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
const errors=[];
async function visitHome(file){
 const context=await browser.newContext({viewport:{width:800,height:1410},...(file?{storageState:file}:{})});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 async function find(name){
  for(let i=0;i<230;i++){
   const p=await page.evaluate(async name=>{
    if(!window.System)return null;
    const c=await System.import('cc'),s=c.director?.getScene();
    const t=s?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
    if(!t)return null;
    const camera=s.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect(),q=camera.worldToScreen(t.node.worldPosition);
    return [r.left+q.x*r.width/cv.width,r.top+(cv.height-q.y)*r.height/cv.height];
   },name);
   if(p)return p;await page.waitForTimeout(125);
  }
  throw Error('未找到 '+name+' '+errors.join(' | '));
 }
 const click=async name=>page.mouse.click(...await find(name));
 const width=async()=>{await find('HamsterHome');await page.evaluate(async()=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(720,1280);});await page.waitForTimeout(300);};
 const shot=async name=>{await page.waitForTimeout(330);await page.locator('#GameCanvas').screenshot({path:out+'/'+name+'.png'});};
 const account=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 const labels=id=>page.evaluate(async id=>{const c=await System.import('cc'),t=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name===id&&t.node.activeInHierarchy);return t?.node.getComponentsInChildren(c.Label).map(l=>l.string).join(' ')??'';},id);
 await width();return {context,page,find,click,width,shot,account,labels};
}

try{
 const fresh=await visitHome();await finishOpening(fresh.page,fresh.find);await fresh.find('Memory-1-0');await fresh.shot('room-first-tally');
 assert.deepEqual((await fresh.account()).week.choices,[0]);await fresh.context.close();
 const old=await visitHome(out+'/legacy-week-v1.json'),{page,find,click,labels,account,shot}=old;
 const legacy=await account();assert.equal(legacy.week.home,undefined);assert.equal(legacy.week.choices.length,7);
 await find('Memory-7-1');await find('HomeBeacon');await find('HomeOpeningPlaque');await shot('room-legacy-open');
 await click('HomeOpeningPlaque');await find('HomeModal-OpeningMemory');await click('Dialogue');assert.match(await labels('StorySpeech'),/下一处渡口/);await click('SkipDialogue');
 await click('MemoryChest');await click('Date-2');await click('DisplayMemory');await click('SocialClose');await find('Memory-2-0');
 await page.reload({waitUntil:'domcontentloaded'});await old.width();await find('Memory-2-0');
 assert.equal((await account()).week.home.display,2);await shot('room-pinned');
 await click('MemoryChest');await click('DisplayMemory');await click('SocialClose');await find('Memory-7-1');
 await click('WeekPhone');await click('Dial2');await find('StoryChoice0');assert.match(await labels('StoryChoice0'),/来家里坐坐/);
 await click('StoryChoice0');await find('HomeModal-Invite');await click('SkipDialogue');await find('Guest-2');await shot('room-guest');
 const visit=(await account()).week.home.visit;assert.deepEqual(visit,{day:7,npc:2,shared:false});
 await page.reload({waitUntil:'domcontentloaded'});await old.width();await find('Guest-2');
 await click('HomeGuest');await find('StoryChoice0');assert.match(await labels('StoryChoice0'),/船结/);assert.match(await labels('StorySpeech'),/船灯/);await shot('room-friend-choice');
 await click('StoryChoice0');await find('SkipDialogue');await click('SkipDialogue');await find('ReceiptDone');assert.match(await labels('ReceivedItems'),/河鲜/);await shot('room-friend-gift');await click('ReceiptDone');
 const first=await account();assert.equal(first.week.home.visit.shared,true);assert.equal(first.week.bond[2],5);assert.equal(first.week.bag['河鲜'],(legacy.week.bag['河鲜']??0)+1);
 await click('HomeGuest');await click('SkipDialogue');assert.equal((await account()).week.bag['河鲜'],first.week.bag['河鲜']);
 await click('WeekPhone');assert.match(await labels('HomeModal-Phone'),/知己 ♥5/);await shot('room-friend-phone');await click('SocialClose');
 await click('WeekBag');await click('河鲜');assert.match(await labels('HomeModal-BagItem'),/持有/);
 await old.context.close();
 if(process.env.PACKED_LUNCH_STORAGE){
  const packed=await visitHome(process.env.PACKED_LUNCH_STORAGE);
  assert.equal((await packed.account()).week.bag['街坊饭包'],1);
  await packed.click('WeekBag');await packed.click('街坊饭包');
  assert.match(await packed.labels('HomeModal-BagItem'),/街坊饭单/);
  const isParcel=()=>packed.page.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene()?.getComponentsInChildren(c.Sprite).some(s=>s.node.name==='街坊饭包'&&s.spriteFrame?.name==='lunch-parcel');});
  for(let attempt=0;attempt<75&&!await isParcel();attempt++)await packed.page.waitForTimeout(90);
  assert.ok(await isParcel(),'背包实物图为格布饭包');
  await packed.shot('lunch-parcel');await packed.context.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(out+'/room-growth.json',JSON.stringify({creator:'3.8.8',freshChoice:0,legacyChoices:legacy.week.choices,defaultMemory:7,pinSurvivedReload:2,resetToLatest:7,guest:'砚舟',restoredGuest:visit,friendship:{before:legacy.week.bond[2],after:first.week.bond[2]},gift:'河鲜',quantity:first.week.bag['河鲜'],repeatedGift:false,errors},null,2)+'\n');
 console.log('新存档账本、旧档开业房间、陈列重进、邀客、打船结、关系礼物和背包实物通过');
}finally{await browser.close();}
