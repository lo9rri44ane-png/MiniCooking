import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {bagRoute,beltRoute,patterns} from './verify-grow-cook-campaign.mjs';
import {newWeek,weekAction} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {initial} from '../assets/scripts/features/merge/MergeRules.ts';
import {CAMPAIGN_LEVELS} from '../assets/scripts/features/kitchen/CampaignData.ts';
import {guideFor} from '../assets/scripts/features/kitchen/TutorialFlow.ts';

const mode=process.argv[2]??'bag';
const stageArg=process.argv.find(value=>value.startsWith('--stage='));
const stageId=stageArg?Number(stageArg.slice(8)):mode==='street'?81:1;
const stage=CAMPAIGN_LEVELS.find(stage=>stage.id===stageId);
if(stageArg)assert.ok(stage&&['cook','street'].includes(mode)&&(mode==='street')===(stageId>80));
const output=stageArg?'docs/verification/restaurant-components':'art/illustrated-ui/verification/restaurant-harvest';
const prefix=stageArg?String(stageId):mode;
const visualsOnly=process.argv.includes('--visuals');
assert.ok(['bag','belt','cook','street'].includes(mode));
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const page=await browser.newPage({viewport:mode==='street'?{width:768,height:1024}:stageArg?{width:720,height:1280}:{width:390,height:844}}),errors=[];
 const nativeResponses=new Map(),responseChecks=[];
 if(mode==='cook'||mode==='street')page.on('response',response=>{
  if(!/image\/png/.test(response.headers()['content-type']||'')&&!/\.png(?:$|[?#])/.test(response.url()))return;
  responseChecks.push(response.body().then(bytes=>{nativeResponses.set(createHash('sha256').update(bytes).digest('hex'),response.url());}).catch(()=>{}));
 });
 page.on('pageerror',e=>errors.push(e.message));
 const first=weekAction(newWeek(),10,1,10,'story',0),save={...initial(Date.now()),week:first.week,peanuts:first.peanuts};
 const guides=CAMPAIGN_LEVELS.slice(0,stageId).flatMap(level=>level.introductions.map(id=>guideFor(id,level).id));
 await page.addInitScript(({save,stageId,guides})=>{
  if(localStorage.getItem('minicooking.merge.v1'))return;
  localStorage.setItem('minicooking.merge.v1',JSON.stringify(save));
  // Capture a replay from an ordinary unlocked save. The tested level starts with no score.
  const results=Object.fromEntries(Array.from({length:stageId-1},(_,i)=>[i+1,{best:99}]));
  localStorage.setItem('kitchen-campaign-v1',JSON.stringify({version:1,guides:[...new Set(guides)],debugAll:false,results}));
 },{save,stageId,guides});
 // Creator's desktop toolbar otherwise opens a 720 px simulated device inside the smaller browser window.
 await page.route('**/?autoReload=false',async route=>{
  const response=await route.fetch(),html=await response.text();
  const updated=html.replace(/(id="view-select"[^>]*\bvalue=")[^"]+/, '$1WebpageFullScreen');
  assert.ok(updated.includes('value="WebpageFullScreen"'));
  await route.fulfill({response,body:updated});
 });
 await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.System);
 await page.evaluate(async()=>{window.cookGrowCC=await System.import('cc');});
 await page.waitForFunction(()=>window.cookGrowCC.director?.getScene()?.getComponentsInChildren(window.cookGrowCC.UITransform).some(t=>t.node.activeInHierarchy&&t.node.name==='HomeClock'),undefined,{timeout:60000});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 const before=await read();
 async function route(key){await page.evaluate(key=>{const c=window.cookGrowCC,app=c.director.getScene().getChildByName('Canvas').components.find(v=>v.ui&&v.packs);return app.ui.go(key);},key);}
 function active(name){return page.waitForFunction(name=>{const c=window.cookGrowCC;return c.director.getScene().getComponentsInChildren(c.UITransform).some(t=>t.node.name===name&&t.node.activeInHierarchy);},name,{timeout:120000,polling:120});}
 async function click(name){
  await active(name);
  const point=await page.evaluate(name=>{
   const c=window.cookGrowCC,scene=c.director.getScene(),t=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
   const s=scene.getComponentInChildren(c.Canvas).cameraComponent.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3()));
   const cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();return [r.x+s.x*r.width/cv.width,r.y+(cv.height-s.y)*r.height/cv.height];
  },name);
  await page.mouse.click(...point);
 }
 async function portrait(key){await page.waitForTimeout(350);await page.screenshot({path:output+'/'+key+'.png'});}
 async function faceSample(name){return page.evaluate(name=>{
  const c=window.cookGrowCC,n=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy).node;
  const sprites=n.getComponentsInChildren(c.Sprite).filter(s=>s.spriteFrame&&s.node.activeInHierarchy);
  return sprites.map(s=>{const size=s.spriteFrame.originalSize,t=s.node.getComponent(c.UITransform),scale=s.node.worldScale;
   return {node:s.node.name,frame:s.spriteFrame.name,fitted:[t.width,t.height],source:[size.width,size.height],relativeAspect:(t.width*Math.abs(scale.x)/t.height/Math.abs(scale.y))/(size.width/size.height)};});
 },name);}
 const surfaces={};
 async function coverage(name){
  const bounds=await page.evaluate(name=>{
   const c=window.cookGrowCC,scene=c.director.getScene(),cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas');
   const t=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
   const {width:w,height:h,anchorPoint:a}=t;
   const corners=[[-a.x*w,-a.y*h],[(1-a.x)*w,(1-a.y)*h]].map(([x,y])=>cam.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3(x,y,0))));
   return {left:corners[0].x,bottom:corners[0].y,right:corners[1].x,top:corners[1].y,canvas:[cv.width,cv.height]};
  },name);
  assert.ok(bounds.left<=1&&bounds.bottom<=1&&bounds.right>=bounds.canvas[0]-1&&bounds.top>=bounds.canvas[1]-1,name+' '+JSON.stringify(bounds));
  surfaces[name]=bounds;
 }
 let samples=[];const measured={};
 if(mode==='cook'||mode==='street'){
  await route('kitchen-select');await active('CampaignSelect');
  if(mode==='street')await click('LevelSection');
  else for(let index=0;index<Math.floor((stageId-1)/10);index++){
   await click('NextPage');await active('Level-'+((index+1)*10+1));
  }
  const tile='Level-'+stageId;await active(tile);
  await portrait(prefix+'-select');await coverage('PrintBackground');samples.push(...await faceSample('SelectBack'),...await faceSample(tile));
  await click(tile);try{await active('KitchenGame');}catch(e){const snapshot=await page.evaluate(()=>{const c=window.cookGrowCC,scene=c.director.getScene();return scene.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string).slice(-25);});throw Error('Actual level selection failed: '+snapshot.join(' | ')+' / '+errors.join(' | '),{cause:e});}await page.waitForTimeout(3000);
  await active('RestaurantSurround');
  await active('StepsRemaining');await active('OrderBubble-0');await portrait(prefix+'-round');await coverage('RestaurantSurround');samples.push(...await faceSample('Action-菜单'));
  const painted=await page.evaluate(()=>{
   const c=window.cookGrowCC,scene=c.director.getScene(),list=scene.getComponentsInChildren(c.UITransform),results=[];
   for(const [node,clip] of [['ChefBody','hamster/idle_empty'],['CustomerActor-0','customers/dog/idle'],['CustomerActor-1','customers/rabbit/idle'],['CustomerActor-2','customers/bear/idle']]){
    const actor=list.find(t=>t.node.activeInHierarchy&&t.node.name===node);if(!actor)continue;
    const frame=actor.node.getChildByName('序列帧美术')?.getComponent(c.Sprite)?.spriteFrame;if(!frame)throw Error('Missing rendered frame: '+node);
    let key='';
    for(let i=0;i<12;i++){const candidate=clip+'/frame_'+String(i).padStart(2,'0');if(c.resources.get('art/latest/characters/'+candidate+'/spriteFrame',c.SpriteFrame)===frame){key=candidate;break;}}
    if(!key)throw Error('Incorrect visible actor or clip: '+node+' '+frame.name+' '+frame.uuid);
    results.push({node,frame:key,uuid:frame.uuid});
   }
   return results;
  });
  assert.equal(painted.length,Math.min(3,stage.customers.length)+1);await Promise.all(responseChecks);
  for(const actor of painted){
   const source='assets/resources/art/latest/characters/'+actor.frame+'.png';
   const [bytes,metadata]=await Promise.all([readFile(source),readFile(source+'.meta','utf8')]);
   assert.equal(actor.uuid.split('@')[0],JSON.parse(metadata).uuid);
   actor.sha256=createHash('sha256').update(bytes).digest('hex');
   assert.ok(nativeResponses.has(actor.sha256),'Preview did not deliver the current authored PNG for '+actor.frame+' (received '+nativeResponses.size+' distinct images; '+[...nativeResponses.values()].slice(-2).join(' ')+')');
  }
  measured.renderedActors=painted;
  if(stageArg){
   const counter=await page.evaluate(()=>{
    const c=window.cookGrowCC,scene=c.director.getScene(),card=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='StepsCounter'&&t.node.activeInHierarchy);
    return {width:card.width,height:card.height,children:card.node.children.map(n=>{const t=n.getComponent(c.UITransform);return {name:n.name,x:n.position.x,y:n.position.y,w:t.width,h:t.height};})};
   });
   for(const child of counter.children){assert.ok(Math.abs(child.x)+child.w/2<counter.width/2&&Math.abs(child.y)+child.h/2<counter.height/2,JSON.stringify(child));}
   measured.counter=counter;
   for(const key of ['StepsCounter','OrderBubble-0','BagSlot','Action-撤回一步 ·试用','Action-加班 +3步 ·试用']){
    await active(key);samples.push(...await faceSample(key));
   }
   measured.foodInk=await page.evaluate(()=>{
    const c=window.cookGrowCC,scene=c.director.getScene();
    return scene.getComponentsInChildren(c.Sprite).filter(s=>s.node.activeInHierarchy&&s.node.name==='ArtVisual'&&s.node.parent?.name==='FoodArt').map(s=>{
     const cell=s.node.parent.getComponent(c.UITransform),draw=s.node.getComponent(c.UITransform),frame=s.spriteFrame;
     return {frame:frame.name,ratio:Math.max(draw.width*frame.rect.width/frame.originalSize.width/cell.width,draw.height*frame.rect.height/frame.originalSize.height/cell.height)};
    });
   });
   assert.ok(measured.foodInk.length>0);
   for(const icon of measured.foodInk)assert.ok(Math.abs(icon.ratio-.88)<.0001,JSON.stringify(icon));
  }
  if((mode==='cook'||stageArg)&&!visualsOnly){
   const origin=await page.evaluate(()=>{const c=window.cookGrowCC,scene=c.director.getScene(),board=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Board'&&t.node.activeInHierarchy),s=scene.getComponentInChildren(c.Canvas).cameraComponent.worldToScreen(board.convertToWorldSpaceAR(new c.Vec3()));const cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();return [r.x+s.x*r.width/cv.width,r.y+(cv.height-s.y)*r.height/cv.height];});
   await page.waitForTimeout(1500);
   const processing=active('CookingProgressFill').then(async()=>{
    const track=await faceSample('CookingProgressTrack'),fill=await faceSample('CookingProgressFill');
    assert.equal(track.length,1);assert.equal(fill.length,1);
    assert.deepEqual(track[0].fitted,fill[0].fitted);assert.deepEqual(track[0].source,fill[0].source);
    measured.processing={track:track[0],fill:fill[0]};await page.screenshot({path:output+'/'+prefix+'-working.png'});return true;
   }).catch(e=>{measured.processingError=e.message;return false;});
   const direction={left:[-60,0],right:[60,0],up:[0,-60],down:[0,60]};
   for(const [index,step] of stage.solution.entries()){
    const [dx,dy]=direction[step];await page.mouse.move(...origin);await page.mouse.down();await page.mouse.move(origin[0]+dx,origin[1]+dy,{steps:5});await page.mouse.up();
    const previous=stage.budget-index;
    async function waitForStep(timeout){
     return page.waitForFunction(expected=>{const c=window.cookGrowCC;return c.director.getScene().getComponentsInChildren(c.Label).some(l=>l.node.name==='StepsRemaining'&&l.string===String(expected));},previous-1,{timeout,polling:80});
    }
    try{
     // A new guest may reach the counter just after a step settles and start another cooking
     // presentation. Retry the same player gesture only while the visible step count is unchanged.
     try{await waitForStep(8000);}
     catch{
      await page.evaluate(({previous,origin,dx,dy})=>{
       const c=window.cookGrowCC,s=c.director.getScene(),remaining=s.getComponentsInChildren(c.Label).find(l=>l.node.name==='StepsRemaining'&&l.node.activeInHierarchy);
       if(remaining?.string!==String(previous))return;
       const cv=document.querySelector('#GameCanvas');
       for(const [name,x,y] of [['mousedown',...origin],['mousemove',origin[0]+dx,origin[1]+dy],['mouseup',origin[0]+dx,origin[1]+dy]]){
        cv.dispatchEvent(new MouseEvent(name,{button:0,buttons:name==='mouseup'?0:1,bubbles:true,clientX:x,clientY:y}));
       }
      },{previous,origin,dx,dy});
      await waitForStep(22000);
     }
    }
    catch(e){throw Error('Stage '+stageId+' move '+(index+1)+' '+step+' failed: '+await page.evaluate(()=>{const c=window.cookGrowCC;return c.director.getScene().getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string).join(' | ');}),{cause:e});}
    await page.waitForTimeout(120);
   }
   assert.ok(await processing,measured.processingError);
   await page.waitForFunction(id=>JSON.parse(localStorage.getItem('minicooking.merge.v1')).week.life?.games?.cook?.includes(String(id)),stageId,{timeout:30000});
   await active('ResultHamster');
   await active('ResultPractice');
   measured.score=await page.evaluate(id=>JSON.parse(localStorage.getItem('kitchen-campaign-v1')).results[id],stageId);
   assert.equal(measured.score.bestUnassisted,stage.solution.length);
   await page.waitForTimeout(500);await portrait(prefix+'-reward');
  }
 }else{
  await route('harvest');await active('HarvestSelect');
  if(mode==='bag')await click('LevelSection');
  await page.waitForTimeout(250);await portrait(mode+'-select');await coverage('PrintBackground');samples.push(...await faceSample('SelectBack'),...await faceSample('Level-1'));
  await click('Level-1');await active('GardenBed');await portrait(mode+'-round');
  samples.push(...await faceSample('BackToMaps'));
  if(!visualsOnly){
  const belt=mode==='belt',sample=(await patterns(belt))[0],proof=(belt?beltRoute:bagRoute)(sample);
  // Feed ordinary DOM drag events to the running game at its actual update rate. Rendering and jar seals advance naturally.
  const stroke=async()=>page.evaluate(async({belt,points,speed})=>{
   const c=window.cookGrowCC,scene=c.director.getScene(),page=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HarvestPage'&&t.node.activeInHierarchy);
   const bed=page.node.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='GardenBed');
   const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();
   let from=belt?[200,8]:[-296,-206];
   const frame=()=>new Promise(ok=>requestAnimationFrame(ok));
   const actor=page.node.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Gatherer').node;
   let inputInfo={};const fieldTouch=page.node.getChildByName('FieldTouch');
   fieldTouch.on(c.Node.EventType.TOUCH_MOVE,e=>{const loc=e.getLocation(),world=cam.screenToWorld(new c.Vec3(loc.x,loc.y,0)),local=bed.convertToNodeSpaceAR(world);inputInfo={raw:[loc.x,loc.y],local:[local.x,local.y],screenSize:[c.screen.windowSize.width,c.screen.windowSize.height]};});
   function send(type,p){const s=cam.worldToScreen(bed.convertToWorldSpaceAR(new c.Vec3(p[0],p[1])));
    cv.dispatchEvent(new MouseEvent(type,{bubbles:true,button:0,buttons:type==='mouseup'?0:1,clientX:r.x+s.x*r.width/cv.width,clientY:r.y+(cv.height-s.y)*r.height/cv.height}));}
   send('mousedown',from);
   for(const [i,to] of points.entries()){
    const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy);
    if(belt){let distance=0;while(distance<length){await frame();distance=Math.min(length,distance+speed*Math.min(.04,c.director.getDeltaTime()));send('mousemove',[from[0]+dx*distance/length,from[1]+dy*distance/length]);}}
    else{send('mousemove',to);await frame();if(i<12&&Math.hypot(actor.position.x-to[0],actor.position.y-16-to[1])>5){const sp=cam.worldToScreen(bed.convertToWorldSpaceAR(new c.Vec3(...to,0)));throw Error('pointer '+i+' intended '+to+' reached '+[actor.position.x,actor.position.y-16]+' screen '+[sp.x,sp.y]+' '+JSON.stringify(inputInfo)+' canvas '+JSON.stringify([r.x,r.y,r.width,r.height,cv.width,cv.height]));}}
    from=to;
   }
   send('mouseup',from);await frame();await frame();
   return page.node.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string);
  },{belt,points:proof.points,speed:proof.summary.speed??0});
  const labels=await stroke(),progress=labels.find(s=>s.startsWith('已收'));console.log(mode,labels.slice(-15));
  assert.equal(progress,'已收 '+proof.summary.plants+' / '+proof.summary.plants);
  const key=mode+':1';
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem('minicooking.merge.v1')).week.life?.games?.grow?.includes(key),key,{timeout:45000});
  await portrait(mode+'-reward');await click('Action-选择粮田');await active('HarvestSelect');
  const marked=await page.evaluate(()=>{const c=window.cookGrowCC,n=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Level-1'&&t.node.activeInHierarchy).node;return !!n.getChildByName('Status');});assert.ok(marked);
  if(!belt){const first=await read();await click('Level-1');await active('GardenBed');await stroke();await active('Action-选择粮田');const repeated=await read();assert.equal(repeated.peanuts,first.peanuts);assert.deepEqual(repeated.week.life,first.week.life);}
  }
 }
 const after=await read();if((mode!=='street'||stageArg)&&!visualsOnly)assert.equal(after.peanuts-before.peanuts,2);
 for(const s of samples)assert.ok(Math.abs(s.relativeAspect-1)<.01,JSON.stringify(s));
 await page.reload({waitUntil:'domcontentloaded'});assert.deepEqual((await read()).week.life,after.week.life);
 assert.deepEqual(errors,[]);
 const result={mode,...(stageArg?{stage:stageId,budget:stage.budget}:{}),viewport:page.viewportSize(),beforePeanuts:before.peanuts,afterPeanuts:after.peanuts,practice:after.week.life??null,controls:samples,surfaces,...measured,pageErrors:errors};
 await writeFile(output+'/'+prefix+(visualsOnly?'-visual':'')+'.json',JSON.stringify(result,null,2)+'\n');console.log(prefix+' preview passed',result.afterPeanuts);
}finally{await browser.close();}
