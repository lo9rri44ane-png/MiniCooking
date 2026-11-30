import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {prepareField} from '../assets/scripts/features/harvest/HarvestCampaign.ts';
const config=JSON.parse(await fs.readFile('assets/resources/art/latest/harvest/butterfly/campaign.json'));
const level=prepareField(config[0]);
const out='docs/verification/harvest/bag-v3';
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']});
try{
 const p=await browser.newPage({viewport:{width:500,height:880}});
 await p.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
 async function click(name){
  for(let i=0;i<400;i++){
   if(await p.evaluate(async name=>{if(!window.System)return false;const c=await System.import('cc'),b=c.director?.getScene()?.getComponentsInChildren(c.Button).find(b=>b.node.activeInHierarchy&&b.node.getComponentInChildren(c.Label)?.string===name);if(!b)return false;b.node.emit(c.Button.EventType.CLICK);return true;},name))return;
   await p.waitForTimeout(200);
  }throw Error(name);
 }
 await click('仓鼠囤粮');await click('第1关 · 嫩芽');
 let basis;
 for(let i=0;i<100&&!basis;i++){basis=await p.evaluate(async()=>{
  const c=await System.import('cc'),s=c.director.getScene(),pg=s.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HarvestPage');
  if(!pg)return null;
  const actor=pg.node.getChildByName('GardenBed').getChildByName('Gatherer');
  window.harvestPose=()=>[actor.position.x,actor.position.y-16];
  const jar=pg.node.getChildByName('Jar-0'),cork=jar.getChildByName('cork'),number=jar.getComponentInChildren(c.Label);
  window.jarLog=[];let last='';
  function observe(){if(!jar.isValid)return;let state=JSON.stringify([number.string,number.node.active,cork.active,Math.round(jar.angle),Math.round(jar.getComponent(c.UIOpacity).opacity)]);if(state!==last){window.jarLog.push(JSON.parse(state));last=state;}requestAnimationFrame(observe);}observe();
  const cam=s.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();
  const screen=(x,y)=>{const w=cam.worldToScreen(pg.convertToWorldSpaceAR(new c.Vec3(x,y)));return [r.x+w.x*r.width/cv.width,r.y+(cv.height-w.y)*r.height/cv.height];};
  return [screen(0,32),screen(.94,32+.94)];
 });if(!basis)await p.waitForTimeout(100);}
 const [[cx,cy],[sx,sy]]=basis;
 async function move(x,y){await p.mouse.move(cx+x*(sx-cx),cy+y*(sy-cy));for(let t=0;t<160;t++){let [a,b]=await p.evaluate(()=>window.harvestPose());if(Math.abs(x-a)<2.5&&Math.abs(y-b)<4.1)return;await p.waitForTimeout(35);}throw Error('reach '+[x,y]);}
 await p.mouse.move(cx-296*(sx-cx),cy-206*(sy-cy));await p.mouse.down();
 await move(-308,-218);
 const color=level.lanes[0][0].color,target=level.lanes[0][0].size;
 const choices=level.plants.filter(q=>q.color===color).sort((a,b)=>b.y-a.y||a.x-b.x).slice(0,target);
 const session=await p.context().newCDPSession(p);let seq=0;const saves=[];
 session.on('Page.screencastFrame',frame=>{void session.send('Page.screencastFrameAck',{sessionId:frame.sessionId});saves.push(fs.writeFile(out+'/seal-'+String(seq++).padStart(3,'0')+'.jpg',Buffer.from(frame.data,'base64')));});
 let lastY=-218;
 for(const [i,q] of choices.entries()){
  const x=q.x-308,y=398-q.y,lane=x-level.pitch/2;
  if(i===0)await move(lane,lastY);
  else {const prior=choices[i-1].x-308;await move(prior-level.pitch/2,lastY);await move(prior-level.pitch/2,lastY-level.pitch/2);await move(lane,lastY-level.pitch/2);}
  await move(lane,y); if(i===choices.length-1)await session.send('Page.startScreencast',{format:'jpeg',quality:88,everyNthFrame:1}); await move(x,y);lastY=y;
 }
 await p.mouse.up();await p.waitForTimeout(1900);
 session.removeAllListeners('Page.screencastFrame');await session.send('Page.stopScreencast');await Promise.all(saves);
 const log=await p.evaluate(()=>window.jarLog);
 assert.ok(log.some(v=>v[0]==='0'&&v[1]&&!v[2]));
 assert.ok(log.some(v=>!v[1]&&v[2]));
 assert.ok(log.some(v=>v[2]&&v[3]!==0));
 assert.ok(log.some(v=>v[2]&&v[4]<255));
 await fs.writeFile(out+'/seal-log.json',JSON.stringify(log));
 console.log('observed count zero, hide, cork, shake, fade',target);
}finally{await browser.close();}
