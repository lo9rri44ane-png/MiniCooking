import {finishOpening} from './verify-opening.mjs';
import {phoneViewport} from './verify-workstation-device.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out=process.env.MERGE_PROOF_DIR??'docs/verification/merge';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try {
 const context=await browser.newContext({viewport:{width:760,height:1330}});
 const p=await context.newPage(),errors=[],engine=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error')engine.push(e.text());});
 await p.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 async function find(name){
  const deadline=Date.now()+180000;
  while(Date.now()<deadline){
   const point=await p.evaluate(async name=>{
    if(!window.System)return null;
    const c=await System.import('cc'),scene=c.director?.getScene(),tr=scene?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
    if(!tr)return null;
    const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect(),w=cam.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3()));
    return [r.x+w.x*r.width/cv.width,r.y+(cv.height-w.y)*r.height/cv.height];
   },name);
   if(point)return point;await p.waitForTimeout(120);
  }
  const visible=await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene()?.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)??[];});
  await p.locator('#GameCanvas').screenshot({path:out+'/blocked.png'});
  throw Error('Missing '+name+' '+JSON.stringify({visible,errors,engine}));
 }
 const click=async n=>p.mouse.click(...await find(n));
 const twice=async n=>p.mouse.dblclick(...await find(n),{delay:50});
 const drag=async (a,b)=>{await p.mouse.move(...await find('Cell-'+a));await p.mouse.down();await p.mouse.move(...await find('Cell-'+b),{steps:8});await p.mouse.up();};
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 const labels=name=>p.evaluate(async name=>{
  const c=await System.import('cc'),tr=c.director.getScene().getComponentsInChildren(c.UITransform)
   .find(t=>t.node.name===name&&t.node.activeInHierarchy);
  return tr?.node.getComponentsInChildren(c.Label).map(l=>l.string)??[];
 },name);
 const resume=async()=>{await p.reload({waitUntil:'domcontentloaded'});await find('HomeStart');await phoneViewport(p);await click('HomeStart');await find('Cell-55');};
 async function waitScreen(predicate){
  const deadline=Date.now()+30000;
  while(Date.now()<deadline){if(await p.evaluate(predicate))return;await p.waitForTimeout(100);}
  throw Error('等待画面稳定超时');
 }
 const snap=async name=>{
  await waitScreen(async()=>{const c=await System.import('cc'),scene=c.director.getScene();
   return !scene.getComponentsInChildren(c.Label).some(l=>l.node.activeInHierarchy&&(/^(新发现|解冻合成) ·/.test(l.string)||l.string==='工具已就绪'))
    &&!scene.getComponentsInChildren(c.UITransform).some(t=>t.node.name==='FeedbackNotice'&&t.node.activeInHierarchy);});
  await p.waitForTimeout(350);
  if(process.env.WORKSTATION_PHONE){await p.locator('#GameCanvas').screenshot({path:out+'/'+name+'.png'});return;}
  const center=await find('MergePage'),a=await find('Cell-0'),b=await find('Cell-6');
  const scale=(b[0]-a[0])/(6*91);
  await p.screenshot({path:out+'/'+name+'.png',clip:{x:center[0]-360*scale,y:center[1]-640*scale,width:720*scale,height:1280*scale}});
 };
 await find('HomeModal-Story');await phoneViewport(p);await finishOpening(p,find);
 await click('HomeStart');await find('Cell-55');await snap('board');
 assert.deepEqual(await labels('MergeBack'),['家园']);
 assert.match((await labels('InfoContent')).join(' '),/小面团拖到冰封/);
 const first=await state();
 await click('OrderCard-0');assert.deepEqual((await state()).done,[]);
 assert.deepEqual((await state()).cells,first.cells);await find('OrderIngredient');
 assert.ok((await labels('OrderCard-0')).includes('1/1'));
 await click('Order-1');await find('HintTarget');
 await drag(22,23);const thawed=await state();
 assert.equal(thawed.cells[23].ice,false);assert.equal(thawed.energy,100);
 await resume();assert.deepEqual((await state()).cells,thawed.cells);
 assert.match((await labels('InfoContent')).join(' '),/双击家用烤箱/);
 await twice('Cell-24');const made=await state();assert.equal(made.energy,99);
 await resume();assert.deepEqual((await state()).cells,made.cells);
 assert.ok((await labels('OrderCard-0')).includes('交付'));
 await click('Order-0');const delivered=await state();
 await resume();assert.deepEqual((await state()).done,delivered.done);assert.equal(delivered.peanuts,first.peanuts+2);
 await click('Order-1');await find('Popup-reward');await snap('reward');
 await resume();await find('Popup-reward');
 await click('ModalContinue');await find('Popup-level');assert.equal((await state()).energy,109);
 await snap('level');await resume();await find('Popup-level');assert.equal((await state()).peanuts,first.peanuts+8);
 await click('ModalContinue');assert.equal((await state()).pending,null);
 await click('DiscoveryBook');await click('Entry-bread1');await click('Entry-bread1');
 assert.equal((await state()).peanuts,first.peanuts+9);await click('Close');
 await click('Cell-30');await click('OpenDetail');await click('ViewProducer');
 assert.match((await labels('Popup-detail')).join(' '),/采果篮/);await click('DetailsBack');
 assert.match((await labels('Popup-detail')).join(' '),/草莓/);await click('Close');
 await drag(24,25);await find('Popup-tool');await snap('tool');await click('ModalContinue');
 const dragLabels=()=>p.evaluate(async()=>{
  const c=await System.import('cc'),fx=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Effects'&&t.node.parent?.name==='MergePage').node;
  return fx.getComponentsInChildren(c.Label).filter(l=>l.string==='Ⅱ').map(l=>l.node.parent.name);
 });
 for(const [from,to] of [[25,24],[24,25],[25,24],[24,25]]){
  await p.mouse.move(...await find('Cell-'+from));await p.mouse.down();await p.mouse.move(...await find('Cell-'+to),{steps:8});
  assert.deepEqual(await dragLabels(),['HeldItem']);await p.mouse.up();await p.waitForTimeout(80);
  assert.deepEqual(await dragLabels(),[]);assert.equal((await state()).cells[to].item.tier,2);
 }
 // The system can interrupt a held touch without delivering TOUCH_END.
 await p.mouse.move(...await find('Cell-25'));await p.mouse.down();
 await p.mouse.move(...await find('Cell-24'),{steps:6});assert.deepEqual(await dragLabels(),['HeldItem']);
 await p.evaluate(async()=>{const c=await System.import('cc');c.game.emit(c.Game.EVENT_HIDE);c.game.emit(c.Game.EVENT_SHOW);});
 await p.mouse.up();assert.deepEqual(await dragLabels(),[]);assert.equal((await state()).cells[25].item.kind,'oven');
 await click('Cell-25');await click('OpenDetail');await find('Popup-detail');await snap('detail');
 await click('Close');
 for(let i=0;i<12;i++){await p.mouse.dblclick(...await find('Cell-25'),{delay:40});}
 assert.ok((await state()).cells[25].item.until>Date.now());
 await click('Refill');await click('Cancel');const initialMoney=(await state()).peanuts;
 await click('Refill');await find('Popup-refill');await p.waitForTimeout(150);await snap('refill');await click('ConfirmRefill');await p.waitForTimeout(220);assert.equal((await state()).peanuts,initialMoney-5);assert.equal((await state()).cells[25].item.until,undefined);
 const openSlots=(s,kind,tier)=>s.cells.flatMap((c,i)=>!c.ice&&c.unlock<=s.level&&c.item?.kind===kind&&c.item.tier===tier?[i]:[]);
 await click('SteamNote');await find('ReceiveSteamer');await snap('steamer-gift');await click('ReceiveSteamer');await click('ReceiptDone');
 const granted=await state(),[pot]=openSlots(granted,'steamer',1);assert.ok(Number.isInteger(pot));assert.equal(granted.steam.tools,1);
 await twice('Cell-'+pot);await twice('Cell-'+pot);
 const cooked=await state(),[grainA,grainB]=openSlots(cooked,'rice',1);assert.ok(Number.isInteger(grainB));assert.equal(cooked.energy,granted.energy-2);
 await drag(grainA,grainB);assert.equal((await state()).discovered.rice,2);
 await click('SteamNote');await click('SignLunch');await find('WrapLunch');
 await click('Close');await click('MergeBack');await click('HomeStart');await click('SteamNote');await find('WrapLunch');await snap('lunch-order');
 const order=await state();assert.equal(order.steam.order.guest,3);
 await click('WrapLunch');await find('ReceiptDone');await snap('lunch-receipt');await click('ReceiptDone');
 const packed=await state();assert.equal(packed.week.bag['街坊饭包'],1);
 assert.equal(openSlots(packed,'rice',2).length,openSlots(order,'rice',2).length-1);
 assert.equal(openSlots(packed,'berry',1).length,openSlots(order,'berry',1).length-1);
 if(process.env.MERGE_PACKED_STORAGE)await context.storageState({path:process.env.MERGE_PACKED_STORAGE});
 await click('MergeBack');await click('WeekBag');await click('街坊饭包');await find('HomeModal-BagItem');
 await click('BagBack');await click('SocialClose');await resume();await click('SteamNote');await find('HandLunch');
 await click('HandLunch');await click('ReceiptDone');const signed=await state();
 assert.equal(signed.week.bag['街坊饭包'],undefined);assert.equal(signed.peanuts,order.peanuts+6);
 assert.equal(signed.week.bond[3],(order.week.bond[3]??0)+1);assert.equal(signed.week.life.practice.cook.count,1);
 await resume();await click('SteamNote');await click('ReceiveSteamer');await click('ReceiptDone');
 const [loan,gift]=openSlots(await state(),'steamer',1);await drag(loan,gift);await find('Popup-tool');await snap('steamer-upgrade');await click('ModalContinue');
 const upgraded=await state();assert.equal(upgraded.cells[gift].item.tier,2);await resume();await click('SteamNote');
 assert.match((await labels('Popup-steam')).join(' '),/今天的饭包已经送到/);await click('SteamDone');
 await click('MergeBack');await click('HomeOuting');await find('TownBulletin');
 // Synthetic full board in this throwaway browser context. All three tools remain protected.
 await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('minicooking.merge.v1'));
  s.discovered.berry=5;s.discovered.basket=2;
  s.cells.forEach((cell,index)=>{
   if(cell.unlock>s.level)return;
   cell.ice=false;
   cell.item=cell.item?.kind==='steamer'?cell.item:index===25?{kind:'oven',tier:2}:index===31?{kind:'basket',tier:2}:{kind:'berry',tier:5};
  });
  localStorage.setItem('minicooking.merge.v1',JSON.stringify(s));
 });
 await resume();const full=await state();
 await twice('Cell-25');assert.deepEqual((await state()).cells,full.cells);assert.equal((await state()).energy,full.energy);
 assert.match((await labels('InfoContent')).join(' '),/出售/);
 await click('HintSource');await click('OpenDetail');await click('Sell');
 assert.equal((await state()).peanuts,full.peanuts+16);await twice('Cell-25');
 assert.equal((await state()).energy,full.energy-1);
 // Keep the played board and real upgraded steamer. Only the story prerequisites and date advance in this isolated fixture.
 await p.addInitScript(s=>{
  if(sessionStorage.getItem('verify-cooking-chapter')!=='6')return;
  sessionStorage.removeItem('verify-cooking-chapter');
  s.week.choices=[0,0,0,0,0];s.week.stock=false;s.week.dinner=6;s.week.bag['试灯记录']=1;
  delete s.week.bag['开业干粮'];
  localStorage.setItem('minicooking.merge.v1',JSON.stringify(s));
  localStorage.setItem('minicooking.home-clock.v1',String(5*1440*500));
 },upgraded);
 await p.evaluate(()=>sessionStorage.setItem('verify-cooking-chapter','6'));
 await resume();assert.match((await labels('Calendar')).join(' '),/第6天/);let steamings=0,merges=0;
 for(let action=0;action<8;action++){
  const board=await state();if(openSlots(board,'rice',3).length)break;
  const cooked=openSlots(board,'rice',2),grain=openSlots(board,'rice',1);
  const pair=cooked.length>=2?cooked:grain.length>=2?grain:null;
  if(pair){await drag(pair[0],pair[1]);merges++;}
  else{await twice('Cell-'+gift);steamings++;}
 }
 const pantry=await state(),[box]=openSlots(pantry,'rice',3);
 assert.ok(Number.isInteger(box));assert.ok(steamings>=2&&steamings<=4);assert.ok(merges>=1&&merges<=3);
 await click('Cell-'+box);await click('OpenDetail');await find('PackSupper');await snap('opening-rice');
 const titleFit=await p.evaluate(async()=>{const c=await System.import('cc'),h=c.director.getScene().getComponentsInChildren(c.UITransform)
  .find(t=>t.node.name==='Heading'&&t.node.parent?.parent?.name==='Popup-detail'&&t.node.activeInHierarchy);
  const label=h?.node.getComponentInChildren(c.Label),box=label?.node.getComponent(c.UITransform);
  return label&&box?{title:label.string,faceWidth:h.width,faceHeight:h.height,textWidth:box.width,textHeight:box.height,wrap:label.enableWrapText}:null;});
 assert.equal(titleFit?.title,'竹叶饭包 · Lv.3');assert.equal(titleFit.wrap,false);
 assert.ok(titleFit.textWidth<=titleFit.faceWidth*.81&&titleFit.textHeight<=titleFit.faceHeight*.71);
 await click('PackSupper');await click('ReceiptDone');await click('MergeBack');await find('HomeModal-Story');
 const furnished=await state();assert.equal(furnished.week.stock,true);assert.equal(furnished.week.bag['开业干粮'],1);
 assert.equal(furnished.cells[box].item,null);assert.equal(furnished.peanuts,pantry.peanuts);
 assert.ok((await labels('HomeModal-Story')).some(v=>v.includes('谁来关最后一扇窗')));
 await waitScreen(async()=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Label)
  .some(l=>l.node.activeInHierarchy&&l.string.includes('钥匙该给谁'));});
 await p.waitForTimeout(160);
 await p.locator('#GameCanvas').screenshot({path:out+'/provisions-story.png'});
 const canvas=await p.locator('#GameCanvas').evaluate(c=>[c.width,c.height]);
 assert.deepEqual(errors,[]);assert.deepEqual(engine,[]);
 await writeFile(out+'/steam-lunch.json',JSON.stringify({canvas,input:'独立新档完成首章，真实指针领取、产出、合成、装包和交单',
  first:{order:order.steam.order,produceEnergy:granted.energy-cooked.energy,packed:packed.week.bag['街坊饭包'],delivered:signed.steam.deliveries,
   wallet:[order.peanuts,signed.peanuts],bond:[order.week.bond[3]??0,signed.week.bond[3]],cookDays:signed.week.life.practice.cook.count,
   parcelAfterDelivery:signed.week.bag['街坊饭包']??0,giftTier:upgraded.cells[gift].item.tier},
  chapterSix:{fixture:'保留实际棋盘与双层蒸笼，设为已完成第五章、进入第六天并满足晚餐与试灯条件',steamings,merges,
   openingProvisions:furnished.week.bag['开业干粮'],spent:pantry.peanuts-furnished.peanuts,chapter:'谁来关最后一扇窗',titleFit},pageErrors:errors,engineErrors:engine},null,2)+'\n');
 console.log('通过：首批、解冻/产料/交付和领奖断点、满盘脱困、后台中断、双入口、赠蒸笼、蒸米合饭团、任务饭包进背包与跨页送餐、职业亲密回执、二阶回礼、故事备粮');
} finally {await browser.close();}
