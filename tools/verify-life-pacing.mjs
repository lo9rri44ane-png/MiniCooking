import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {townJourney} from './verify-station-journey.mjs';
import {finishOpening} from './verify-opening.mjs';

const out='docs/verification/life-pacing';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:810,height:1370}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const {tap,find,pos,frame}=townJourney(page);
 const shot=name=>page.locator('#GameCanvas').screenshot({path:out+'/'+name+'.jpg',type:'jpeg',quality:91});
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 await find('HomeModal-Story');await frame(390,844);await finishOpening(page,find);
 await find('HomeModal-Guide');await tap('StorySpeech');await find('StoryChoice0');
 await shot('first-invitation');await tap('StoryChoice0');await find('MakeMeal');
 const paper=await page.evaluate(async()=>{
  const c=await System.import('cc'),t=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Paper'&&t.node.parent?.name==='HomeModal-Market');
  return [t.width,t.height];
 });
 assert.deepEqual(paper,[532,328]);await page.waitForTimeout(300);await shot('first-meal');
 for(const id of ['WeekPhone','OpenDecor','OpenWardrobe','HomeOuting','RestBed'])assert.equal(await pos(id),null,id);
 await tap('MakeMeal');await tap('ReceiptDone');await tap('MakeMeal');await tap('EatMeal');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')).week.dinner===1);
 await tap('SocialClose');await page.waitForTimeout(650);
 if(await pos('HomeModal-Guide')){await tap('StorySpeech');await tap('StoryChoice1');}
 await find('HomeStart');assert.equal(await pos('RestBed'),null);
 for(const [width,height] of [[390,844],[720,1280],[820,1050]]){
  await frame(width,height);
  const check=await page.evaluate(async()=>{
   const c=await System.import('cc'),scene=c.director.getScene();
   const active=id=>scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===id&&t.node.activeInHierarchy);
   const bag=active('WeekBag'),stove=active('HomeStart'),marker=active('GuidePointer');
   const bounds=t=>{
    const a=t.convertToWorldSpaceAR(new c.Vec3(-t.width/2,-t.height/2)),b=t.convertToWorldSpaceAR(new c.Vec3(t.width/2,t.height/2));
    return {l:a.x,r:b.x,b:a.y,t:b.y};
   };
   const bagBox=bounds(bag),button=bounds(stove),icon=bounds(stove.node.getChildByName('ActionIcon').getComponent(c.UITransform));
   let clear=true,inside=true,min=Infinity,max=-Infinity;
   const start=performance.now();
   do{
    await new Promise(requestAnimationFrame);
    const m=bounds(marker);min=Math.min(min,m.r);max=Math.max(max,m.r);
    clear&&=m.t<bagBox.b&&m.r<icon.l;
    inside&&=m.l>=button.l-.01&&m.r<=button.r&&m.b>=button.b&&m.t<=button.t;
   }while(performance.now()-start<1250);
   return {clear,inside,moves:max-min>2,above:marker.node.parent.parent.getSiblingIndex()>bag.node.getSiblingIndex()};
  });
  assert.deepEqual(check,{clear:true,inside:true,moves:true,above:true});
 }
 await frame(390,844);await shot('first-day');
 await tap('WeekBag');await find('HomeModal-Bag');await tap('SocialClose');
 await tap('GuidePointer');await find('HomeModal-Guide');assert.equal(await pos('GuidePointer'),null);
 await tap('StorySpeech');await tap('StoryChoice0');
 await find('GuideDialogue');await tap('GuideDialogue');await tap('GuideDialogue');await find('MergeBoard');
 const saved=await save();assert.ok(saved.week.guides.includes('meal')&&saved.week.guides.includes('merge')&&saved.week.guides.includes('workbench'));
 assert.deepEqual(errors,[]);await writeFile(out+'/new-game.json',JSON.stringify({paper,guides:saved.week.guides,daytimeSleep:false,errors},null,2));
 console.log('首章、首餐、引导进入料理台、白天禁睡通过',paper,saved.week.guides);
 await page.close();
 // Separate copy of the real seventh-day playthrough. Set the clock only in this isolated browser profile.
 const fixture=JSON.parse(await readFile('docs/verification/first-week/career-save.json','utf8'));
 const items=fixture.origins[0].localStorage;
 const account=items.find(i=>i.name==='minicooking.merge.v1'),late=JSON.parse(account.value);
 late.week.guides=['meal','bag','merge','calendar','outing','phone','mail','wardrobe','album','decor','shifts','career'];
 account.value=JSON.stringify(late);
 items.find(i=>i.name==='minicooking.home-clock.v1').value=String((6*1440+10*60+20)*500);
 const ctx=await browser.newContext({storageState:fixture,viewport:{width:810,height:1370}});
 const town=await ctx.newPage(),ui=townJourney(town);town.on('pageerror',e=>errors.push(e.message));
 await town.goto('http://127.0.0.1:7456/?autoReload=false');await ui.find('RestBed');await ui.frame(390,844);
 await ui.tap('HomeOuting');await ui.tap('TownSign-garden');await ui.find('GuideDialogue');
 await ui.tap('GuideDialogue');await ui.tap('GuideDialogue');await ui.tap('Station-harvest');
 await ui.find('GuideDialogue');await ui.tap('GuideDialogue');await ui.tap('GuideDialogue');await ui.find('HarvestSelect');
 await ui.tap('Level-1');await ui.find('GuideDialogue');await ui.tap('GuideDialogue');await ui.tap('GuideDialogue');await ui.find('HarvestPage');
 await ui.tap('BackToMaps');await ui.find('HarvestSelect');await ui.tap('SelectBack');await ui.find('Station-harvest');assert.equal(await ui.pos('GuideDialogue'),null);
 await ui.tap('LeavePlace');await ui.tap('OutingReturn');await ui.tap('RestBed');
 await town.waitForFunction(()=>Number(localStorage.getItem('minicooking.home-clock.v1'))>=7*1440*500);
 const result=await town.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 assert.ok(result.week.guides.includes('garden')&&result.week.guides.includes('harvest'));assert.deepEqual(errors,[]);
 console.log('晚间第七天角色从家园赴菜园学习、清点粮仓、返回和睡到次日通过');
}finally{await browser.close();}
