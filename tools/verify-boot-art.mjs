import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const output='art/illustrated-ui/verification';
const config=JSON.parse(await readFile('assets/resources/config/framework.json.meta','utf8')).uuid;
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const context=await browser.newContext({viewport:{width:820,height:1400}});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let resume,held=false;
 const hold=new Promise(resolve=>resume=resolve);
 await page.route('**/*',async route=>{
  if(route.request().url().includes(config)){held=true;await hold;}
  await route.continue();
 });
 await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 const measure=()=>page.evaluate(async()=>{
  if(!window.System)return null;
  const c=await System.import('cc'),scene=c.director?.getScene();
  const root=scene?.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='BootPresentation')?.node;
  if(!root)return null;
  const hud=root.getChildByName('BootHUD'),poster=root.getChildByName('BootPoster');
  const track=hud?.getChildByName('LoadingProgress'),fill=hud?.getChildByName('BootFill');
  if(!track||!fill||!poster||!hud.getChildByName('BootLogo'))return null;
  const shape=n=>{const t=n.getComponent(c.UITransform);return [n.position.x,n.position.y,t.width,t.height];};
  return {track:shape(track),fill:shape(fill),fraction:fill.getComponent(c.Sprite).fillRange,
   number:hud.getChildByName('BootProgressNumber').getComponent(c.Label).string,
   stage:hud.getChildByName('BootLoadingStatus').getComponent(c.Label).string};
 });
 let snapshot;
 for(let i=0;i<300;i++){
  const current=await measure();
  if(current&&held&&current.fraction>0&&current.fraction<1){snapshot=current;break;}
  await page.waitForTimeout(100);
 }
 try{
  assert.ok(snapshot,'未能冻结真实配置请求并观察加载中的海报');
  assert.deepEqual(snapshot.track,snapshot.fill);
  assert.equal(snapshot.number,Math.floor(snapshot.fraction*100)+'%');
  await page.waitForTimeout(350);assert.equal((await measure()).number,snapshot.number);
  await page.locator('#GameCanvas').screenshot({path:output+'/startup.jpg',type:'jpeg',quality:92});
 }finally{resume();}
 await page.waitForFunction(async()=>{
  const c=await System.import('cc');return c.director.getScene()?.getComponentsInChildren(c.UITransform).some(t=>t.node.name==='HomeOuting'&&t.node.activeInHierarchy);
 },undefined,{timeout:60000});
 assert.deepEqual(errors,[]);
 await writeFile(output+'/startup.json',JSON.stringify({...snapshot,resumedAtHome:true,errors},null,2));
 console.log(snapshot);
}finally{await browser.close();}
