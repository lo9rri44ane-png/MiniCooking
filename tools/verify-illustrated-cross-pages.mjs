import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {townJourney,stations,careerSave,beforeServiceSave} from './verify-station-journey.mjs';

const town=process.argv.includes('--town'),bubbleOnly=process.argv.includes('--bubble');
const storage=process.env.FIRST_WEEK_VISUAL_STORAGE??(town?beforeServiceSave:careerSave);
const folder='art/illustrated-ui/verification/cross-pages';await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
const context=await browser.newContext({viewport:{width:950,height:1430},storageState:storage});
const page=await context.newPage(),results=[],errors=[],routes=[];
page.on('pageerror',e=>errors.push(e.stack??e.message));
page.on('console',msg=>{if(msg.type()==='error'&&!/favicon|ERR_ABORTED/.test(msg.text()))errors.push(msg.text().slice(0,300));});
try{
 const {pos,find,tap:click,frame,captions,boot,bulletin,venue,select,returned,leavePlace,completeBreakfast}=townJourney(page);
 await boot();
 async function shot(name,root){
  await find(root);await page.waitForTimeout(380);
  const metrics=await page.evaluate(async root=>{
   const c=await System.import('cc'),scene=c.director.getScene(),screen=document.querySelector('#GameCanvas'),cam=scene.getComponentInChildren(c.Canvas).cameraComponent;
   const all=scene.getComponentsInChildren(c.UITransform),scope=all.find(t=>t.node.name===root&&t.node.activeInHierarchy).node;
   const rounded=n=>Math.round(n*10)/10;
   const extent=(t,x1,y1,x2,y2)=>{
    const points=[[x1,y1],[x1,y2],[x2,y1],[x2,y2]].map(([x,y])=>cam.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3(x,y))));
    return [Math.min(...points.map(p=>p.x)),Math.min(...points.map(p=>p.y)),Math.max(...points.map(p=>p.x)),Math.max(...points.map(p=>p.y))].map(rounded);
   };
   const bounds=n=>{const t=n.getComponent(c.UITransform),x=-t.anchorX*t.width,y=-t.anchorY*t.height;return extent(t,x,y,x+t.width,y+t.height);};
   const ctx=document.createElement('canvas').getContext('2d');
   function glyph(l){
    const t=l.node.getComponent(c.UITransform),s=l.actualFontSize>0?l.actualFontSize:l.fontSize;
    ctx.font=(l.isBold?'bold ':'')+s+'px "'+(l.fontFamily||'Arial')+'"';
    const rows=l.string.split('\n'),width=Math.max(...rows.map(line=>ctx.measureText(line).width));
    if(rows.length!==1||l.enableWrapText&&width>t.width+1)return null;
    const align=l.horizontalAlign,x=-t.anchorX*t.width+(align===c.Label.HorizontalAlign.RIGHT?t.width-width:align===c.Label.HorizontalAlign.CENTER?(t.width-width)/2:0);
    return extent(t,x,-s*.48,x+width,s*.48);
   }
   const labels=scope.getComponentsInChildren(c.Label).filter(l=>l.enabledInHierarchy&&l.node.activeInHierarchy&&l.string);
   const buttons=scope.getComponentsInChildren(c.Button).filter(b=>b.enabledInHierarchy&&b.node.activeInHierarchy);
   const stretched=scope.getComponentsInChildren(c.Sprite).filter(s=>s.enabledInHierarchy&&s.node.activeInHierarchy&&s.spriteFrame&&s.type===c.Sprite.Type.SIMPLE).flatMap(s=>{
    const t=s.node.getComponent(c.UITransform),size=s.spriteFrame.originalSize,scale=s.node.worldScale,ratio=Math.abs(scale.x/scale.y)*t.width/t.height*size.height/size.width;
    return Number.isFinite(ratio)&&t.width>55&&t.height>36&&(ratio<.84||ratio>1.19)?[[s.node.name,rounded(ratio)]]:[];
   });
   const surfaces=scope.getComponentsInChildren(c.UITransform).filter(t=>t.node.activeInHierarchy&&
    (['LevelSection','SelectTitle','CollectionTitle','ChoiceArt','SettingsCard','EnergySheet','ScreenShade','DialogSurface','KitchenSign','MagicPrompt'].includes(t.node.name)||/^(Dish|Seed)-[0-2]$/.test(t.node.name)));
   const frames=surfaces.map(t=>({id:t.node.name,box:bounds(t.node),captions:t.node.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy&&l.node.parent===t.node).map(l=>({text:l.string,box:bounds(l.node),ink:glyph(l)}))}));
   const textOverFace=[];
   const check=(id,face,ink,text)=>{if(!ink)return;const overflow=[face[0]-ink[0],face[1]-ink[1],ink[2]-face[2],ink[3]-face[3]].map(rounded);if(Math.max(...overflow)>2.5)textOverFace.push({id,text,overflow});};
   for(const f of frames)for(const l of f.captions)check(f.id,f.box,l.ink,l.text);
   const buttonData=buttons.map(b=>{
    const node=b.node,face=node.getChildByName('ButtonFace'),label=node.getChildByName('Label'),l=label?.getComponent(c.Label);
    if(face&&l)check(node.name,bounds(face),glyph(l),l.string);
    const mark=node.getChildByName('SelectedDish')??node.getChildByName('SelectedSeed');
    return {id:node.name,box:bounds(node),...(mark?{selected:mark.activeInHierarchy,mark:bounds(mark)}:{}),...(face&&label?{face:bounds(face),captionVisible:label.activeInHierarchy&&label.getSiblingIndex()>face.getSiblingIndex()}: {})};
   });
   const optionSizes={};
   for(const prefix of ['Dish-','Seed-']){
    const members=buttonData.filter(b=>b.id.startsWith(prefix));
    if(members.length)optionSizes[prefix.slice(0,-1)]=members.map(({id,box,selected,mark})=>({id,width:rounded(box[2]-box[0]),height:rounded(box[3]-box[1]),selected:!!selected,...(mark?{mark}: {})}));
   }
   return {canvas:[screen.width,screen.height],buttons:buttonData,frames,text:labels.map(l=>l.string).slice(0,100),textOverFace,optionSizes,aspectCandidates:stretched.slice(0,40)};
  },root);
  const capture=bubbleOnly?name+'-independent':name;
  const rect=await page.locator('#GameCanvas').boundingBox();
  assert.ok(Math.abs(rect.width-metrics.canvas[0])<1&&Math.abs(rect.height-metrics.canvas[1])<1,'在实际像素比例下采集画布');
  // Odd-width canvases sit on a half CSS pixel in the preview. Use an integer clip to avoid including the editor margin.
  await page.screenshot({path:folder+'/'+capture+'.jpg',type:'jpeg',quality:92,clip:{x:Math.round(rect.x),y:Math.round(rect.y),width:metrics.canvas[0],height:metrics.canvas[1]}});
  results.push({name:capture,...metrics});
  if(/^(jigsaw-result|bubble-pause)(-|$)/.test(name)){
   const sheets=metrics.frames.filter(surface=>surface.id==='ChoiceArt');
   assert.equal(sheets.length,1,'每次只应画一张结算纸');
   const selected=metrics.buttons.filter(button=>button.id.startsWith('Action-'));
   assert.ok(selected.length>=3&&selected.every(button=>button.captionVisible),'每个结算或暂停操作都应在按钮面上显示文字');
  }
 }
 async function variants(name,root,long=true,tablet=false){
  await shot(name,root);
  if(long){await frame(393,852);await shot(name+'-long',root);}
  if(tablet){await frame(820,1050);await shot(name+'-tablet',root);}
  if(long||tablet)await frame(720,1280);
 }
 async function fromBulletin(key,capture=true){
  await bulletin();await venue(key);await select(key);
  if(capture)await shot('select-'+key,stations[key].selector);
 }
 async function finish(key,fromSelector=true){
  if(fromSelector){await find(stations[key].selector);await click('SelectBack');}
  await returned(key);await leavePlace();
  routes.push({work:key,title:stations[key].title,place:stations[key].place,enteredBoard:true,returned:true});
 }
 async function checkBubble(){
  await fromBulletin('bubble');await click('Level-1');await find('SwapFood');
  await variants('bubble-board','BubblePlay',true,true);
  await click('Pause');await find('Action-继续开工');await variants('bubble-pause','ChoicePanel');
  await click('Action-继续开工');await find('BubbleBack');
  await click('Pause');await click('Action-回到钓场');await finish('bubble',false);
 }
 if(town){
  await click('HomeOuting');await variants('town-map','TownMap',true,true);
  const picked=(group,index)=>assert.deepEqual(results.at(-1).optionSizes[group].filter(o=>o.selected).map(o=>o.id),[group+'-'+index]);
  for(const [place,ready] of [['garden','GardenAction'],['fishing','FishingAction'],['market','MarketGrade'],['night','Station-restaurant']]){
   await click('TownSign-'+place);await find(ready);await variants('town-'+place,'TownVisit-'+place,true,place==='fishing');
   if(place==='garden'){
    picked('Seed',0);await click('Seed-1');await shot('town-garden-corn','TownVisit-garden');picked('Seed',1);
    await click('Seed-2');await shot('town-garden-berry','TownVisit-garden');picked('Seed',2);
   }
   if(place==='night'){
    await find('ServeNightMeal');picked('Dish',0);
    await click('Dish-1');await shot('town-night-rice','TownVisit-night');picked('Dish',1);assert.ok((await captions('NightService')).some(s=>s.endsWith('菜园青菜 ×1')));
    await click('Dish-2');await shot('town-night-fish','TownVisit-night');picked('Dish',2);assert.ok((await captions('NightService')).some(s=>s.endsWith('河鲜 ×1')));
    await click('Dish-0');await click('ServeNightMeal');await find('FinishDinner');if(await pos('ReceiptDone'))await click('ReceiptDone');
    await find('ServedMeal');await shot('town-night-served','TownVisit-night');
   }
   await leavePlace();
  }
  await click('OutingReturn');await find('HomeStart');
 }else if(bubbleOnly){await checkBubble();}
 else{
  await click('OpenSettings');await variants('settings','SettingsModal',true,true);await click('SettingsClose');
  await click('ChestnutEnergy');await find('EnergyClose');await shot('energy-full','EnergyDialog');await click('EnergyClose');
  await bulletin();await variants('games-menu','DemoSelect',true,true);
  await click('OpenSettings');await find('SettingsClose');await click('SettingsClose');await find('BannerViewport');
  await click('HomeReturn');await find('TownBulletin');
  const pair=results.find(r=>r.name==='games-menu');pair.menuSettingsReachable=true;pair.menuReturnToMap=true;
  await fromBulletin('jigsaw',false);await variants('select-jigsaw','JigsawSelect',true,true);
  await click('Level-1');await find('BoardInput');await variants('jigsaw-board','JigsawPage',true,true);
  await click('Tool-wand');await shot('jigsaw-wand','MagicSelection');await click('SelectGoal-0');
  await page.waitForTimeout(1700);await click('Tool-wand');await click('SelectGoal-1');await find('Action-回到集市');
  await variants('jigsaw-result','ChoicePanel',true,true);await click('Action-回到集市');await finish('jigsaw',false);
  await fromBulletin('jigsaw',false);
  const marked=await page.evaluate(async()=>{const c=await System.import('cc'),cards=c.director.getScene().getComponentsInChildren(c.Button);return cards.filter(b=>b.node.activeInHierarchy&&b.node.name.startsWith('Level-')&&b.node.getChildByName('Status')).map(b=>b.node.name);});
  assert.deepEqual(marked,['Level-1'],'重进后只点亮实际修好的第一幅');pair.repairMarks=marked;
  await click('Level-1');await find('BoardInput');await click('back');await find('JigsawSelect');
  await click('ChestnutEnergy');await find('RewardButton');await variants('energy-reward','EnergyDialog',true,true);
  assert.ok((await captions('EnergyDialog')).includes('9/10'),'一次通关和一次提前退出后还剩九格体力');
  await click('RewardButton');await find('FeedbackNotice');
  const feedback=await captions('FeedbackNotice');assert.match(feedback.join(''),/测试版免广告.*已领取板栗/);
  await shot('reward-response','EnergyDialog');assert.ok(results.at(-1).text.includes('10/10'));results.at(-1).feedback=feedback;
  await click('EnergyClose');await finish('jigsaw');
  await checkBubble();
  await fromBulletin('packing');
  await click('LevelSection');await find('Level-12');await shot('select-packing-more',stations.packing.selector);
  assert.match((await captions('LevelSection')).join(''),/满盘借盒/);
  await click('LevelSection');await find('Level-1');assert.match((await captions('LevelSection')).join(''),/装盘出餐/);
  await click('Level-1');await find('PackingLevels');await find('Demo2OrderCard-0');
  await variants('packing-board',stations.packing.board,true);
  await click('PackingLevels');await finish('packing');
  await fromBulletin('harvest');await click('Level-1');await find('BackToMaps');
  await variants('harvest-board',stations.harvest.board,true,true);await click('BackToMaps');await finish('harvest');
  await fromBulletin('restaurant');await click('Level-1');await find('GuideTarget');
  await variants('restaurant-board',stations.restaurant.board,true);await completeBreakfast();await variants('restaurant-result','RestaurantDialog',true);
  await click('Dialog-返回');await finish('restaurant');
  await click('OutingReturn');await find('HomeStart');
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(results.flatMap(s=>s.textOverFace.map(issue=>[s.name,issue])),[],'实际标题和操作文字应落在各自的插画内');
 for(const s of results)for(const [group,members] of Object.entries(s.optionSizes)){
  assert.equal(members.length,3,s.name+' '+group);
  assert.ok(members.every(m=>Math.abs(m.width-members[0].width)<=1&&Math.abs(m.height-members[0].height)<=1),s.name+' 同类选择牌应同宽同高 '+JSON.stringify(members));
 }
 assert.equal(new Set(results.map(r=>r.name)).size,results.length,'每份截图对应唯一的一次测量');
}finally{
 await writeFile(folder+'/'+(town?'town':bubbleOnly?'bubble':'games')+'-metrics.json',JSON.stringify({fixture:storage,routes,results,errors},null,2)+'\n');
 await browser.close();
}
