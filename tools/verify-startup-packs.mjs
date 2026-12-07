import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:760,height:1330}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.System);
 await page.evaluate(async()=>{window.previewCC=await System.import('cc');});
 await page.waitForFunction(()=>{
  const c=window.previewCC,canvas=c?.director?.getScene()?.getChildByName('Canvas');
  const app=canvas?.components.find(component=>component.ui&&component.packs);
  if(!app?.ui.pages.getChildByName('HamsterHome'))return false;
  window.previewApplication=app;return true;
 },undefined,{timeout:60000});
 // Covers the previous 1.2 second timer that used to start all four minigames behind the home page.
 await page.waitForTimeout(2200);
 const boot=await page.evaluate(()=>{
  const c=window.previewCC;
  const sprites=['art/latest/characters/hamster/work_down/frame_00','art/latest/harvest/garden','art/latest/jigsaw/hamster-guide','art/latest/merge/bread5','art/latest/home/town','art/latest/home/outing/garden','art/latest/bubble/burst'];
  return {deferred:Object.fromEntries(sprites.map(path=>[path,!!c.resources.get(path+'/spriteFrame',c.SpriteFrame)])),actor:!!c.resources.get('HamsterWardrobe',c.Prefab),cook:!!c.resources.get('prefabs/actors/CustomerActor',c.Prefab)};
 });
 assert.equal(boot.actor,true);assert.equal(boot.cook,false);
 for(const [path,loaded] of Object.entries(boot.deferred))assert.equal(loaded,false,'Unexpected first-screen request: '+path);
 const routes={};
 for(const [route,node] of [['merge-play','MergePage'],['home-outing','TownMap'],['jigsaw-play','JigsawPage'],['harvest-play','HarvestPage'],['demo2','Demo2PlayPage'],['bubble-play','BubblePlay'],['kitchen','KitchenGame']]){
  const view=await page.evaluate(async route=>{
   const ui=window.previewApplication.ui;
   if(!ui.factories.has(route))return 'unregistered';
   await ui.go('demo-select');
   await ui.go(route);
   return ui.pages.children.filter(n=>n.isValid&&n.activeInHierarchy).at(-1)?.name;
  },route);
  assert.equal(view,node,route);
  routes[route]=view;
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({boot,routes,pageErrors:errors},null,2));
}finally{await browser.close();}
