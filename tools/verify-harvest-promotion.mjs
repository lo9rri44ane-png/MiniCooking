import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='docs/verification/harvest/promotion';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const p=await browser.newPage({viewport:{width:500,height:880}});
 await p.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
 for(const title of ['选择玩法','仓鼠囤粮','第1关 · 嫩芽']){
  let clicked=false;
  for(let k=0;k<450&&!clicked;k++){
   clicked=await p.evaluate(async name=>{if(!window.System)return false;const c=await System.import('cc'),b=c.director?.getScene()?.getComponentsInChildren(c.Button).find(b=>b.node.activeInHierarchy&&b.node.getComponentInChildren(c.Label)?.string===name);if(!b)return false;b.node.emit(c.Button.EventType.CLICK);return true;},title);
   if(!clicked)await p.waitForTimeout(200);
  }assert.ok(clicked,title);
 }
 let loaded=false;
 for(let k=0;k<200&&!loaded;k++){
  loaded=await p.evaluate(async()=>{const c=await System.import('cc');return c.director.getScene()?.getComponentsInChildren(c.UITransform).some(t=>t.node.name==='WaitingJar-0');});
  if(!loaded)await p.waitForTimeout(200);
 }assert.ok(loaded,'waiting row');
 const basis=await p.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene(),page=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='HarvestPage');
  const slots=[0,1,2].map(i=>({jar:page.node.getChildByName('Jar-'+i),wait:page.node.getChildByName('WaitingJarWindow').getChildByName('WaitingJar-'+i),wasMoving:false}));
  window.events={sealed:false,moving:false,arrived:false};
  function frame(){for(const slot of slots){
    const {jar,wait}=slot;if(jar.getChildByName('cork').active)window.events.sealed=true;
    if(wait.active&&wait.position.y>-649&&wait.position.y<-373){window.events.moving=true;slot.wasMoving=true;}
    if(slot.wasMoving&&wait.position.y===-652&&jar.active&&jar.getComponent(c.UIOpacity).opacity===255)window.events.arrived=true;
  }requestAnimationFrame(frame);}frame();
  const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();
  function point(x,y){const v=cam.worldToScreen(page.convertToWorldSpaceAR(new c.Vec3(x,y)));return [r.x+v.x*r.width/cv.width,r.y+(cv.height-v.y)*r.height/cv.height];}
  return [point(-322,457),point(322,457),point(-322,-18)];
 });
 await p.screenshot({path:out+'/waiting.png'});
 const [[left,top],[right],[,bottom]]=basis;
 await p.mouse.move(left,top);await p.mouse.down();
 for(let row=0;row<13;row++){
  const y=top+(bottom-top)*row/12;
  await p.mouse.move(row%2?right:left,y,{steps:3});
  for(let part=1;part<=8;part++){
   const t=(row%2?8-part:part)/8;await p.mouse.move(left+(right-left)*t,y);
   await p.waitForTimeout(140);
  }
  if(await p.evaluate(()=>window.events.arrived))break;
  await p.waitForTimeout(500);
 }
 await p.mouse.up();await p.waitForFunction(()=>window.events.arrived,null,{timeout:10000});
 const result=await p.evaluate(()=>window.events);assert.ok(result.sealed&&result.moving&&result.arrived);console.log(result);
 await p.screenshot({path:out+'/refilled.png'});
}finally{await browser.close();}
