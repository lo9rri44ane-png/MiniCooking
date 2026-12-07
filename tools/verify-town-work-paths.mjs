import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {finishOpening} from './verify-opening.mjs';

const out='art/illustrated-ui/verification/town-work';
const lateSave='docs/verification/first-week/career-save.json';
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
const stations=[['garden','harvest','HarvestSelect'],['night','restaurant','CampaignSelect'],['fishing','bubble','BubbleSelect'],['market','packing','Demo2SelectPage'],['market','jigsaw','JigsawSelect']];
const results=[];
await mkdir(out,{recursive:true});
try{
 for(const [profile,width,height,late] of [['first-day',390,844,false],['open-town',720,1280,true],['tablet',820,1050,true]]){
  const ctx=await browser.newContext({viewport:{width:Math.max(800,width+80),height:height+90},...(late?{storageState:lateSave}:{})});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.stack??e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/favicon|ERR_ABORTED/.test(m.text()))errors.push(m.text().slice(0,300));});
  for(let attempt=1;;attempt++){
   try{await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});break;}
   catch(error){if(attempt===3||!String(error).includes('ERR_ABORTED'))throw error;await page.waitForTimeout(600);}
  }
  async function point(name){
   return page.evaluate(async name=>{
    if(!window.System)return null;
    const c=await System.import('cc'),s=c.director?.getScene(),cv=document.querySelector('#GameCanvas');
    const n=s?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
    if(!n||!cv)return null;
    const v=s.getComponentInChildren(c.Canvas).cameraComponent.worldToScreen(n.convertToWorldSpaceAR(new c.Vec3())),b=cv.getBoundingClientRect();
    return [b.x+v.x*b.width/cv.width,b.y+(cv.height-v.y)*b.height/cv.height];
   },name);
  }
  async function find(name){
   for(let i=0;i<320;i++){const p=await point(name);if(p)return p;await page.waitForTimeout(100);}
   await page.locator('#GameCanvas').screenshot({path:out+'/diagnostic-'+profile+'.jpg'});
   throw Error(profile+' 缺少 '+name+' '+errors.join(' '));
  }
  const click=async name=>page.mouse.click(...await find(name));
  const shot=async name=>{await page.waitForTimeout(240);await page.locator('#GameCanvas').screenshot({path:out+'/'+name+'.jpg',type:'jpeg',quality:91});};
  await find('HomeOuting');
  if(!late)await finishOpening(page,find);
  await page.evaluate(async([w,h])=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(w,h);},[width,height]);
  await page.waitForTimeout(350);
  assert.equal(await point('HomeCollection'),null);
  await click('HomeOuting');await find('TownBulletin');
  if(!late){
   await click('TownSign-market');await find('FeedbackNotice');
   assert.equal(await point('TownVisit-market'),null);
   await shot('first-day-locked-market');
   await click('TownBulletin');await find('Banner-harvest');await shot('first-day-bulletin');
   await click('Banner-harvest');await find('Station-harvest');
  }
  const checked=[];
  for(const [place,key,selector] of late?stations:[stations[0]]){
   if(!await point('Station-'+key))await click('TownSign-'+place);
   await find('Station-'+key);await shot(profile+'-'+key);
   await click('Station-'+key);await find(selector);await find('Level-1');
   await click('SelectBack');await find('TownVisit-'+place);await find('Station-'+key);
   await click('LeavePlace');await find('TownBulletin');checked.push(key);
  }
  await click('OutingReturn');await find('HomeStart');
  if(profile==='open-town'){
   const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
   const speech=()=>page.evaluate(async()=>{
    const c=await System.import('cc');
    const node=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='StorySpeech'&&t.node.activeInHierarchy);
    return node?.getComponentsInChildren(c.Label).map(l=>l.string).join('')??'';
   });
   const initial=await save();
   for(const id of ['HomeOuting','TownSign-market','Station-jigsaw','Level-1'])await click(id);
   await find('BoardInput');await page.waitForTimeout(1550);
   await click('Tool-wand');await click('SelectPiece-0');await page.waitForTimeout(1400);
   await click('Tool-wand');await click('SelectGoal-1');await click('Action-回到集市');
   await click('LeavePlace');await click('OutingReturn');await click('WeekPhone');await click('Dial4');await find('StorySpeech');
   await page.waitForTimeout(550);await click('StorySpeech');
   assert.match(await speech(),/修好的拼图/);await shot('repair-phone');
   await click('SkipDialogue');await find('Dial4');await click('Dial4');await find('StorySpeech');
   await page.waitForTimeout(550);await click('StorySpeech');assert.doesNotMatch(await speech(),/修好的拼图/);
   const finish=await save();
   assert.deepEqual(finish.week.life.jobCalls,[4]);assert.equal(finish.peanuts,initial.peanuts+2);
   await writeFile(out+'/repair-phone.json',JSON.stringify({customer:'迟声',job:'集市旧物修补·第一关',paid:finish.peanuts-initial.peanuts,recalled:finish.week.life.jobCalls.length,secondCallRepeated:false},null,2));
  }
  if(errors.length)await writeFile(out+'/diagnostic-'+profile+'.json',JSON.stringify(errors,null,2));
  assert.deepEqual(errors,[]);results.push({profile,width,height,save:late?'首周实玩第七天':'首日新档',checked,errors});
  await ctx.close();
 }
 await writeFile(out+'/routes.json',JSON.stringify(results,null,2));
 console.log(results);
}finally{await browser.close();}
