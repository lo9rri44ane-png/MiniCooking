import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='docs/verification/menu';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const p=await browser.newPage({viewport:{width:500,height:880}});
 await p.addInitScript(()=>localStorage.setItem('kitchen-campaign-v1',JSON.stringify({
  version:1,results:{1:{best:2,bestUnassisted:2},2:{best:6}},guides:[],debugAll:false
 })));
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
 const offset=()=>p.evaluate(async()=>{const c=await System.import('cc'),sv=c.director.getScene().getComponentInChildren(c.ScrollView);return Math.round(sv.getScrollOffset().y);});
 await find('BannerViewport');assert.equal(await offset(),0);
 const energyPoint=await find('ChestnutEnergy');
 const energyText=()=>p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).find(l=>l.node.parent.name==='ChestnutEnergy').string;});
 assert.equal(await energyText(),'10/10');
 await p.screenshot({path:out+'/book-top.png'});
 const [x,y]=await find('Banner-packing');await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y-175,{steps:12});await p.mouse.up();await p.waitForTimeout(400);
 const bottom=await offset();assert.ok(bottom>50);await p.screenshot({path:out+'/book-bottom.png'});
 await p.mouse.click(...await find('Banner-jigsaw'));await find('JigsawSelect');assert.deepEqual(await find('ChestnutEnergy'),energyPoint);await p.screenshot({path:out+'/jigsaw-select.png'});
 await p.mouse.click(...await find('Level-1'));await find('BoardInput');assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('kitchen-energy-v1')).attempt));await p.mouse.click(...await find('back'));await find('JigsawSelect');
 await p.mouse.click(...await find('SelectBack'));await find('BannerViewport');assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('kitchen-energy-v1')).value),9);assert.equal(await energyText(),'9/10');assert.ok(Math.abs(await offset()-bottom)<2);
 const [tx,ty]=await find('ScrollThumb');await p.mouse.move(tx,ty);await p.mouse.down();await p.mouse.move(tx,ty-200,{steps:8});await p.mouse.up();assert.equal(await offset(),0);
 await p.mouse.click(...await find('OpenSettings'));await find('SettingsModal');
 const toggleValue=name=>p.evaluate(async name=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Sprite).find(s=>s.node.name==='SwitchState'&&s.node.parent.name===name).spriteFrame.uuid;},name);
 for(const name of ['MusicToggle','SoundToggle','GMToggle']){
  const initial=await toggleValue(name);await p.mouse.click(...await find(name));await p.waitForTimeout(90);assert.notEqual(await toggleValue(name),initial);await p.mouse.click(...await find(name));assert.equal(await toggleValue(name),initial);
 }
 await p.screenshot({path:out+'/settings-modal.png'});await p.mouse.click(...await find('SettingsClose'));await find('BannerViewport');
 for(const [key,name] of [['restaurant','CampaignSelect'],['packing','Demo2SelectPage'],['harvest','HarvestSelect'],['bubble','BubbleSelect']]){
  await p.mouse.click(...await find('Banner-'+key));await find(name);assert.deepEqual(await find('ChestnutEnergy'),energyPoint);assert.equal(await energyText(),'9/10');await find('Level-1');await p.screenshot({path:out+'/'+key+'-levels.png'});
  if(key==='restaurant'){
   const badges=await p.evaluate(async()=>{
    const c=await System.import('cc'),scene=c.director.getScene();
    return scene.getComponentsInChildren(c.Sprite).filter(s=>s.node.name==='PerfectTrophy'&&s.node.activeInHierarchy)
     .map(s=>[s.node.parent.name,s.grayscale,!!s.node.parent.getChildByName('Status')]);
   });
   assert.equal(badges.length,10);
   assert.deepEqual(badges.slice(0,3),[['Level-1',false,true],['Level-2',true,true],['Level-3',true,false]]);
   await p.mouse.click(...await find('NextPage'));await find('Level-11');await p.mouse.click(...await find('PreviousPage'));await find('Level-1');}
  if(key==='packing'){await p.mouse.click(...await find('LevelSection'));await find('Level-12');await p.mouse.click(...await find('LevelSection'));await find('Level-1');}
  await p.mouse.click(...await find('SelectBack'));await find('BannerViewport');
 }
 console.log('Five-banner menu: drag, tap, return, restored offset, draggable rail passed');
}finally{await browser.close();}
