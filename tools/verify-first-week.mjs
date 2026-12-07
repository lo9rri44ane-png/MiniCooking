import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out=process.env.FIRST_WEEK_PROOF_DIR??'docs/verification/first-week';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try {
 const context=await browser.newContext({viewport:{width:760,height:1330}});
 await context.addInitScript(()=>{const wall=Date.now.bind(Date);Date.now=()=>wall()+Number(sessionStorage.getItem('qa-clock-offset')||0);});
 const p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 async function find(name){
  for(let i=0;i<350;i++){
   const point=await p.evaluate(async name=>{
    if(!window.System)return null;
    const c=await System.import('cc'),scene=c.director?.getScene(),nodes=scene?.getComponentsInChildren(c.UITransform).filter(t=>t.node.activeInHierarchy)??[];
    const named=id=>nodes.find(t=>t.node.name===id);
    let tr=named(name),assist=false;
    if(named('HomeModal-Guide')){
     const accept=named('StoryChoice0'),direct=accept?.node.getComponentInChildren(c.Label)?.string==='进去看看';
     const seekingHome=['HomeStart','WeekPhone','WeekBag','OpenAlbum','HomeOuting','WallCalendar'].includes(name);
     tr=(direct&&!seekingHome?accept:named('StoryChoice1'))??named('StorySpeech');assist=true;
    }else if(named('GuideDialogue')){tr=named('GuideDialogue');assist=true;}
    else if(name==='TownArchive'&&!tr){
     tr=named('WardrobeClose')??named('SocialClose')??named('OpenAlbum')??named('GuidePointer')?.node.parent?.getComponent(c.UITransform);
     assist=!!tr;
    }
    else if(['HomeStart','WeekPhone','WeekBag','OpenAlbum','HomeOuting','WallCalendar'].includes(name)){
     const close=named('SocialClose')??named('WardrobeClose')??named('AlbumClose');if(close){tr=close;assist=true;}
     const next=!tr&&named('GuidePointer')?.node.parent;
     if(next){tr=next.getComponent(c.UITransform);assist=true;}
    }
    if(!tr)return null;
    const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect(),w=cam.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3()));
    return [r.x+w.x*r.width/cv.width,r.y+(cv.height-w.y)*r.height/cv.height,assist,tr.node.name];
   },name);
   if(point?.[2]){if(process.env.TRACE_WEEK)console.log('guide',name,point[3]);await p.mouse.click(point[0],point[1]);await p.waitForTimeout(310);continue;}
   if(point)return point.slice(0,2);await p.waitForTimeout(120);
  }
  const screen=await p.evaluate(async()=>{
   const c=await System.import('cc'),scene=c.director.getScene();
   if(!scene)return {panels:[],text:['Creator 场景尚未加载']};
   return {panels:scene.getComponentsInChildren(c.UITransform).map(t=>t.node).filter(n=>n.activeInHierarchy&&n.name.startsWith('HomeModal')).map(n=>n.name),
    text:scene.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)};
  });
  throw Error('Missing '+name+' '+JSON.stringify({screen,errors}));
 }
 const click=async n=>{if(process.env.TRACE_WEEK)console.log('click',n);await p.mouse.click(...await find(n));};
 const twice=async n=>p.mouse.dblclick(...await find(n),{delay:50});
 const drag=async(a,b)=>{
  await p.mouse.move(...await find('Cell-'+a));await p.mouse.down();
  await p.mouse.move(...await find('Cell-'+b),{steps:8});await p.mouse.up();
 };
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
 const mealExpenses=[],extraExpenses=[],sleeps=[];let archiveIncome=0;
 const labels=name=>p.evaluate(async name=>{
  const c=await System.import('cc'),tr=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
  return tr?.node.getComponentsInChildren(c.Label).map(l=>l.string).join(' ')??'';
 },name);
 async function designFrame(){
  await p.evaluate(async()=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(720,1280);});
  await p.waitForTimeout(180);
 }
 const shot=async(name)=>{const [x,y]=await find('HamsterHome'),[bx]=await find('Furniture-bed'),k=(x-bx)/172;
 await p.screenshot({path:out+'/'+name+'.png',clip:{x:x-360*k,y:y-640*k,width:k*720,height:1280*k}});};
 async function compareWardrobe(){
  const [x,y]=await find('HamsterHome'),[bx]=await find('Furniture-bed'),scale=(x-bx)/172;
  const clip={x:x-315*scale,y:y-52*scale,width:286*scale,height:340*scale};
  const pose=async mode=>p.evaluate(async mode=>{
   const c=await System.import('cc'),scene=c.director.getScene(),home=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HamsterHome').node;
   const stage=home.getChildByName('HomeModal-Story'),hero=stage.getChildByName('me');
   if(mode==='restore'){
    const ref=stage.getChildByName('WardrobeReference');ref.removeFromParent();ref.destroy();
    hero.active=true;hero.getComponent(c.Animation).play('IdleFront');return;
   }
   let actor=hero;
   if(mode==='reference'){
    hero.active=false;
    actor=c.instantiate(c.resources.get('HamsterWardrobe',c.Prefab));actor.name='WardrobeReference';stage.addChild(actor);
    actor.setPosition(-176,-139);actor.setScale(.94,.94,1);
    actor.getChildByName('Front').active=true;actor.getChildByName('Back').active=false;
    const animation=actor.getComponent(c.Animation);
    animation.clips=[...animation.clips,c.resources.get('IdleFront',c.AnimationClip)];
    for(const part of actor.getComponentsInChildren(c.Sprite))part.color=new c.Color(216,205,192);
   }
   const animation=actor.getComponent(c.Animation);animation.play('IdleFront');
   const state=animation.getState('IdleFront');state.pause();state.time=.35;state.sample();
  },mode);
  const arrangement=await p.evaluate(async()=>{
   const c=await System.import('cc'),scene=c.director.getScene(),all=scene.getComponentsInChildren(c.UITransform).map(t=>t.node);
   return [all.find(n=>n.name==='npc'&&n.activeInHierarchy).scale.x,
    ...['Furniture-sofa','Furniture-plant'].map(id=>all.find(n=>n.name===id).activeInHierarchy)];
  });
  assert.deepEqual(arrangement,[-1,false,false],'角色相向，立绘后方的近景为人物让出位置');
  await pose('actual');await p.waitForTimeout(75);
  const actual=(await p.screenshot({clip})).toString('base64');
  await pose('reference');await p.waitForTimeout(75);
  const reference=(await p.screenshot({clip})).toString('base64');await pose('restore');
  const sheet=await p.evaluate(async encoded=>{
   const images=await Promise.all(encoded.map(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();return img;}));
   const canvas=document.createElement('canvas'),w=images[0].width;canvas.width=w*2;canvas.height=images[0].height+38;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff0d4';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle='#59391e';ctx.font='19px sans-serif';ctx.textAlign='center';
   images.forEach((img,i)=>{ctx.drawImage(img,i*w,38);ctx.fillText(['衣装预制体 · 定帧','剧情现场 · 同相位'][i],(i+.5)*w,26);});
   return canvas.toDataURL('image/png').split(',')[1];
  },[reference,actual]);
  await writeFile(out+'/wardrobe-comparison.png',Buffer.from(sheet,'base64'));
 }
 async function chapterChoice(d){
  await find('HomeModal-Story');
  for(let tap=0;tap<7&&!await labels('StoryChoice'+(d%2));tap++){await click('StorySpeech');await p.waitForTimeout(85);}
  await find('StoryChoice'+(d%2));
  if(d===1){await shot('opening-choice');await compareWardrobe();}
  await click('StoryChoice'+(d%2));await find('SkipDialogue');
  if(d===7){
   assert.match(await labels('OpeningRecord'),/台阶|归船/);
   assert.match(await labels('OpeningRecord'),/渡口夜厨房接班/);
   await p.waitForTimeout(2300);await shot('opening-night');
  }
  await click('SkipDialogue');await find('ReceiptDone');
  if(d===1){
   assert.match(await labels('ReceivedItems'),/旧钥匙 ×1/);
   assert.match(await labels('ReceivedItems'),/花生 ×2/);
   await p.waitForTimeout(300);await shot('received-key');
  }
  await click('ReceiptDone');
  assert.equal((await state()).week.choices.length,d);
  await find('Memory-'+d+'-'+(d%2));
  const memory='Memory-'+d+'-'+(d%2);
  const painted=()=>p.evaluate(async id=>{const c=await System.import('cc');return c.director.getScene().getComponentsInChildren(c.Sprite).some(s=>s.node.name===id&&s.node.activeInHierarchy&&s.spriteFrame);},memory);
  for(let tick=0;tick<100&&!await painted();tick++)await p.waitForTimeout(80);
  assert.ok(await painted(),memory+' 已加载原画');await p.waitForTimeout(160);await shot('room-day-'+d);
 }
 await find('HomeModal-Story');await designFrame();await chapterChoice(1);
 assert.equal((await state()).peanuts,2);
 await click('HamsterNeed');await click('MakeMeal');await click('ReceiptDone');mealExpenses.push(2);
 await click('MakeMeal');await find('EatMeal');await click('EatMeal');await find('HomeModal-Market');await click('SocialClose');
 await click('HomeStart');await drag(22,23);await twice('Cell-24');
 await click('Order-0');await click('Order-1');await find('Popup-reward');await click('ModalContinue');
 await find('Popup-level');await click('ModalContinue');
 await click('DiscoveryBook');
 for(const item of ['bread1','bread2','berry1','oven1','basket1'])await click('Entry-'+item);
 await click('Close');
 // Earn the rest of the household budget at the board through ordinary sales.
 while((await state()).peanuts<23){
  const before=await state(),tool=before.cells[24].item.until?31:24;
  await twice('Cell-'+tool);
  const after=await state(),slot=after.cells.findIndex((c,i)=>c.item&&!before.cells[i].item);
  assert.ok(slot>=0,'工具生产一份可出售的食材');
  await click('Cell-'+slot);await click('OpenDetail');await click('Sell');
 }
 const earnings=(await state()).peanuts;
 await click('MergeBack');
 await shot('home');await click('WeekBag');await find('HomeModal-Bag');await shot('bag');await click('SocialClose');
 for(let d=1;d<=7;d++){
  if(d>1){
  const funds=(await state()).peanuts;
  await click('HamsterNeed');await click('MakeMeal');await click('ReceiptDone');mealExpenses.push(funds-(await state()).peanuts);
  await click('MakeMeal');if(d===1){await find('HomeModal-MealAction');await shot('cooking');}
  await find('EatMeal');if(d===1)await shot('plated');await click('EatMeal');await find('HomeModal-Market');
  if(d===4){const before=(await state()).peanuts;await click('BuyMedicine');await find('HomeModal-Market');extraExpenses.push(before-(await state()).peanuts);}
  if(d===6){const before=(await state()).peanuts;await click('FundPantry');await click('ReceiptDone');extraExpenses.push(before-(await state()).peanuts);}
  await click('SocialClose');
  }
  if(d===6){await click('WeekPhone');await p.waitForTimeout(1650);await shot('phone');await click('Dial2');await click('SkipDialogue');await click('ReceiptDone');await click('SocialClose');}
  if(d===7){
   await click('HomeStart');await drag(30,36);
   await click('Cell-36');await click('OpenDetail');await click('PackSupper');await click('ReceiptDone');
   await click('MergeBack');
  }
  if(d>1)await chapterChoice(d);
  if(d===1&&(await state()).week.home?.work?.chapter!==1){
   await click('HamsterNeed');await find('WorkingHamster');await p.waitForTimeout(600);await shot('room-housework');
   for(let i=0;i<30&&(await state()).week.home?.work?.chapter!==1;i++)await p.waitForTimeout(110);
   assert.deepEqual((await state()).week.home.work,{day:1,chapter:1});
  }
  if(d===3){
   const before=(await state()).peanuts;
   await click('OpenAlbum');await click('TownArchive');await click('Donate0');await click('ReceiptDone');await click('SocialClose');
   archiveIncome=(await state()).peanuts-before;assert.equal(archiveIncome,7);
  }
  if(d===4){
   await click('WeekPhone');await click('Dial1');await find('StoryChoice0');
   assert.match(await labels('StoryChoice0'),/面团/);await click('StoryChoice0');
   await click('SkipDialogue');await click('ReceiptDone');await click('SocialClose');
   assert.equal((await state()).week.bag['开业面团'],1);
  }
  if(d===6){
   await click('WeekBag');await click('开业干粮');assert.match(await labels('HomeModal-BagItem'),/竹叶/);
   await p.waitForTimeout(200);await shot('pantry-parcel');await click('SocialClose');
  }
  if(d<7){
   const clock=(await labels('HomeClock')).match(/(\d{2}):(\d{2})/);
   const minutes=Number(clock[1])*60+Number(clock[2]);
   if(minutes<18*60)await p.evaluate(ms=>sessionStorage.setItem('qa-clock-offset',String(Number(sessionStorage.getItem('qa-clock-offset')||0)+ms)),(18*60+2-minutes)*500);
   await click('RestBed');
   const tomorrow=new RegExp('第'+(d+1)+'天');
   for(let tick=0;tick<100&&!tomorrow.test(await labels('HomeClock'));tick++)await p.waitForTimeout(100);
   assert.match(await labels('HomeClock'),tomorrow);
   sleeps.push(d+1);
   for(let tick=0;tick<120&&await labels('HomeModal-Rest');tick++)await p.waitForTimeout(100);
   assert.equal(await labels('HomeModal-Rest'),'');
   if(d===2){
    await click('WallCalendar');await click('Date-1');
    assert.match(await labels('CalendarNote'),/自愿署名栏/);await click('SocialClose');
   }
  }
 }
 const done=await state();assert.equal(done.week.bag['夜厨房门牌'],1);assert.equal(done.week.bag['开业面团'],undefined);
 if(process.env.FIRST_WEEK_OPENING_STORAGE)await context.storageState({path:process.env.FIRST_WEEK_OPENING_STORAGE});
 await p.reload({waitUntil:'domcontentloaded'});await find('WallCalendar');await designFrame();await click('WallCalendar');
 assert.match(await labels('CalendarDetail'),/渡口夜厨房接班/);await p.waitForTimeout(180);await shot('opening-journal');
 assert.deepEqual((await state()).week.choices,done.week.choices);await click('SocialClose');
 await click('WeekPhone');await click('Dial3');await click('SkipDialogue');await find('ReceiptDone');
 assert.match(await labels('ReceivedItems'),/搪瓷杯/);await click('ReceiptDone');assert.equal(await labels('ReceivedItems'),'');
 await click('NeighborShifts');await click('MeetMentor-cook');await click('StoryChoice0');await find('HomeModal-RiverLife');await shot('careers');
 assert.equal((await state()).week.life.career,'cook');const beforeShift=(await state()).peanuts;
 await click('AcceptShift');await click('StoryChoice1');await find('HomeModal-RiverTalk');
 assert.equal((await state()).week.life.lastShift,7);assert.equal((await state()).peanuts,beforeShift+5);
 assert.equal(await labels('ReceivedItems'),'');await click('SkipDialogue');await find('ReceiptDone');
 assert.match(await labels('ReceivedItems'),/花生 ×5/);await click('ReceiptDone');
 assert.equal((await state()).peanuts,beforeShift+5);await click('AcceptShift');await click('SkipDialogue');
 assert.equal((await state()).peanuts,beforeShift+5);
 await click('SocialClose');
 if(process.env.FIRST_WEEK_VISUAL_STORAGE)await context.storageState({path:process.env.FIRST_WEEK_VISUAL_STORAGE});
 await click('HomeOuting');await click('TownSign-night');await click('ServeNightMeal');
 await find('FinishDinner');
 if(await labels('ReceivedItems'))await click('ReceiptDone');
 await click('FinishDinner');await click('OutingReturn');
 assert.deepEqual((await state()).week.life.service,{day:7,times:1,dish:0,guest:0});
 await click('WallCalendar');assert.match(await labels('CalendarNote'),/给绵绵回电/);await click('SocialClose');
 await click('WeekPhone');
 const phone=()=>labels('HomeModal-Phone');
 for(let i=0;i<45&&!(await phone()).includes('想聊上回那道菜');i++)await p.waitForTimeout(900);
 assert.match(await phone(),/想聊上回那道菜/);
 await click('Dial0');await find('StorySpeech');await p.waitForTimeout(2500);assert.match(await labels('StorySpeech'),/清汤小面/);await shot('supper-call');
 await click('SkipDialogue');await click('Dial0');await find('StorySpeech');await p.waitForTimeout(2200);assert.doesNotMatch(await labels('StorySpeech'),/清汤小面/);
 const final=await state();assert.deepEqual(final.week.lastSupperCall,{day:7,times:1});
 const storage=await context.storageState();
 const origins=storage.origins.filter(origin=>origin.origin==='http://127.0.0.1:7456').map(origin=>({origin:origin.origin,localStorage:origin.localStorage.filter(item=>item.name.startsWith('minicooking'))}));
 await writeFile(out+'/career-save.json',JSON.stringify({cookies:[],origins},null,2)+'\n');
 assert.deepEqual(mealExpenses,[2,2,3,3,4,4,5]);assert.deepEqual(extraExpenses,[3,6]);assert.deepEqual(sleeps,[2,3,4,5,6,7]);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/result.json',JSON.stringify({preview:'Cocos Creator 3.8.8',freshBrowserContext:true,clock:'隔离页面时钟推进到傍晚，实际点击床铺入睡',
  firstChapterPeanuts:2,boardEarnings:earnings,archiveIncome,mealExpenses,medicineAndPantry:extraExpenses,sleptTo:sleeps,choices:done.week.choices,
  supplies:['第4章后向阿栗托付面团','料理台合成两粒莓果并收进背包'],opened:done.week.bag['夜厨房门牌'],career:final.week.life.career,
  shiftIncome:5,dinner:final.week.life.service,recall:final.week.lastSupperCall,finalPeanuts:final.peanuts,uncaughtErrors:errors},null,2)+'\n');
 console.log('独立新档通过七章、六次休息、两种备餐、开业重进、厨师拜师、委托和夜厨房营业回访');
}finally{await browser.close();}
