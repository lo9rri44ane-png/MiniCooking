import {chromium} from 'playwright';
import {mkdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='docs/verification/jigsaw';await mkdir(out,{recursive:true});
const route=JSON.parse(await readFile('tests/jigsaw-route.json'));
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const p=await browser.newPage({viewport:{width:500,height:880}});
 p.on('pageerror',e=>console.error(e.message));
 await p.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
 for(const title of ['Banner-jigsaw','Level-1']){
  let hit=false;for(let k=0;k<350&&!hit;k++){hit=await p.evaluate(async title=>{if(!window.System)return false;const c=await System.import('cc'),b=c.director?.getScene()?.getComponentsInChildren(c.Button).find(b=>b.node.activeInHierarchy&&b.node.name===title);if(!b)return false;b.node.emit(c.Button.EventType.CLICK);return true;},title);if(!hit)await p.waitForTimeout(200);}assert.ok(hit,title);
 }
 let loaded=false;for(let i=0;i<200&&!loaded;i++){loaded=await p.evaluate(async()=>{const c=await System.import('cc');return !!c.director?.getScene()?.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='BoardInput');});if(!loaded)await p.waitForTimeout(200);}assert.ok(loaded,'board loaded');
 const points=await p.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene(),page=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='JigsawPage');
  const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();
  const result=[];for(let id=0;id<64;id++){
   const w=cam.worldToScreen(page.convertToWorldSpaceAR(new c.Vec3(-294+id%8*84,300-(id>>3)*84)));
   result.push([r.x+w.x*r.width/cv.width,r.y+(cv.height-w.y)*r.height/cv.height]);}
  window.goalStops=[];
  for(const [family,goalCell] of [22,48].entries()){
   const goal=page.node.getChildByPath('Board/Goal-'+family);
   goal.on(c.Node.EventType.ACTIVE_IN_HIERARCHY_CHANGED,()=>{
    if(goal.active||!page.node.activeInHierarchy)return;
    const sliding=page.node.getChildByPath('Pieces/SlidingGroup');
    const anchor=sliding?.getChildByName('FusedOutline')?.children.find(n=>/-q[0-3]$/.test(n.name)&&n.position.x===0&&n.position.y===0);
    if(!anchor){window.goalStops.push(null);return;}
    const quadrant=Number(anchor.name.slice(-1)),cell=goalCell+quadrant%2+8*Math.floor(quadrant/2);
    window.goalStops.push(Math.hypot(sliding.position.x-(-294+cell%8*84),sliding.position.y-(300-(cell>>3)*84)));
   });
  }
  window.jigsawStatus=()=>({goals:[0,1].map(i=>page.node.getChildByName('Board').getChildByName('Goal-'+i).active),badges:['hamster','parrot'].map(k=>page.node.getChildByName('Shelf-'+k).getComponent(c.Sprite).spriteFrame.name),labels:page.getComponentsInChildren(c.Label).map(l=>l.string)});
  window.simultaneousAward=false;window.poses=[new Set(),new Set()];function observe(){if(!page.node.isValid)return;for(let f=0;f<2;f++){const n=page.node.getChildByName('Effects').getChildByName('Award-'+f);if(n){
   window.poses[f].add(n.getComponent(c.Sprite).spriteFrame.name);
   const back=n.parent.getChildByName('CompletedPuzzle'),alpha=back?.getComponentsInChildren(c.Graphics).find(g=>g.node.name==='TilePigment')?.fillColor.a;
   const clip=n.getChildByName('AwardAlpha');
   if(alpha>0&&alpha<255&&clip?.getChildByName('Sweep')&&clip.getComponent(c.Sprite).spriteFrame===n.getComponent(c.Sprite).spriteFrame)window.simultaneousAward=true;
  }}requestAnimationFrame(observe);}observe();return result;
 });
 if(process.argv.includes('--merge')){
  const slidePiece=async m=>{
   const [dx,dy]=m.route[0];await p.mouse.move(...points[m.from]);await p.mouse.down();
   await p.mouse.move(...points[m.from+dx+8*dy]);await p.mouse.up();
  };
  for(const m of route.slice(0,3)){await slidePiece(m);await p.waitForTimeout(350);}
  await p.evaluate(async()=>{
   const c=await System.import('cc'),page=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='JigsawPage').node;
   const pieces=page.getChildByName('Pieces');window.mergeFrames=[];
   function observe(){
    if(!page.getChildByPath('Board/Goal-1').active)return;
    const faces=pieces.getComponentsInChildren(c.Sprite).filter(s=>s.node.activeInHierarchy && /^parrot-q/.test(s.node.name));
    window.mergeFrames.push(faces.map(s=>s.node.name).sort().join(','));
    requestAnimationFrame(observe);
   }observe();
  });
  for(const m of route.slice(3,6)){
   await slidePiece(m);
   await p.waitForFunction(count=>window.jigsawStatus().labels.includes(String(count)),38-route.indexOf(m)-1);
  }
  await p.waitForFunction(()=>window.jigsawStatus().badges[1]==='parrot11');
  const rendered=await p.evaluate(()=>window.mergeFrames);
  assert.ok(rendered.length>2);
  assert.ok(rendered.every(names=>names==='parrot-q0,parrot-q1,parrot-q2,parrot-q3'),JSON.stringify(rendered));
  console.log('Two rapid pair merges and final join: four unique visible quadrants across',rendered.length,'frames');
 }else if(process.argv.includes('--rapid')){
  const click=async name=>p.evaluate(async name=>{
   const c=await System.import('cc'),b=c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.activeInHierarchy&&b.node.name===name);
   assertButton(b,name);function assertButton(b,name){if(!b)throw Error('Missing '+name);}b.node.emit(c.Button.EventType.CLICK);
  },name);
  await click('wand');
  await p.screenshot({path:out+'/wand-selection.png'});
  await click('SelectPiece-0');
  // Slide the parrot while the hamster is still celebrating.
  await p.mouse.move(...points[26]);await p.mouse.down();await p.mouse.move(...points[34]);await p.mouse.up();
  let status=await p.evaluate(()=>window.jigsawStatus());assert.ok(status.labels.includes('37'));assert.deepEqual(status.goals,[false,true]);
  await click('wand');await click('SelectGoal-1');
  await p.waitForFunction(()=>window.jigsawStatus().labels.includes('两座奖杯收齐啦！'),{},{timeout:20000});
  status=await p.evaluate(()=>window.jigsawStatus());assert.deepEqual(status.badges,['hamster11','parrot11']);assert.deepEqual(status.goals,[false,false]);assert.ok(await p.evaluate(()=>window.simultaneousAward),'frame-matched sweep overlaps coloured tile fade');console.log('Rapid input during award accepted; second award completed in sequence.');
 }else{
 const sampleHint=()=>p.evaluate(async()=>{
  const c=await System.import('cc'),goal=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='Goal-0').node;
  return goal.getChildByPath('CellWindows/hamster-guide').getComponent(c.UIOpacity).opacity;
 });
 const samples=[];for(let k=0;k<9;k++){samples.push(await sampleHint());await p.waitForTimeout(170);}
 assert.ok(Math.max(...samples)-Math.min(...samples)>25,'goal silhouette breathes');console.log('goal opacity samples',samples);
 await p.screenshot({path:out+'/start.png'});assert.deepEqual((await p.evaluate(()=>window.jigsawStatus())).badges,['hamster-shadow','parrot-shadow']);
 const lowerInFront=()=>p.evaluate(async()=>{
  const c=await System.import('cc'),pieces=c.director.getScene().getComponentsInChildren(c.UITransform).find(t=>t.node.name==='JigsawPage').node.getChildByName('Pieces');
  return pieces.getChildByName('Group-0').getSiblingIndex()>pieces.getChildByName('Group-1').getSiblingIndex();
 });
 assert.ok(await lowerInFront(),'bottom hamster overlaps top hamster');await p.mouse.move(...points[22]);await p.mouse.down();
 assert.ok(await lowerInFront(),'touching upper tile preserves depth');await p.mouse.up();
 let awards=0,undoChecked=false;
 for(const [i,m] of route.entries()){
  let c=m.from;await p.mouse.move(...points[c]);await p.mouse.down();
  for(const [dx,dy] of m.route){c+=dx+8*dy;await p.mouse.move(...points[c],{steps:3});}
  await p.mouse.up();await p.waitForTimeout(1120);
  const shown=await p.evaluate(()=>window.poses.filter(s=>s.size).length);
  if(shown>awards){await p.screenshot({path:out+'/award-'+shown+'.png'});awards=shown;await p.waitForTimeout(4200);}
  if(awards===1&&!undoChecked){
   await p.evaluate(async()=>{const c=await System.import('cc'),n=c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.name==='undo');n.node.emit(c.Button.EventType.CLICK);});
   const undone=await p.evaluate(()=>window.jigsawStatus());
   assert.deepEqual(undone.goals,[true,true]);assert.deepEqual(undone.badges,['hamster-shadow','parrot-shadow']);assert.ok(undone.labels.includes(String(38-i)));
   let cell=m.from;await p.mouse.move(...points[cell]);await p.mouse.down();
   for(const [dx,dy] of m.route){cell+=dx+8*dy;await p.mouse.move(...points[cell],{steps:3});}
   await p.mouse.up();await p.waitForTimeout(4900);undoChecked=true;
  }
  const s=await p.evaluate(()=>window.jigsawStatus());assert.ok(s.labels.includes(String(37-i)),JSON.stringify(s));
 }
 const final=await p.evaluate(()=>({status:window.jigsawStatus(),poses:window.poses.map(s=>[...s])}));console.log(JSON.stringify(final));
 const stops=await p.evaluate(()=>window.goalStops);assert.ok(stops.length>=2&&stops.every(x=>typeof x==='number'&&x<.01),'silhouette must hide exactly at landing: '+JSON.stringify(stops));
 assert.deepEqual(final.status.goals,[false,false]);assert.deepEqual(final.status.badges,['hamster11','parrot11']);assert.ok(!final.status.labels.some(s=>s.endsWith('/2')));assert.ok(final.poses.every((s,i)=>s.length===1&&s[0]===['hamster11','parrot11'][i]));await p.screenshot({path:out+'/completed.png'});
 }
}finally{await browser.close();}
