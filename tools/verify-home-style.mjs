import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {homeLessons} from '../assets/scripts/features/kitchen/LifeGuideRules.ts';
import {initial} from '../assets/scripts/features/merge/MergeRules.ts';
import {newWeek} from '../assets/scripts/features/kitchen/FirstWeek.ts';

const folder='docs/verification/life-pacing/style',mode=process.argv[2]??'new';await mkdir(folder,{recursive:true});
assert.ok(mode==='new'||mode==='legacy');
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],history=[];
 page.on('pageerror',e=>errors.push(e.message));
 const legacy=mode==='legacy',day=legacy?7:4;
 const account={...initial(Date.now()),peanuts:legacy?182:37,
  ...(!legacy?{homeStyle:{version:1,owned:[],worn:{hat:0,clothes:0,held:0},decor:Array(8).fill(0)}}:{}),
  week:{...newWeek(),dinner:day,guides:[...homeLessons],choices:Array(day).fill(0),
   life:{practice:{},lastShift:day,shifts:5,career:'fish',signed:['grow','cook','fish','trade']}}};
 await page.addInitScript(({account,day,legacy})=>{
  if(localStorage.getItem('minicooking.merge.v1'))return;
  localStorage.setItem('minicooking.merge.v1',JSON.stringify(account));
  localStorage.setItem('minicooking.home-clock.v1',String((day-1)*720000));
  if(legacy){
   localStorage.setItem('minicooking-home-decor-v1',JSON.stringify([1,0,0,1,0,1,0,0]));
   localStorage.setItem('kitchen-wardrobe-prefab-v1',JSON.stringify({hat:-1,clothes:0,held:-1}));
  }
 },{account,day,legacy});
 await page.route('**/?autoReload=false',async route=>{
  const response=await route.fetch(),html=await response.text();
  await route.fulfill({response,body:html.replace(/(id="view-select"[^>]*\bvalue=")[^"]+/,'$1WebpageFullScreen')});
 });
 async function home(){
  await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.System);await page.evaluate(async()=>{window.C=await System.import('cc');});
  await find('HamsterHome');await page.waitForTimeout(300);
 }
 async function find(name){
  const result=await page.waitForFunction(name=>{
   const c=window.C,scene=c.director.getScene(),t=scene?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
   if(!t)return false;
   const s=scene.getComponentInChildren(c.Canvas).cameraComponent.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3()));
   const cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();return [r.x+s.x*r.width/cv.width,r.y+(cv.height-s.y)*r.height/cv.height];
  },name,{timeout:65000});return result.jsonValue();
 }
 const click=async name=>{await page.mouse.click(...await find(name));await page.waitForTimeout(100);};
 const labels=()=>page.evaluate(()=>{const c=window.C;return c.director.getScene().getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string);});
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 const shot=async key=>{await page.waitForTimeout(270);await page.screenshot({path:folder+'/'+mode+'-'+key+'.png'});};
 async function note(event){const s=await state();history.push({event,peanuts:s.peanuts,owned:s.homeStyle.owned,worn:s.homeStyle.worn,decor:s.homeStyle.decor});}
 async function frameCheck(slot,asset,visible=true){
  return page.evaluate(({slot,asset,visible})=>{
   const c=window.C,scene=c.director.getScene(),home=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HamsterHome'&&t.node.activeInHierarchy).node;
   const actor=home.getChildByName('HamsterPosition').children[0];
   return ['Front','Back'].map(side=>{
    const part=actor.getChildByName(side).getComponentsInChildren(c.Sprite).find(s=>s.node.name===slot);
    const wanted=asset?c.resources.get('art/latest/home/wear/'+asset+'-'+side.toLowerCase()+'/spriteFrame',c.SpriteFrame):null;
    return part.enabled===visible&&(!asset||part.spriteFrame===wanted&&!!wanted);
   });
  },{slot,asset,visible});
 }
 async function wardItem(slot,i){await click('OpenWardrobe');await click('Filter-1');await click('Tab-'+slot);await click('Item-'+slot+'-'+i);}
 async function buy(slot,i,id){await wardItem(slot,i);await shot(id+'-trial');await click('BuyWardrobeItem');await click('WardrobeClose');assert.deepEqual(await frameCheck(slot,id),[true,true]);await note(id);}
 async function plantTab(){
  const [x,y]=await find('DecorCategories');await page.mouse.move(x+124,y);await page.mouse.down();await page.mouse.move(x-135,y,{steps:14});await page.mouse.up();await page.waitForTimeout(360);
  await click('Category-plant');
 }
 await home();
 if(mode==='new'){
  await note('第四章购买前预算');const earned=(await state()).peanuts;
  await buy('hat',1,'berry-cap');
  await click('OpenWardrobe');await click('Item-hat-0');await click('Item-hat-1');await click('WardrobeClose');assert.equal((await state()).peanuts,earned-18);
  await click('OpenDecor');await click('DecorItem-1');assert.ok((await labels()).includes('完成第六章开放'));await click('CancelDecorOffer');
  await plantTab();await click('DecorItem-1');await shot('plant-trial');await click('CancelDecorOffer');assert.equal((await state()).homeStyle.decor[7],0);
  await click('DecorItem-1');await click('BuyDecorItem');await click('DecorItem-0');await click('DecorItem-1');await click('DecorClose');await note('plant-reapplied');
  assert.equal((await state()).peanuts,earned-30);assert.equal((await state()).homeStyle.decor[7],1);
 }else{
  await note('original-ownership');const old=await state();assert.equal(old.homeStyle.owned.length,8);assert.equal(old.homeStyle.worn.hat,-1);assert.deepEqual(await frameCheck('hat',null,false),[true,true]);
  await click('OpenDecor');await click('DecorItem-0');await click('DecorItem-1');await click('DecorClose');assert.equal((await state()).peanuts,182);
  for(const [slot,i,id] of [['hat',2,'wheat-hat'],['clothes',1,'night-apron'],['held',2,'market-stamp'],['held',1,'river-net']])await buy(slot,i,id);
  assert.equal((await state()).peanuts,2);assert.equal((await state()).homeStyle.owned.length,12);
 }
 const previous=await state();await home();assert.deepEqual((await state()).homeStyle,previous.homeStyle);assert.equal((await state()).peanuts,previous.peanuts);
 assert.deepEqual(await frameCheck('hat',mode==='new'?'berry-cap':'wheat-hat'),[true,true]);
 if(mode==='legacy'){assert.deepEqual(await frameCheck('clothes','night-apron'),[true,true]);assert.deepEqual(await frameCheck('held','river-net'),[true,true]);}
 await shot('reentered');await click('OpenWardrobe');await shot('wardrobe');await click('WardrobeClose');await click('OpenAlbum');await click('AlbumTab-1');await find('AlbumWear-hat-'+(mode==='new'?1:2));await shot('album');
 assert.deepEqual(errors,[]);await writeFile(folder+'/'+mode+'.json',JSON.stringify({mode,history,viewport:page.viewportSize(),pageErrors:errors},null,2)+'\n');console.log(mode,history.map(h=>[h.event,h.peanuts]),'passed');
}finally{await browser.close();}
