import {finishOpening} from './verify-opening.mjs';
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
 await finishOpening(p,find);
 await find('HomeStart');await p.screenshot({path:out+'/hamster-home.png'});
 const startGeometry=()=>p.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene();
  const node=scene.getComponentsInChildren(c.Button).find(b=>b.node.name==='HomeStart').node;
  const f=node.getComponent(c.Sprite).spriteFrame,t=node.getComponent(c.UITransform);
  return [t.width,t.height,f.insetLeft,f.insetRight,f.insetTop,f.insetBottom];
 });
 const normalStart=await startGeometry();
 await p.mouse.click(...await find('OpenSettings'));await find('GMToggle');
 assert.deepEqual(await startGeometry(),normalStart,'设置弹窗改变了首页按钮的九宫格');
 await p.mouse.click(...await find('SettingsClose'));
 const floorPoint=await find('HomeFloorInput');
 const unit=(energyPoint,startPoint)=>Math.abs(energyPoint[0]-startPoint[0])/480;
 const k=unit(await find('ChestnutEnergy'),await find('HomeStart'));
 const pose=()=>p.evaluate(async()=>{
  const c=await System.import('cc');
  const anim=c.director.getScene().getComponentsInChildren(c.Animation).find(a=>a.node.name==='HamsterWardrobe');
  const n=anim.node,front=n.getChildByName('Front');
  const point=path=>{const v=front.getChildByPath(path).worldPosition;return [v.x,v.y];};
  return {x:n.parent.position.x,y:n.parent.position.y,side:n.getChildByName('Back').active?'Back':'Front',
   sign:Math.sign(n.scale.x),idle:anim.getState('IdleFront').isPlaying,
   head:point('BodyMotion/HeadPivot'),body:point('BodyMotion/body'),
   limbs:['foot-l','foot-r','BodyMotion/ArmL/hand-l','BodyMotion/ArmR/hand-r'].map(point)};
 });
 assert.ok((await pose()).idle);
 for(const [x,y,side,sign] of [[90,-100,'Back',1],[0,-170,'Front',-1],[-90,-100,'Back',-1],[0,-170,'Front',1]]){
  await p.mouse.click(floorPoint[0]+x*k,floorPoint[1]-y*k);await p.waitForTimeout(200);
  const moving=await pose();assert.equal(moving.side,side);assert.equal(moving.sign,sign);assert.ok(!moving.idle);
  await p.waitForTimeout(950);const still=await pose();
  assert.ok(Math.hypot(still.x-x,still.y-y)<5);assert.ok(still.idle);assert.equal(still.side,'Front');assert.equal(still.sign,1);
 }
 const firstIdle=await pose();await p.waitForTimeout(600);const nextIdle=await pose();
 assert.ok(Math.abs(nextIdle.head[1]-firstIdle.head[1])>.1&&Math.abs(nextIdle.body[1]-firstIdle.body[1])>.1);
 firstIdle.limbs.forEach(([x,y],i)=>assert.ok(Math.hypot(x-nextIdle.limbs[i][0],y-nextIdle.limbs[i][1])<.01));
 await p.mouse.click(...await find('HomeCollection'));await find('BannerViewport');assert.equal(await offset(),0);
 await p.mouse.click(...await find('HomeReturn'));await find('HomeStart');
 await p.mouse.click(...await find('HomeCollection'));await find('BannerViewport');
 const layerState=()=>p.evaluate(async()=>{
  const c=await System.import('cc'),nodes=c.director.getScene().getComponentsInChildren(c.UITransform).map(t=>t.node);
  const node=name=>nodes.find(n=>n.name===name&&n.activeInHierarchy);
  const print=node('DriftingPrint'),list=node('BannerViewport');
  return {x:print.position.x,y:print.position.y,listY:list.position.y,tag:node('HotTag').parent.name,
   banners:nodes.filter(n=>n.name.startsWith('Banner-')&&n.activeInHierarchy).length};
 });
 const first=await layerState();await p.waitForTimeout(500);const moved=await layerState();
 assert.equal(first.banners,4);assert.equal(first.tag,'Banner-harvest');assert.equal(first.listY,moved.listY);
 assert.ok(moved.x<first.x&&moved.y>first.y);
 const energyPoint=await find('ChestnutEnergy');
 const energyText=()=>p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).find(l=>l.node.parent.name==='ChestnutEnergy').string;});
 assert.equal(await energyText(),'10/10');
 await p.screenshot({path:out+'/book-top.png'});
 const buttonGrays=name=>p.evaluate(async name=>{
  const c=await System.import('cc'),n=c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.name===name&&b.node.activeInHierarchy).node;
  return n.getComponentsInChildren(c.Sprite).filter(s=>s.enabledInHierarchy&&s.spriteFrame).map(s=>s.grayscale);
 },name);
 const [hx,hy]=await find('Banner-harvest');await p.mouse.move(hx,hy);await p.mouse.down();
 await p.waitForTimeout(100);
 assert.deepEqual(await buttonGrays('Banner-harvest'),[true,true]);
 await p.screenshot({path:out+'/banner-pressed.png'});
 await p.mouse.move(hx,hy-175,{steps:8});
 assert.deepEqual(await buttonGrays('Banner-harvest'),[false,false]);
 await p.mouse.up();await find('BannerViewport');
 const bottom=await offset();assert.equal(bottom,0);
 await p.mouse.click(...await find('Banner-jigsaw'));await find('JigsawSelect');assert.deepEqual(await find('ChestnutEnergy'),energyPoint);await p.screenshot({path:out+'/jigsaw-select.png'});
 await p.mouse.click(...await find('Level-1'));await find('BoardInput');assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('kitchen-energy-v1')).attempt));await p.mouse.click(...await find('back'));await find('JigsawSelect');
 await p.mouse.click(...await find('SelectBack'));await find('BannerViewport');assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('kitchen-energy-v1')).value),9);assert.equal(await energyText(),'9/10');assert.ok(Math.abs(await offset()-bottom)<2);
 await p.mouse.click(...await find('OpenSettings'));await find('SettingsModal');
 const toggleValue=name=>p.evaluate(async name=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Sprite).find(s=>s.node.name==='SwitchState'&&s.node.parent.name===name).spriteFrame.uuid;},name);
 for(const name of ['MusicToggle','SoundToggle']){
  const initial=await toggleValue(name);await p.mouse.click(...await find(name));await p.waitForTimeout(90);assert.notEqual(await toggleValue(name),initial);await p.mouse.click(...await find(name));assert.equal(await toggleValue(name),initial);
 }
 await p.screenshot({path:out+'/settings-modal.png'});
 const closePoint=await find('SettingsClose');await p.mouse.move(...closePoint);await p.mouse.down();await p.waitForTimeout(80);
 assert.deepEqual(await buttonGrays('SettingsClose'),[true]);
 assert.ok(await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Sprite).some(s=>s.node.name==='SettingsCard'&&!s.grayscale);}));
 await p.mouse.up();await find('BannerViewport');
 for(const [key,name] of [['restaurant','CampaignSelect'],['packing','Demo2SelectPage'],['harvest','HarvestSelect']]){
  await p.mouse.click(...await find(key==='harvest'?'HotTag':'Banner-'+key));await find(name);assert.deepEqual(await find('ChestnutEnergy'),energyPoint);assert.equal(await energyText(),'9/10');await find('Level-1');await p.screenshot({path:out+'/'+key+'-levels.png'});
  if(key==='restaurant'){
   const badges=await p.evaluate(async()=>{
    const c=await System.import('cc'),scene=c.director.getScene();
    return scene.getComponentsInChildren(c.Sprite).filter(s=>s.node.name==='PerfectTrophy'&&s.node.activeInHierarchy)
     .map(s=>[s.node.parent.parent.name,s.grayscale,!!s.node.parent.parent.getChildByName('Status')]);
   });
   assert.equal(badges.length,10);
   assert.deepEqual(badges.slice(0,3),[['Level-1',false,true],['Level-2',true,true],['Level-3',true,false]]);
   await p.mouse.click(...await find('TrophyTarget'));await find('FeedbackNotice');await find('CampaignSelect');
   assert.ok(await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label).some(l=>l.string==='最优通关获得'&&l.node.activeInHierarchy);}));
   await p.waitForTimeout(160);await p.screenshot({path:out+'/trophy-feedback.png'});
   const toastSizes=await p.evaluate(async()=>{
    const c=await System.import('cc'),scene=c.director.getScene(),ui=scene.getComponentInChildren('MinigameApplication').ui;
    return ['最优通关获得','这是一条较长的提示，用来检查超过单行后的排版与固定字号。'.repeat(3)].map(message=>{
     ui.notify(message);const n=ui.toast,l=n.getComponentInChildren(c.Label),t=n.getComponent(c.UITransform);
     return {size:l.fontSize,width:t.width,height:t.height,wrap:l.enableWrapText};
    });
   });
   assert.equal(toastSizes[0].size,29);assert.equal(toastSizes[1].size,29);
   assert.ok(toastSizes[1].wrap&&toastSizes[1].height>toastSizes[0].height);
   assert.ok(toastSizes[0].width>=718&&toastSizes[0].width<=750);
   await p.mouse.click(...await find('NextPage'));await find('Level-11');await p.mouse.click(...await find('PreviousPage'));await find('Level-1');}
  if(key==='packing'){await p.mouse.click(...await find('LevelSection'));await find('Level-12');await p.mouse.click(...await find('LevelSection'));await find('Level-1');}
  await p.mouse.click(...await find('SelectBack'));await find('BannerViewport');
 }
 console.log('Four entries, diagonal print motion, stationary list, independent hot tag, return and settings verified');
}finally{await browser.close();}
