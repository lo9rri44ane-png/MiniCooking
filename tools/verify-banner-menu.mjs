import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {townJourney,stations,careerSave} from './verify-station-journey.mjs';

const out='docs/verification/menu',storage=process.env.FIRST_WEEK_VISUAL_STORAGE??careerSave;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
const context=await browser.newContext({viewport:{width:600,height:970},storageState:storage});
const page=await context.newPage(),routes=[],errors=[];
page.on('pageerror',e=>errors.push(e.stack??e.message));
page.on('console',m=>{if(m.type()==='error'&&!/favicon|ERR_ABORTED/.test(m.text()))errors.push(m.text().slice(0,250));});
const {pos,find,tap,boot,captions,bulletin,reveal,venue,select,returned,leavePlace,completeBreakfast}=townJourney(page);
const shot=async name=>{await page.waitForTimeout(140);await page.locator('#GameCanvas').screenshot({path:out+'/'+name+'.png'});};
const readEnergy=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('kitchen-energy-v1')??'{"value":10}').value);

try{
 await boot(390,844);await shot('hamster-home');
 const startGeometry=()=>page.evaluate(async()=>{
  const c=await System.import('cc'),home=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HomeStart').node;
  return home.getComponentsInChildren(c.Sprite).map(s=>[s.node.name,s.spriteFrame.uuid,s.node.getComponent(c.UITransform).width,s.node.getComponent(c.UITransform).height]);
 });
 const visual=await startGeometry();assert.ok(visual.length>=2);await tap('OpenSettings');await find('SettingsClose');assert.deepEqual(await startGeometry(),visual);
 await tap('SettingsClose');
 await page.evaluate(async()=>{
  const c=await System.import('cc'),hero=c.director.getScene().getComponentsInChildren(c.Animation).find(a=>a.node.name==='HamsterWardrobe');
  const front=hero.node.getChildByName('Front');
  window.housePose=()=>{const mark=id=>{const p=front.getChildByPath(id).worldPosition;return [p.x,p.y];};
   const idle=hero.getState('IdleFront');
   return {x:hero.node.parent.position.x,y:hero.node.parent.position.y,back:hero.node.getChildByName('Back').active,sign:Math.sign(hero.node.scale.x),idle:idle.isPlaying,idleTime:idle.time,head:mark('BodyMotion/HeadPivot'),body:mark('BodyMotion/body'),limbs:['foot-l','foot-r','BodyMotion/ArmL/hand-l','BodyMotion/ArmR/hand-r'].map(mark)};
  };
  window.seenMoves=[];const watch=()=>{if(!hero.node?.isValid)return;const p=window.housePose();if(!p.idle)window.seenMoves.push([p.back,p.sign]);requestAnimationFrame(watch);};watch();
 });
 const floor=await pos('HomeFloorInput'),unit=floor.w/720;
 for(const [x,y,back,sign] of [[90,-100,true,1],[0,-170,false,-1],[-90,-100,true,-1],[0,-170,false,1]]){
  await page.evaluate(()=>{window.seenMoves=[];});
  await page.mouse.click(floor.x+x*unit,floor.y-y*unit);
  await page.waitForFunction(([x,y])=>{const v=window.housePose();return v.idle&&!v.back&&v.sign===1&&Math.hypot(v.x-x,v.y-y)<4;},[x,y]);
  assert.ok(await page.evaluate(([b,s])=>window.seenMoves.some(v=>v[0]===b&&v[1]===s),[back,sign]));
  const pose=await page.evaluate(()=>window.housePose());assert.equal(pose.back,false);assert.equal(pose.sign,1);
 }
 await page.waitForFunction(()=>window.housePose().idle&&window.housePose().idleTime>.4);
 const idle=await page.evaluate(()=>window.housePose());
 await page.waitForFunction(y=>Math.abs(window.housePose().head[1]-y)>.15,idle.head[1]);
 const moved=await page.evaluate(()=>window.housePose());idle.limbs.forEach(([x,y],i)=>assert.ok(Math.hypot(x-moved.limbs[i][0],y-moved.limbs[i][1])<.02));

 await bulletin();const offset=()=>page.evaluate(async()=>{const c=await System.import('cc');const sv=c.director.getScene().getComponentsInChildren(c.ScrollView).find(s=>s.node.activeInHierarchy);return {y:sv.getScrollOffset().y,max:sv.getMaxScrollOffset().y};});
 assert.equal(Math.round((await offset()).y),0);
 await tap('HomeReturn');await find('TownMap');assert.equal(await pos('BannerViewport'),null);await bulletin();
 const layer=()=>page.evaluate(async()=>{const c=await System.import('cc'),all=c.director.getScene().getComponentsInChildren(c.UITransform).map(t=>t.node).filter(n=>n.activeInHierarchy);
  const print=all.find(n=>n.name==='DriftingPrint'),view=all.find(n=>n.name==='BannerViewport');
  return {x:print.position.x,y:print.position.y,listY:view.position.y,banners:all.filter(n=>n.name.startsWith('Banner-')).map(n=>n.name.slice(7))};
 });
 const top=await layer();await page.waitForTimeout(380);const drifting=await layer();
 assert.deepEqual(top.banners,Object.keys(stations));assert.equal(top.listY,drifting.listY);assert.ok(top.x!==drifting.x&&top.y!==drifting.y);
 await shot('book-top');
 const gray=name=>page.evaluate(async name=>{const c=await System.import('cc'),n=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy).node;return n.getComponentsInChildren(c.Sprite).filter(s=>s.enabledInHierarchy&&s.spriteFrame).map(s=>s.grayscale);},name);
 const first=await reveal('harvest');await page.mouse.move(first.x,first.y);await page.mouse.down();await page.waitForTimeout(120);
 const pressed=await gray('Banner-harvest');assert.ok(pressed.length&&pressed.every(Boolean));await shot('banner-pressed');
 await page.mouse.move(first.x,first.y-175,{steps:10});await page.mouse.up();await page.waitForTimeout(300);
 assert.ok((await gray('Banner-harvest')).every(v=>!v));assert.equal(await pos('TownVisit-garden'),null);
 const scroll=await offset();assert.ok(scroll.y>0&&scroll.y<=scroll.max+1);await shot('book-bottom');
 await tap('OpenSettings');await find('SettingsModal');
 const toggleValue=name=>page.evaluate(async name=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Sprite).find(s=>s.node.name==='SwitchState'&&s.node.parent.name===name).spriteFrame.uuid;},name);
 for(const name of ['MusicToggle','SoundToggle']){const initial=await toggleValue(name);await tap(name);await page.waitForTimeout(100);assert.notEqual(await toggleValue(name),initial);await tap(name);assert.equal(await toggleValue(name),initial);}
 await shot('settings-modal');await page.mouse.move(...await find('SettingsClose'));await page.mouse.down();await page.waitForTimeout(90);
 assert.ok((await gray('SettingsClose')).every(Boolean));assert.equal((await gray('SettingsCard'))[0],false);
 await page.mouse.up();await find('BannerViewport');
 const points=await Promise.all(['OpenSettings','HomeReturn','ChestnutEnergy'].map(pos));
 assert.ok(points[0].x+points[0].w/2<points[1].x-points[1].w/2,'齿轮与返回的点击范围不相交');
 await tap('HomeReturn');await find('TownMap');await bulletin();
 assert.ok(Math.abs((await offset()).y-scroll.y)<4,'回到差事牌保留上次阅读位置');
 const energyPoint=await find('ChestnutEnergy');
 for(const key of ['jigsaw','restaurant','packing','harvest','bubble']){
  if(!await pos('BannerViewport'))await bulletin();
  const station=stations[key];await venue(key);await shot('venue-'+key);await select(key);
  assert.deepEqual(await find('ChestnutEnergy'),energyPoint);await shot(key==='jigsaw'?'jigsaw-select':key+'-levels');
  const before=await readEnergy();
  if(key==='restaurant'){
   const trophies=()=>page.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Sprite).filter(s=>s.node.name==='PerfectTrophy'&&s.node.activeInHierarchy).map(s=>[s.node.parent.parent.name,s.grayscale]);});
   assert.equal((await trophies()).length,10);
   await tap('TrophyTarget');await find('FeedbackNotice');assert.match((await captions('FeedbackNotice')).join(''),/最优通关获得/);await shot('trophy-feedback');
   await tap('NextPage');await find('Level-11');await tap('PreviousPage');await find('Level-1');
   await tap('Level-1');await find('GuideTarget');await completeBreakfast();await tap('Dialog-返回');await find(station.selector);
   assert.deepEqual((await trophies())[0],['Level-1',false]);assert.equal(await readEnergy(),before);
  }else{
   if(key==='packing'){await tap('LevelSection');await find('Level-12');await tap('LevelSection');await find('Level-1');}
   await tap('Level-1');
   const ready={jigsaw:'BoardInput',packing:'PackingLevels',harvest:'BackToMaps',bubble:'SwapFood'}[key];await find(ready);
   assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('kitchen-energy-v1')).attempt));
   await tap({jigsaw:'back',packing:'PackingLevels',harvest:'BackToMaps',bubble:'BubbleBack'}[key]);await find(station.selector);
   assert.equal(await readEnergy(),before-1);
  }
  await tap('SelectBack');await returned(key);await leavePlace();routes.push({key,via:'街坊差事',place:station.place,selector:station.selector,roundtrip:true,energyBefore:before,energyAfter:await readEnergy()});
 }
 await tap('OutingReturn');await find('HomeOuting');assert.deepEqual(errors,[]);
 await writeFile(out+'/routes.json',JSON.stringify({fixture:storage,canvas:[390,844],jobs:top.banners,geometry:points,scroll,homeDirections:4,menuSettings:true,perfectBreakfast:true,routes,errors},null,2)+'\n');
 console.log('差事牌五个岗位、按压/滚动、设置/返回、实玩早餐奖杯、体力扣除和往返地点通过');
}finally{await browser.close();}
