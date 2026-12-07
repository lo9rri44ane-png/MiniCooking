import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {BubbleBoard,bubbleAmmo,bubbleStages,makeBubbleLevel} from '../assets/scripts/features/bubble/BubbleRules.ts';
import {phoneViewport} from './verify-workstation-device.mjs';

const levels=(process.env.BUBBLE_LEVELS??bubbleStages.map((_,i)=>i+1).join(',')).split(',').map(Number);
assert.ok(levels.length&&levels.every(i=>Number.isInteger(i)&&i>=1&&i<=bubbleStages.length),'关号必须属于现有关卡');
const out=process.env.BUBBLE_VERIFY_OUT??'docs/verification/bubble/completion';
const source={x:0,y:-254};
const aim=angle=>({x:248*Math.sin(angle),y:248*Math.cos(angle)});
const tileKey=b=>b.row+','+b.col;
const field=pieces=>pieces.map(b=>tileKey(b)+':'+b.color).sort();

// Pick the middle of a contiguous angular interval that reaches a given hex.
// The rendered pointer can then round to a physical pixel on a narrow phone.
function chooseShot(pieces,ammo,upcoming){
 const board=new BubbleBoard(pieces),runs=[];
 let last;
 for(let i=-75;i<=75;i++){
  const angle=i*.017,cell=board.trace(source,aim(angle)).cell;
  if(!cell){last=undefined;continue;}
  const key=tileKey(cell);
  if(last?.key===key){last.last=angle;continue;}
  last={key,cell,first:angle,last:angle};runs.push(last);
 }
 const bestRay=new Map();
 for(const run of runs){
  const angle=(run.first+run.last)/2,width=run.last-run.first;
  const quality=Math.min(.12,width)-.025*Math.abs(angle);
  if(quality>(bestRay.get(run.key)?.quality??-Infinity))bestRay.set(run.key,{angle,width,quality});
 }
 let chosen;
 for(const {angle,width} of bestRay.values()){
  if(width<.017)continue;
  for(const color of new Set([ammo,upcoming])){
   const model=new BubbleBoard(pieces),result=model.shoot(source,aim(angle),color);
   if(!result.valid)continue;
   const clear=result.removed.length+result.dropped.length;
   const {row,col}=result.added;
   const pair=board.neighbors(row,col).some(p=>pieces.some(b=>b.row===p.row&&b.col===p.col&&b.color===color));
   const score=clear*10000+(pair?500:0)-row*8+Math.min(.15,width)*10-Math.abs(angle)*6-(color===ammo?0:2);
   if(!chosen||score>chosen.score){
    const {left,right,radius}=model.config;
    const bounces=result.path.slice(1,-1).filter(p=>Math.abs(p.x-left-radius)<.001||Math.abs(p.x-right+radius)<.001).length;
    chosen={angle,color,score,clear,bounces,dropped:result.dropped.length,after:model.bubbles};
   }
  }
 }
 assert.ok(chosen,'当前棋盘找不到可由指针稳定击中的空位');
 return chosen;
}

function planLevel(level){
 const index=level-1,initial=makeBubbleLevel(index),shots=[];
 let pieces=initial,ammo=bubbleAmmo(index,0,pieces),next=bubbleAmmo(index,1,pieces);
 for(let turn=0;pieces.length&&turn<100;turn++){
  const shot=chooseShot(pieces,ammo,next),swap=shot.color!==ammo;
  shots.push({before:field(pieces),ammo,next,swap,shot});
  if(swap)next=ammo;
  pieces=shot.after;
  ammo=pieces.some(b=>b.color===next)?next:bubbleAmmo(index,turn+1,pieces);
  next=bubbleAmmo(index,turn+2,pieces);
 }
 assert.equal(pieces.length,0,'第'+level+'关的指针路径耗尽');
 return {initial,shots};
}

async function until(read,accept,description,timeout=45000){
 const until=Date.now()+timeout;
 let latest;
 do{
  latest=await read();if(accept(latest))return latest;
  await new Promise(resolve=>setTimeout(resolve,100));
 }while(Date.now()<until);
 throw Error(description+'超时 '+JSON.stringify(latest).slice(-2600));
}

async function point(page,name,x=0,y=0){
 return until(()=>page.evaluate(async({name,x,y})=>{
  if(!window.System)return null;
  const c=await System.import('cc'),scene=c.director?.getScene();
  const tr=scene?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
  if(!tr)return null;
  const camera=scene.getComponentInChildren(c.Canvas).cameraComponent,canvas=document.querySelector('#GameCanvas');
  const p=camera.worldToScreen(tr.convertToWorldSpaceAR(new c.Vec3(x,y))),r=canvas.getBoundingClientRect();
  return [r.x+p.x*r.width/canvas.width,r.y+(canvas.height-p.y)*r.height/canvas.height];
 },{name,x,y}),Boolean,'寻找 '+name);
}

function snapshot(page){
 return page.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene();
  const page=scene?.getComponentsInChildren(c.UITransform).find(tr=>tr.node.name==='BubblePlay'&&tr.node.activeInHierarchy)?.node;
  const view=page?.getChildByName('Bubbles');
  if(!view)return null;
  const sprite=n=>n?.getComponent(c.Sprite)?.spriteFrame?.uuid;
  const bubbles=view.children.filter(n=>/^Bubble-\d+$/.test(n.name)&&c.isValid(n.getChildByName('BubbleFront'),true))
   .map(n=>({id:Number(n.name.slice(7)),x:n.position.x,y:n.position.y,uuid:sprite(n.getChildByName('Food'))}));
  return {bubbles,flying:c.isValid(view.getChildByName('FlyingBubble'),true),
   ammo:sprite(page.getChildByName('CurrentFood')),next:sprite(page.getChildByName('NextFood')),
   labels:page.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)};
 });
}

function account(page){
 return page.evaluate(()=>{
  const a=JSON.parse(localStorage.getItem('minicooking.merge.v1'));
  return {peanuts:a.peanuts,cleared:a.week?.life?.games?.fish??[],bountyDay:a.week?.life?.bountyDay};
 });
}

function readHeading(page){
 return page.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene();
  const root=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='BubblePlay'&&t.node.activeInHierarchy).node;
  const edges=n=>{const t=n.getComponent(c.UITransform);return {top:n.position.y+(1-t.anchorY)*t.height,bottom:n.position.y-t.anchorY*t.height,width:t.width};};
  const heading=root.getChildByName('LevelHeading'),guide=root.getChildByName('StageGuide'),board=root.getChildByName('Bubbles');
  const highest=Math.max(...board.children.filter(n=>/^Bubble-\d+$/.test(n.name)).map(n=>edges(n).top));
  return {titleWidth:edges(heading).width,titleTextWidth:heading.getComponentInChildren(c.Label).node.getComponent(c.UITransform).width,
   guideWidth:edges(guide).width,guideTextWidth:guide.getComponentInChildren(c.Label).node.getComponent(c.UITransform).width,
   titleToGuide:edges(heading).bottom-edges(guide).top,guideToFirstRow:edges(guide).bottom-highest};
 });
}

function rackState(page){
 return page.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene();
  const n=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='ReusedHarvest'&&t.node.activeInHierarchy)?.node;
  if(!n)return null;
  const tube=n.getChildByName('TroughSilhouetteMask'),bin=tube?.getChildByName('LooseIngredients');
  const visible=g=>g.children.filter(v=>v.activeInHierarchy&&c.isValid(v,true));
  const xy=v=>[Math.round(v.position.x),Math.round(v.position.y)];
  const size=v=>{const t=v.getComponent(c.UITransform);return [Math.round(t.width*v.scale.x),Math.round(t.height*v.scale.y)];};
  const jars=[0,1,2].map(i=>n.getChildByName('Jar-'+i)).filter(v=>v?.activeInHierarchy);
  return {frontSize:size(n.getChildByName('tube-front')),maskSize:size(tube),belt:visible(bin).map(xy),drops:visible(n.parent).filter(v=>v.name==='JarDrop').map(xy),
   rack:jars.map(v=>({center:xy(v),frontSize:size(v.getChildByName('jar-front')),maskSize:size(v.getChildByName('JarSilhouetteMask')),
    pile:visible(v.getChildByName('JarSilhouetteMask').getChildByName('InsideGlass')).length}))};
 });
}

async function play(page,level,plan,report){
 const click=async(name,x=0,y=0)=>page.mouse.click(...await point(page,name,x,y));
 const before=await account(page),fresh=!before.cleared.includes(String(level));
 await click('Level-'+level);
 let live=await until(()=>snapshot(page),s=>s?.bubbles.length===plan.initial.length&&!!s.ammo,'进入第'+level+'关');
 const heading='第'+level+'关 · '+bubbleStages[level-1].name;
 assert.ok(live.labels.includes(heading),heading);
 const colors=new Map(),geometry=new BubbleBoard([]);
 for(const b of live.bubbles){
  const color=plan.initial.find(p=>p.id===b.id)?.color;
  assert.notEqual(color,undefined);assert.ok(b.uuid);colors.set(b.uuid,color);
 }
 function observed(s){
  return field(s.bubbles.map(b=>{
   assert.ok(colors.has(b.uuid),'未识别食材');
   const g=geometry.config,row=Math.round((g.top-g.radius-b.y)/(Math.sqrt(3)*g.radius));
   const col=Math.round((b.x-g.left-g.radius)/(2*g.radius)-(row%2)*.5);
   return {row,col,color:colors.get(b.uuid)};
  }));
 }
 const shotLog=[];
 report.levels.push({level,name:bubbleStages[level-1].name,initial:live.bubbles.length,shots:shotLog,won:false});
 const entry=report.levels.at(-1);
 const layout=await readHeading(page);
 assert.ok(layout.titleTextWidth<=layout.titleWidth-16&&layout.guideTextWidth<=layout.guideWidth-16);
 assert.ok(layout.titleToGuide>=1&&layout.guideToFirstRow>=6,'标题、说明牌和第一排应各有间距');
 entry.heading=layout;
 const canvas=page.locator('#GameCanvas');
 if(fresh&&(level===1||level===bubbleStages.length))await canvas.screenshot({path:path.join(out,'level-'+level+'-initial.png')});
 for(const [i,step] of plan.shots.entries()){
  const action='第'+level+'关第'+(i+1)+'发';
  assert.deepEqual(observed(live),step.before,action+'棋盘');
  assert.deepEqual([colors.get(live.ammo),colors.get(live.next)],[step.ammo,step.next],action+'当前与候发供给');
  if(step.swap){
   await click('SwapFood');live=await until(()=>snapshot(page),s=>s?.labels.includes('本发已换'),action+'换珠');
   assert.deepEqual([colors.get(live.ammo),colors.get(live.next)],[step.next,step.ammo],action+'换珠结果');
   if(!report.doubleSwapChecked){
    await click('SwapFood');live=await snapshot(page);
    assert.deepEqual([colors.get(live.ammo),colors.get(live.next)],[step.next,step.ammo],action+'同一发只能交换一次');
    report.doubleSwapChecked=true;
   }
  }
  const direction=aim(step.shot.angle);
  await page.mouse.move(...await point(page,'BubblePlay',source.x,source.y));
  await page.mouse.down();
  await page.mouse.move(...await point(page,'BubblePlay',source.x+direction.x,source.y+direction.y),{steps:5});
  await page.mouse.up();
  live=await until(()=>snapshot(page),s=>s&&!s.flying&&s.bubbles.length!==step.before.length,action+'落点',25000);
  assert.deepEqual(observed(live),field(step.shot.after),action+'实际落点与消除');
  shotLog.push({degrees:+(step.shot.angle*180/Math.PI).toFixed(2),current:step.ammo,next:step.next,color:step.shot.color,
   swap:step.swap,bounces:step.shot.bounces,clear:step.shot.clear,dropped:step.shot.dropped,remaining:live.bubbles.length});
  if(fresh&&(level===1||level===bubbleStages.length)&&step.shot.clear&&!entry.conveyor){
   const belt=await until(()=>rackState(page),s=>s?.belt.length>0,action+'食材进入传送带',20000);
   assert.deepEqual(belt.maskSize,belt.frontSize,'槽面与遮罩应使用同一份尺寸');
   assert.ok(belt.frontSize[0]>630,'食材应在槽内完成两侧转弯');
   for(const jar of belt.rack)assert.deepEqual(jar.maskSize,jar.frontSize,'瓶壁与内容遮罩应使用同一份尺寸');
   assert.ok(belt.belt.every(([x,y])=>Math.abs(x)<330&&Math.abs(y)<70));
   await canvas.screenshot({path:path.join(out,'level-'+level+'-conveyor.png')});
   const filling=await until(()=>rackState(page),s=>s?.drops.length>0,action+'食材离带入罐',20000);
   await canvas.screenshot({path:path.join(out,'level-'+level+'-jars.png')});
   entry.conveyor={frontSize:belt.frontSize,maskSize:belt.maskSize,beltCount:belt.belt.length,
    firstBeltPositions:belt.belt.slice(0,6),jarDropPositions:filling.drops,visibleJars:filling.rack};
  }
 }
 live=await until(()=>snapshot(page),s=>s?.labels.some(v=>['收集完成啦！','输送槽满啦','气泡碰到发射器啦'].includes(v)),'收集和封罐结算',180000);
 assert.ok(live.labels.includes('收集完成啦！'),'第'+level+'关 '+live.labels.join(' / '));
 const after=await account(page);
 assert.deepEqual(after.cleared,fresh?[...before.cleared,String(level)]:before.cleared,'职业实绩');
 const subsidy=fresh&&before.bountyDay!==after.bountyDay?2:0;
 assert.equal(after.peanuts-before.peanuts,subsidy,'同一天只领取一次补贴');
 assert.equal(live.labels.some(v=>v.includes('实践已记录')),fresh,'首通实践回执');
 assert.equal(live.labels.some(v=>v.includes('今日补贴 +2 花生')),subsidy===2,'补贴回执');
 entry.won=true;entry.subsidy=subsidy;entry.fresh=fresh;entry.cleared=after.cleared;
 await canvas.screenshot({path:path.join(out,'level-'+level+(fresh?'-win.png':'-replay.png'))});
 console.log('第'+level+'关',entry.name,entry.initial+'颗',shotLog.length+'次指针发射',shotLog.filter(s=>s.swap).length+'次换珠',subsidy+'花生');
 await click('Action-选关');await point(page,'Level-'+level);
}

const plans=new Map();
for(const level of new Set(levels)){
 const p=planLevel(level);plans.set(level,p);
 console.log('第'+level+'关可行路径',p.initial.length+'颗 / '+p.shots.length+'发');
}
if(!process.argv.includes('--plan-only')){
 await mkdir(out,{recursive:true});
 const report={input:'pointer through home, fishing dock and workstation to stage selection; swap, release, conveyor and jar completion',
  canvas:process.env.WORKSTATION_PHONE?[390,844]:[720,1280],levels:[],doubleSwapChecked:false,pageErrors:[],engineErrors:[]};
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-webgl']});
 try{
  const context=await browser.newContext({viewport:{width:760,height:1340},storageState:'docs/verification/first-week/career-save.json'});
  const page=await context.newPage();page.on('pageerror',e=>report.pageErrors.push(e.message));
  page.on('console',e=>{
   if(e.type()==='error')report.engineErrors.push(e.text());
  });
  await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
  await point(page,'HomeOuting');
  await phoneViewport(page,report.canvas);
  for(const name of ['HomeOuting','TownSign-fishing','Station-bubble'])await page.mouse.click(...await point(page,name));
  await point(page,'BubbleSelect');
  for(const level of levels)await play(page,level,plans.get(level),report);
  assert.deepEqual(report.pageErrors,[]);assert.deepEqual(report.engineErrors,[]);
  await context.close();
 }catch(error){report.failure=String(error);throw error;}
 finally{
  const filename=process.env.BUBBLE_LEVELS?'summary-'+levels.join('-')+'.json':'summary.json';
  await writeFile(path.join(out,filename),JSON.stringify(report,null,2)+'\n');
  await browser.close();
 }
}


