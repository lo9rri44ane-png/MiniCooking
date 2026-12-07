import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {sharp} from './art-contours.mjs';
import {newWeek,weekAction} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {initial} from '../assets/scripts/features/merge/MergeRules.ts';
import {Harvest} from '../assets/scripts/features/harvest/Harvest.ts';
import {beltPosition,beltLength,Transport} from '../assets/scripts/features/harvest/HarvestTransport.ts';

const run=process.argv[2]??'all',output='art/illustrated-ui/verification/restaurant-harvest';
const plantArt='assets/resources/art/latest/harvest/pantry/';
const first=weekAction(newWeek(),10,1,10,'story',0),save={...initial(Date.now()),week:first.week,peanuts:first.peanuts};
await mkdir(output,{recursive:true});
async function pixels(name){
 const {data,info}=await sharp(plantArt+name+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 return {width:info.width,height:info.height,alpha(x,y,w,h){
  const px=Math.floor((.5+x/w)*info.width),py=Math.floor((.5-y/h)*info.height);
  return px<0||py<0||px>=info.width||py>=info.height?0:data[4*(py*info.width+px)+3];
 }};
}
const tube=await pixels('tube-mask'),jar=await pixels('jar-mask');
const front=await sharp(plantArt+'tube-front.png').metadata(),jarFront=await sharp(plantArt+'jar-front.png').metadata(),jarBack=await sharp(plantArt+'jar-back.png').metadata();
assert.deepEqual([front.width,front.height],[tube.width,tube.height]);
for(const f of [jarBack,jarFront])assert.deepEqual([f.width,f.height],[jar.width,jar.height]);
const trayWidth=696,trayHeight=trayWidth*tube.height/tube.width;
const motion={centrelineSamples:0,footprintSamples:0,transparentSamples:0,lowestY:100,highestY:-100};
function sampleFood(x,y,r){
 motion.centrelineSamples++;motion.lowestY=Math.min(motion.lowestY,y);motion.highestY=Math.max(motion.highestY,y);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;motion.footprintSamples++;
  if(tube.alpha(x+r*Math.cos(a),y+r*Math.sin(a),trayWidth,trayHeight)/255<=.45)motion.transparentSamples++;
 }
}
for(let i=0;i<2048;i++){const p=beltPosition(i*beltLength/2048);sampleFood(p.x,p.y,11.5);}
for(const bubble of [false,true]){
 const game=new Harvest(),transport=new Transport(game,180,()=>false);
 for(let id=0;id<60;id++)transport.collect(id,bubble?-285+570*id/59:undefined);
 for(let step=0;step<270;step++){
  transport.step(1/60,()=>{},()=>false);
  for(const p of transport.pieces)if(p.age>=p.entry)sampleFood(p.x,p.y,p.size/2);
 }
}
assert.equal(motion.transparentSamples,0,'Food footprint outside the painted glass');
if(run==='motion'){console.log(motion);process.exit(0);}
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
let page;
try{
 page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const configId=JSON.parse(await readFile('assets/resources/config/framework.json.meta')).uuid;
 if(run==='release')await page.route('**/'+configId+'.json',async route=>{
  await page.evaluate(()=>{window.wx={getAccountInfoSync:()=>({miniProgram:{envVersion:'release'}})};});await route.continue();
 });
 await page.addInitScript(({save})=>{
  if(!localStorage.getItem('minicooking.merge.v1'))localStorage.setItem('minicooking.merge.v1',JSON.stringify(save));
 },{save});
 await page.route('**/?autoReload=false',async route=>{
  const response=await route.fetch(),html=await response.text();
  await route.fulfill({response,body:html.replace(/(id="view-select"[^>]*\bvalue=")[^"]+/,'$1WebpageFullScreen')});
 });
 async function home(){
  await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.System);
  await page.evaluate(async()=>{window.C=await System.import('cc');});
  await active('HomeClock');await page.waitForTimeout(180);
 }
 function active(name){return page.waitForFunction(n=>window.C.director.getScene()?.getComponentsInChildren(window.C.UITransform).some(t=>t.node.name===n&&t.node.activeInHierarchy),name,{timeout:120000});}
 async function click(name){
  await active(name);const point=await page.evaluate(name=>{
   const c=window.C,scene=c.director.getScene(),t=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
   const p=scene.getComponentInChildren(c.Canvas).cameraComponent.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3()));
   const cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();return [r.x+p.x*r.width/cv.width,r.y+(cv.height-p.y)*r.height/cv.height];
  },name);await page.mouse.click(...point);
 }
 const route=name=>page.evaluate(name=>{const app=window.C.director.getScene().getChildByName('Canvas').components.find(c=>c.ui&&c.packs);return app.ui.go(name);},name);
 async function room(){return page.evaluate(()=>{
  const c=window.C,scene=c.director.getScene(),keys=['cabin','sea','cabin-items','sea-items','cabin-shelf','sea-shelf','cabin-rug','sea-rug'];
  const available=keys.filter(k=>c.resources.get('art/latest/home/decor/'+k+'/spriteFrame',c.SpriteFrame));
  const layer=name=>scene.getComponentsInChildren(c.Sprite).find(s=>s.node.name===name&&s.node.activeInHierarchy).spriteFrame;
  const frame=layer('HomeRoom');return {selected:JSON.parse(localStorage.getItem('minicooking.merge.v1')).homeStyle.decor,layersAgree:frame===layer('RoomBleed'),room:keys.find(k=>c.resources.get('art/latest/home/decor/'+k+'/spriteFrame',c.SpriteFrame)===frame),available};
 });}
 async function energy(){
  await active('EnergySheet');return page.evaluate(()=>{
   const c=window.C,n=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='EnergyDialog'&&t.node.activeInHierarchy).node;
   const labels=n.getComponentsInChildren(c.Label).filter(t=>t.node.activeInHierarchy).map(t=>t.string);
   const button=n.getComponentsInChildren(c.Button).find(b=>b.node.name==='RewardButton');
   const width=button.node.getComponent(c.UITransform).width;
   const withinFace=button.node.children.every(child=>Math.abs(child.position.x)+child.getComponent(c.UITransform).width/2<=width/2-5);
   return {labels,active:button.node.activeInHierarchy,enabled:button.interactable,withinFace,face:n.getComponentsInChildren(c.Sprite).find(s=>['EnergyResting','EnergyStocked'].includes(s.node.name)&&s.node.activeInHierarchy).node.name};
  });
 }
 const record={};
 await home();
 if(run==='all'||run==='room'){
  record.initialRoom=await room();assert.equal(record.initialRoom.room,'cabin');assert.ok(record.initialRoom.layersAgree);assert.equal(record.initialRoom.available.length,4);
  await click('OpenDecor');await click('DecorItem-1');
  await click('Category-bed');await click('DecorItem-1');await click('DecorClose');record.changedRoom=await room();
  assert.equal(record.changedRoom.room,'sea');assert.deepEqual(record.changedRoom.selected,[1,1,0,0,0,0,0,0]);assert.ok(record.changedRoom.layersAgree);
  await home();assert.deepEqual(await room(),record.changedRoom);
  await page.screenshot({path:output+'/home-mixed-room.png'});
  await click('ChestnutEnergy');record.full=await energy();assert.ok(record.full.labels.includes('10/10'));assert.equal(record.full.face,'EnergyStocked');assert.equal(record.full.enabled,false);
  await page.screenshot({path:output+'/energy-full.png'});await click('EnergyClose');
 }
 if(['all','room','release'].includes(run)){
  // Seed an ordinary saved balance after three prior quit attempts, then use the actual preview button.
  await page.evaluate(()=>localStorage.setItem('kitchen-energy-v1',JSON.stringify({version:1,value:7,anchor:Date.now(),attempt:null})));
  await home();await click('ChestnutEnergy');record.partial=await energy();assert.equal(record.partial.face,'EnergyResting');assert.ok(record.partial.labels.includes('7/10'));
  if(run==='release'){assert.equal(record.partial.active,false);}
  else{
   assert.ok(record.partial.labels.includes('测试 +5'));assert.ok(record.partial.enabled);assert.ok(record.partial.withinFace);
   await page.screenshot({path:output+'/energy-recovering.png'});await click('RewardButton');await active('EnergyStocked');record.rewarded=await energy();assert.ok(record.rewarded.labels.includes('10/10'));
   await home();await click('ChestnutEnergy');assert.deepEqual(await energy(),record.rewarded);
  }
  await click('EnergyClose');
 }
 if(run==='all'||run==='glass'){
  record.motion=motion;record.scenes={};
  for(const mode of ['harvest','bubble-select']){
   await route(mode);await click('Level-1');await active('JarSilhouetteMask');
   const scene=await page.evaluate(()=>{
    const c=window.C,scene=c.director.getScene(),nodes=scene.getComponentsInChildren(c.UITransform),find=name=>nodes.find(t=>t.node.name===name&&t.node.activeInHierarchy);
    const source=n=>{const f=n.getComponent(c.Sprite).spriteFrame;return [f.originalSize.width,f.originalSize.height];};
    const geometry=t=>({xy:[t.node.worldPosition.x,t.node.worldPosition.y],fitted:[t.width,t.height],world:[t.width*t.node.worldScale.x,t.height*t.node.worldScale.y],source:source(t.node)});
    const mask=find('TroughSilhouetteMask'),tube=find('tube-front');
    const rack=find('JarSilhouetteMask').node.parent.parent;
    const jaws=[0,1,2].map(i=>{
     const jar=rack.getChildByName('Jar-'+i),m=jar.getChildByName('JarSilhouetteMask').getComponent(c.UITransform),front=jar.getChildByName('jar-front'),back=jar.getChildByName('jar-back');
     const centres=m.node.getChildByName('InsideGlass').children.map(piece=>{const p=m.convertToNodeSpaceAR(piece.worldPosition);return [p.x,p.y];});
     return {mask:geometry(m),front:geometry(front.getComponent(c.UITransform)),back:geometry(back.getComponent(c.UITransform)),stencil:m.node.getComponent(c.Mask).alphaThreshold,
      ordered:back.getSiblingIndex()<m.node.getSiblingIndex()&&m.node.getSiblingIndex()<front.getSiblingIndex(),centres};
    });
    return {tubeMask:geometry(mask),tubeFront:geometry(tube),tubeStencil:mask.node.getComponent(c.Mask).alphaThreshold,
     trackInMask:mask.node.getChildByName('LooseIngredients').position.length()===0&&mask.node.getSiblingIndex()<tube.node.getSiblingIndex(),jars:jaws};
   });
   const area=scene.tubeMask;assert.deepEqual(scene.tubeFront,area);assert.ok(scene.trackInMask);assert.ok(Math.abs(area.fitted[1]-trayHeight)<.001);assert.equal(area.fitted[0],trayWidth);
   assert.ok(Math.abs(area.world[0]/area.world[1]-tube.width/tube.height)<.001);
   for(const j of scene.jars){assert.deepEqual(j.mask,j.front);assert.deepEqual(j.mask,j.back);assert.ok(j.ordered);
    const [w,h]=j.mask.fitted;assert.ok(Math.abs(w/h-jar.width/jar.height)<.001);
    let inside=0;for(const [x,y] of j.centres)if(jar.alpha(x,y,w,h)/255>j.stencil)inside++;
    assert.equal(inside,j.centres.length);delete j.centres;j.settledCentresInside=inside;
   }
   record.scenes[mode]=scene;
   await page.screenshot({path:output+'/'+(mode==='harvest'?'belt-round':'bubble-glass')+'.png'});
  }
 }
 assert.deepEqual(errors,[]);await writeFile(output+'/room-energy-glass-'+run+'.json',JSON.stringify(record,null,2)+'\n');
 console.log('Preview passed',run,Object.keys(record),motion);
}finally{await browser.close();}
