import {phoneViewport} from './verify-workstation-device.mjs';
import{chromium}from'playwright';import{mkdir,writeFile}from'node:fs/promises';import assert from'node:assert/strict';import{LEVELS}from'../assets/scripts/features/demo2/Levels.ts';import{actDrag,initialState}from'../assets/scripts/features/demo2/Rules.ts';import{boardMetrics,footprintBounds,openingStep}from'../assets/scripts/features/demo2/Presentation.ts';
const out=process.env.DEMO2_VERIFY_OUT||'docs/verification/demo2/layout-v4';await mkdir(out,{recursive:true});const checks=[],errors=[];const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']});const page=await browser.newPage({viewport:{width:900,height:1440},storageState:'docs/verification/first-week/career-save.json'});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
async function snap(){return page.evaluate(async()=>{if(!window.System)return{labels:[],nodes:[]};const c=await System.import('cc'),s=c.director.getScene();return{labels:s?.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)||[],nodes:s?.getComponentsInChildren(c.UITransform).filter(t=>t.node.activeInHierarchy).map(t=>({name:t.node.name,x:t.node.position.x,y:t.node.position.y,w:t.width,h:t.height}))||[]};});}
async function wait(f){for(let i=0;i<250;i++){const s=await snap();if(f(s))return s;if(s.labels.includes('装盘收纳暂时无法打开'))throw Error(JSON.stringify(s.labels));await page.waitForTimeout(100);}throw Error('Timeout '+JSON.stringify((await snap()).labels));}
async function drag(l,s,a,holdOverride){const obj=[...s.entities,...s.foods].find(e=>e.id===a.entityId);assert.ok(obj);const expected=actDrag(l,s,a);assert.notEqual(expected,s,'valid proof '+JSON.stringify(a));const delivered=expected.delivered.find(id=>!s.delivered.includes(id));if(delivered){await wait(view=>view.nodes.some(n=>n.name==='Demo2OrderIcon-'+delivered));await page.waitForTimeout(400);}const unit=boardMetrics(l.width,l.height).cell,grip=s.entities.some(e=>e.id===a.entityId)&&s.foods.some(f=>f.carrierId===a.entityId),food=s.foods.find(f=>f.id===a.entityId),hold=holdOverride??!!food?.carrierId;
const p=await page.evaluate(async({l,obj,a,unit,grip})=>{const c=await System.import('cc'),scene=c.director.getScene(),board=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Demo2Board').node,t=board.getComponent(c.UITransform),first=obj.shape[0],origin=new c.Vec3((obj.x+first.x-(l.width-1)/2)*unit+(grip?unit*.32:0),((l.height-1)/2-obj.y-first.y)*unit+(grip?unit*.32:0),0),world=t.convertToWorldSpaceAR(origin),end=t.convertToWorldSpaceAR(origin.clone().add(new c.Vec3(a.dx*unit,-a.dy*unit,0))),cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect(),cam=scene.getChildByName('Canvas').getComponent(c.Canvas).cameraComponent,convert=v=>{const p=cam.worldToScreen(v);return{x:r.x+p.x*r.width/cv.width,y:r.y+(cv.height-p.y)*r.height/cv.height};};return{start:convert(world),end:convert(end),layers:board.getChildByName('Demo2DragHint').getSiblingIndex()<board.getChildByName('Demo2Pieces').getSiblingIndex()};},{l:{width:l.width,height:l.height},obj,a,unit,grip});assert.ok(p.layers,'hint underneath pieces');await page.mouse.move(p.start.x,p.start.y);await page.mouse.down();if(hold)await page.waitForTimeout(420);await page.mouse.move(p.end.x,p.end.y,{steps:9});if(checks.length===0)await page.locator('#GameCanvas').screenshot({path:out+'/drag-hint-under-piece.png'});await page.mouse.up();await page.waitForTimeout(90);const actual=await snap();for(const e of expected.entities){const n=actual.nodes.find(n=>n.name==='Demo2Block-'+e.id),b=footprintBounds(e.shape);assert.ok(n,'entity '+e.id);assert.ok(Math.abs(n.x-((e.x-(l.width-1)/2)*unit+(b.w-1)*unit/2))<.02,'entity x '+JSON.stringify(a));assert.ok(Math.abs(n.y-(((l.height-1)/2-e.y)*unit-(b.h-1)*unit/2))<.02,'entity y '+JSON.stringify(a));}for(const f of expected.foods){const n=actual.nodes.find(n=>n.name==='Demo2Food-'+f.id),b=footprintBounds(f.shape);assert.ok(n,'food '+f.id);assert.ok(Math.abs(n.x-((f.x-(l.width-1)/2)*unit+(b.w-1)*unit/2))<.02,'food x '+JSON.stringify(a));assert.ok(Math.abs(n.y-(((l.height-1)/2-f.y)*unit-(b.h-1)*unit/2))<.02,'food y '+JSON.stringify(a));}assert.ok(actual.labels.includes('订单 '+expected.delivered.length+'/'+l.orders.length),JSON.stringify({action:a,expected:expected.delivered,labels:actual.labels}));checks.push({level:l.id,action:a,hold,delivered:expected.delivered.length,washed:expected.returned.length});return expected;}
async function point(name){
 await wait(s=>s.nodes.some(n=>n.name===name));
 return page.evaluate(async name=>{
  const c=await System.import('cc'),scene=c.director.getScene(),cam=scene.getComponentInChildren(c.Canvas).cameraComponent;
  const tr=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
  const v=cam.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3())),cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();
  return [r.x+v.x*r.width/cv.width,r.y+(cv.height-v.y)*r.height/cv.height];
 },name);
}
const tap=async name=>page.mouse.click(...await point(name));
const account=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
try{
 await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 await point('HomeOuting');await phoneViewport(page);
 for(const name of ['HomeOuting','TownSign-market','Station-packing'])await tap(name);
 const ids=process.env.DEMO2_LEVELS?.split(',').map(Number)??LEVELS.map(l=>l.id);
 const visited=new Set();
 for(const id of ids){
  const l=LEVELS.find(l=>l.id===id);assert.ok(l);const before=await account();
  const shot='level'+id+(visited.has(id)?'-replay':'');visited.add(id);
  await wait(s=>s.nodes.some(n=>n.name==='Demo2SelectPage'));
  if(!(await snap()).nodes.some(n=>n.name==='Level-'+id))await tap('LevelSection');
  await tap('Level-'+id);
  const initial=await wait(s=>s.nodes.some(n=>n.name==='Demo2Board'));
  const layers=await page.evaluate(async()=>{
   const c=await System.import('cc'),all=c.director.getScene().getComponentsInChildren(c.UITransform);
   const board=all.find(t=>t.node.name==='Demo2Board').node;
   const rim=board.getChildByName('Demo2BoardFrame').getSiblingIndex();
   const keys=['PackingUndo','PackingRetry','Demo2PauseButton','PackingLevels'];
   return {cellsUncovered:board.children.filter(n=>n.name.startsWith('Demo2Cell-')).every(n=>n.getSiblingIndex()>rim),
    captions:keys.map(key=>all.find(t=>t.node.name===key).node.getComponentsInChildren(c.Label).map(l=>l.string))};
  });
  assert.ok(layers.cellsUncovered,'serialized cells must also draw above the worktop');
  assert.deepEqual(layers.captions,[['撤回'],['重试本关'],['暂停'],['选关']]);
  assert.ok(initial.nodes.filter(n=>/^Demo2Customer-/.test(n.name)).length<=3);
  for(const f of l.foods)assert.ok(initial.nodes.some(n=>n.name==='Demo2Food-'+f.id),'Missing '+f.id);
  assert.equal(initial.nodes.filter(n=>/^Demo2Cell-/.test(n.name)).length,l.width*l.height);
  await wait(s=>s.nodes.some(n=>n.name.startsWith('Demo2OrderIcon-')));await page.waitForTimeout(450);
  await page.locator('#GameCanvas').screenshot({path:out+'/'+shot+'-initial.png'});
  let state=initialState(l),rest=l.solution;
  if(id===1){
   await wait(s=>s.nodes.some(n=>n.name==='PackingHintArrow'));
   for(const stage of ['pack','serve']){
    const hint=openingStep(l,state);assert.equal(hint.stage,stage);state=await drag(l,state,hint.action,stage==='serve');
   }
   let witness=initialState(l);
   const match=l.solution.findIndex(a=>{witness=actDrag(l,witness,a);return JSON.stringify(witness)===JSON.stringify(state);});
   assert.ok(match>=0,'guided first serving rejoins the authored solution');rest=l.solution.slice(match+1);
  }
  for(const a of rest)state=await drag(l,state,a);
  assert.ok(state.won);
  const after=await account(),oldIds=before.week?.life?.games?.trade??[];
  assert.deepEqual(after.week.life.games.trade,[...new Set([...oldIds,String(id)])]);
  const paid=!oldIds.includes(String(id))&&before.week?.life?.bountyDay!==after.week.life.bountyDay;
  assert.equal(after.peanuts,before.peanuts+(paid?2:0));
  const win=await wait(s=>s.nodes.some(n=>n.name==='PackingWin'));
  assert.equal(win.labels.some(text=>text.includes('实践已记录')),!oldIds.includes(String(id)));
  assert.equal(win.labels.some(text=>text.includes('今日补贴 +2')),paid);
  await page.locator('#GameCanvas').screenshot({path:out+'/'+shot+'-won.png'});
  await tap('PackingSelect');
  console.log('通过第'+id+'关，'+l.orders.length+'份订单');
 }
 assert.deepEqual(errors,[]);
 console.log('通过 '+ids.length+' 关的 '+checks.length+' 次实际拖动。');
}catch(e){
 await page.locator('#GameCanvas').screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;
}finally{
 await writeFile(out+'/browser-report-'+(process.env.DEMO2_LEVELS||'all').replaceAll(',','-')+'.json',JSON.stringify({input:'real mouse drags, 420 ms holds for lifting packed food',checks,errors},null,2));await browser.close();
}
