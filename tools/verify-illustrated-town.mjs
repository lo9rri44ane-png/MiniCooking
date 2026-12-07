import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {finishOpening} from './verify-opening.mjs';

const folder='art/illustrated-ui/verification';
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
const results=[];
try{
 for(const [profile,width,height] of [['phone',430,982],['wide',820,1100],['standard',720,1330]]){
  const context=await browser.newContext({viewport:{width:Math.max(width+40,800),height:height+50}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
  const find=async name=>{
   for(let i=0;i<440;i++){
    const result=await page.evaluate(async name=>{
    if(!window.System)return false;
    const c=await System.import('cc'),s=c.director?.getScene();
    const tr=s?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
    if(!tr)return false;
    const cam=s.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),rect=cv.getBoundingClientRect(),w=cam.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3()));
    return [rect.x+w.x*rect.width/cv.width,rect.y+(cv.height-w.y)*rect.height/cv.height];
    },name);
    if(Array.isArray(result))return result;
    await page.waitForTimeout(120);
   }
   await page.screenshot({path:folder+'/failed-'+profile+'.jpg',type:'jpeg'});
   const labels=await page.evaluate(async()=>{const c=await System.import('cc');return c.director?.getScene()?.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>[l.node.parent?.name,l.string]).slice(-22);});
   throw Error('找不到 '+name+' '+errors.join(' / ')+' '+JSON.stringify(labels));
  };
  const click=async name=>page.mouse.click(...await find(name));
  await find('HamsterHome');
  await page.evaluate(async([w,h])=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(w,h);},[width,height-50]);
  await page.waitForTimeout(450);
  await finishOpening(page,find);
  await click('HomeOuting');await find('TownSign-fishing');
  // Isolated visual fixture for a late-game destination; first-week progression has its own no-injection walk-through.
  await page.evaluate(()=>{
   const k='minicooking.merge.v1',a=JSON.parse(localStorage.getItem(k));a.week.choices=[0,0,0,0,0,1,0];a.peanuts=12;
   localStorage.setItem(k,JSON.stringify(a));const standard=Date.now.bind(Date);Date.now=()=>standard()+6*720000;
  });
  await click('TownSign-fishing');await find('FishingAction');
  await page.waitForTimeout(220);
  const measure=await page.evaluate(async()=>{
   const c=await System.import('cc'),s=c.director.getScene(),items=s.getComponentsInChildren(c.UITransform);
   const node=name=>items.find(t=>t.node.name===name&&t.node.activeInHierarchy).node;
   const cam=s.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas');
   const back=node('LocationArt'),tr=back.getComponent(c.UITransform),corner=(x,y)=>cam.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3(x,y)));
   const a=corner(-tr.width/2,-tr.height/2),b=corner(tr.width/2,tr.height/2);
   const button=node('LeavePlace'),face=button.getChildByName('ButtonFace'),sprite=face.getComponent(c.Sprite),faceSize=face.getComponent(c.UITransform),native=sprite.spriteFrame.originalSize;
   return {canvas:[cv.width,cv.height],extent:[a.x,a.y,b.x,b.y],buttonAspect:faceSize.width/faceSize.height,sourceAspect:native.width/native.height,
    wholeImage:sprite.type===c.Sprite.Type.SIMPLE,buttonLabels:button.getComponentsInChildren(c.Label).map(l=>l.string)};
  });
  assert.deepEqual(measure.buttonLabels,['地图']);assert.equal(measure.wholeImage,true);
  assert.ok(Math.abs(measure.buttonAspect-measure.sourceAspect)<.001,JSON.stringify(measure));
  const [l,b,r,t]=measure.extent,[cw,ch]=measure.canvas;
  assert.ok(l<=1&&b<=1&&r>=cw-1&&t>=ch-1,'钓场未覆盖画布 '+JSON.stringify(measure));
  await page.locator('#GameCanvas').screenshot({path:folder+'/fishing-'+profile+'.jpg',type:'jpeg',quality:91});
  await click('LeavePlace');await find('TownMap');
  if(profile==='standard'){
   await page.locator('#GameCanvas').screenshot({path:folder+'/map.jpg',type:'jpeg',quality:90});
   await click('TownSign-night');await find('ServeNightMeal');
   await page.locator('#GameCanvas').screenshot({path:folder+'/night-menu.jpg',type:'jpeg',quality:91});
   await click('ServeNightMeal');await find('FinishDinner');
   const service=await page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')).week.life.service);
   assert.equal(service.times,1);assert.equal(service.day,7);
   const received=await page.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.UITransform).some(t=>t.node.name==='ReceivedItems'&&t.node.activeInHierarchy);});
   if(received)await click('ReceiptDone');
   await click('FinishDinner');
   await click('TownSign-night');await find('FinishDinner');await click('FinishDinner');
   await click('OutingReturn');await click('OpenSettings');await find('MusicToggle');
   await page.locator('#GameCanvas').screenshot({path:folder+'/settings.jpg',type:'jpeg',quality:91});
  }
  assert.deepEqual(errors,[]);results.push({profile,...measure});await context.close();
 }
 await writeFile(folder+'/viewport-check.json',JSON.stringify(results,null,2));
 console.log(results);
}finally{await browser.close();}
