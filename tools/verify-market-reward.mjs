import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initial} from '../assets/scripts/features/merge/MergeRules.ts';
import {newWeek} from '../assets/scripts/features/kitchen/FirstWeek.ts';
import {work} from '../assets/scripts/features/kitchen/TownRules.ts';

const configId=JSON.parse(await readFile('assets/resources/config/framework.json.meta')).uuid;
const sale=work({...newWeek(),choices:[0,0,0,0],bag:{'菜园青菜':3}},10,5,{kind:'serve',items:['菜园青菜','菜园青菜']});
const sample={...initial(Date.now()),week:sale.week,peanuts:sale.peanuts};
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 for(const release of [true,false]){
  const page=await browser.newPage({viewport:{width:760,height:1330}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({sample})=>{
   const key='minicooking.merge.v1';
   if(!localStorage.getItem(key)){localStorage.setItem(key,JSON.stringify(sample));localStorage.setItem('minicooking.home-clock.v1',String(4*720000));}
   let offset=0;const now=Date.now.bind(Date);Date.now=()=>now()+offset;
   const sdk=window.marketSdk={shows:0,requests:0,close:null,error:null,advance:()=>offset+=720000};
   sdk.wx={getAccountInfoSync:()=>({miniProgram:{envVersion:'release'}}),createRewardedVideoAd:({adUnitId})=>{
    if(adUnitId!=='local-market-fixture')throw Error('Wrong fixture');
    sdk.requests++;
    return {load:async()=>{},show:async()=>{sdk.shows++;},onClose:fn=>sdk.close=fn,offClose:fn=>{if(sdk.close===fn)sdk.close=null;},
     onError:fn=>sdk.error=fn,offError:fn=>{if(sdk.error===fn)sdk.error=null;}};
   }};
  },{sample});
  if(release)await page.route('**/'+configId+'.json',async route=>{
   const response=await route.fetch(),value=await response.json();
   value.json.wechatRewardedAdUnitId='local-market-fixture';
   // Only this browser context receives a simulated release SDK and config after Creator initializes its web engine.
   await page.evaluate(()=>{window.wx=window.marketSdk.wx;});
   await route.fulfill({response,json:value});
  });
  async function ready(){
   await page.waitForFunction(()=>window.System);
   await page.evaluate(async()=>{window.C=await System.import('cc');});
   await page.waitForFunction(()=>window.C.director.getScene()?.getComponentsInChildren(window.C.UITransform).some(t=>t.node.name==='HomeClock'&&t.node.activeInHierarchy),undefined,{timeout:60000});
   await page.evaluate(()=>{const app=window.C.director.getScene().getChildByName('Canvas').components.find(c=>c.ui&&c.packs);return app.ui.go('home-outing');});
  }
  const active=name=>page.waitForFunction(name=>window.C.director.getScene().getComponentsInChildren(window.C.UITransform).some(t=>t.node.name===name&&t.node.activeInHierarchy),name);
  async function click(name){
   await active(name);
   const point=await page.evaluate(name=>{
    const c=window.C,scene=c.director.getScene(),t=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name===name&&t.node.activeInHierarchy);
    const screen=scene.getComponentInChildren(c.Canvas).cameraComponent.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3()));
    const cv=document.querySelector('#GameCanvas'),box=cv.getBoundingClientRect();
    return [box.x+screen.x*box.width/cv.width,box.y+(cv.height-screen.y)*box.height/cv.height];
   },name);
   await page.mouse.click(...point);
  }
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')));
  await page.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});await ready();
  await click('TownSign-market');await active('MarketTip');
  const button=await page.evaluate(()=>{const c=window.C,n=c.director.getScene().getComponentsInChildren(c.Button).find(b=>b.node.name==='MarketTip').node;return {icon:!!n.getChildByName('RewardVideoIcon'),title:n.getComponentInChildren(c.Label).string};});
  assert.ok(button.icon);assert.equal(button.title.includes('测试'),!release);
  if(release){
   for(const [i,event] of ['cancel','error'].entries()){
    await click('MarketTip');await page.waitForFunction(n=>window.marketSdk.shows===n,i+1);
    await page.evaluate(event=>{const s=window.marketSdk;if(event==='cancel')s.close({isEnded:false});else s.error({errMsg:'no fill in simulation'});},event);
    await active('MarketTip');
    assert.equal((await read()).peanuts,sale.peanuts);assert.equal((await read()).week.stall.claimed,false);
   }
  }
  await click('MarketTip');
  if(release){
   await page.waitForFunction(()=>window.marketSdk.shows===3);
   await page.evaluate(()=>{window.marketSdk.advance();window.oldClose=window.marketSdk.close;});
   await click('LeavePlace');await click('TownSign-market');await active('MarketGrade');
   const blocked=await page.evaluate(()=>!window.C.director.getScene().getComponentsInChildren(window.C.Button).some(b=>['MarketTip','StartStall'].includes(b.node.name)&&b.node.activeInHierarchy));
   assert.ok(blocked,'Previous receipt still settling');
   await page.evaluate(()=>{window.oldClose({isEnded:true});window.oldClose({isEnded:true});});
   await active('StartStall');
   assert.equal(await page.evaluate(()=>window.marketSdk.requests),1);
  }else{
   await click('ReceiptDone');
   await page.waitForFunction(()=>!window.C.director.getScene().getComponentsInChildren(window.C.Button).some(b=>b.node.name==='ReceiptDone'&&b.node.activeInHierarchy));
   await click('MarketGrade');
  }
  let state=await read();assert.equal(state.peanuts,sale.peanuts+sale.week.stall.tip);assert.equal(state.week.stall.claimed,true);
  await page.reload({waitUntil:'domcontentloaded'});await ready();await click('TownSign-market');await active('MarketGrade');
  state=await read();assert.equal(state.peanuts,sale.peanuts+sale.week.stall.tip);
  assert.equal(await page.evaluate(()=>window.C.director.getScene().getComponentsInChildren(window.C.Button).some(b=>b.node.name==='MarketTip'&&b.node.activeInHierarchy)),false);
  assert.deepEqual(errors,[]);await page.close();
  console.log(release?'模拟微信正式回调：取消、错误、跨日重进、双回调、重启均通过':'Creator 测试免广告：标记、一次发奖及重启通过');
 }
}finally{await browser.close();}
