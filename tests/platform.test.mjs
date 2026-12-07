import test from 'node:test';import assert from 'node:assert/strict';
import {createPlatform} from '../assets/scripts/framework/platform/PlatformAdapter.ts';
import {validateConfig} from '../assets/scripts/app/GameConfig.ts';
test('platform declares missing capabilities and never fabricates login or ad success',async()=>{const web=createPlatform({});assert.equal(web.kind,'web');assert.equal((await web.login()).ok,false);assert.equal((await web.showRewardedAd()).ok,false);assert.equal((await web.share('hi')).ok,false);const wx=createPlatform({wx:{shareAppMessage:()=>{}}});assert.equal(wx.kind,'wechat');assert.deepEqual(await wx.share('hi'),{ok:true,status:'requested'});});
test('platform SDK failure is reported and dimensions/config are validated',async()=>{const tt=createPlatform({tt:{shareAppMessage:()=>{throw Error('sdk failed');}}});assert.equal((await tt.share('x')).ok,false);assert.equal(validateConfig({version:1,namespace:'test-game',width:720,height:1280,title:'游戏框架'}).width,720);for(const width of [0,NaN,99999])assert.throws(()=>validateConfig({version:1,namespace:'test-game',width,height:1280,title:'x'}));assert.throws(()=>validateConfig({version:1,namespace:'test-game',width:720,height:1280,title:''}));});

test('test channels bypass all ads; release and unknown WeChat channels require the SDK',async()=>{
 for(const version of ['develop','trial','release',undefined]){
  const platform=createPlatform({wx:{getAccountInfoSync:()=>({miniProgram:{envVersion:version}})},testBuild:true});
  const expected=['develop','trial'].includes(version);
  assert.equal(platform.testRewards,expected);
  const reward=await platform.showRewardedAd();assert.equal(reward.ok,expected);
  if(expected)assert.equal(reward.message,'测试版免广告');
 }
 const preview=createPlatform({testBuild:true});
 const [first,second]=await Promise.all([preview.showRewardedAd(),preview.showRewardedAd()]);
 assert.equal(first.ok,true);assert.equal(second.ok,false);
 assert.equal((await preview.showRewardedAd()).ok,true);
});

test('正式 SDK 仅在展示成功、完整关闭后结算；并发、提前关闭、错误及过期回调均可重试',async()=>{
 const closed=new Set(),errors=new Set();
 let showCount=0,created=0,load=async()=>{},show=async()=>{};
 const options=[];
 const platform=createPlatform({wechatRewardedAdUnitId:'local-fixture',wx:{
  getAccountInfoSync:()=>({miniProgram:{envVersion:'release'}}),
  createRewardedVideoAd:input=>{
   created++;options.push(input);
   return {load:()=>load(),show:()=>{showCount++;return show();},
    onClose:fn=>closed.add(fn),offClose:fn=>closed.delete(fn),onError:fn=>errors.add(fn),offError:fn=>errors.delete(fn)};
  }
 }});
 const next=async()=>{await Promise.resolve();await Promise.resolve();};
 assert.equal(platform.testRewards,false);assert.equal(platform.canShowRewardedAd,true);
 let attempt=platform.showRewardedAd();await next();
 assert.equal((await platform.showRewardedAd()).ok,false);const first=[...closed][0];
 first({isEnded:false});assert.equal((await attempt).status,'cancelled');
 assert.equal(closed.size,0);assert.equal(errors.size,0);
 attempt=platform.showRewardedAd();await next();first({isEnded:true});
 [...errors][0]('no fill');assert.equal((await attempt).status,'failed');
 let release;
 load=()=>new Promise(done=>release=done);attempt=platform.showRewardedAd();
 const previous=showCount;[...errors][0]('load interrupted');release();await next();
 assert.equal((await attempt).status,'failed');assert.equal(showCount,previous);
 load=async()=>{};let rejectShow;show=()=>new Promise((_,reject)=>rejectShow=reject);
 attempt=platform.showRewardedAd();await next();[...closed][0]({isEnded:true});rejectShow(Error('display failed'));
 assert.equal((await attempt).status,'failed');
 show=async()=>{};attempt=platform.showRewardedAd();await next();const last=[...closed][0];last({isEnded:true});last({isEnded:true});
 assert.equal((await attempt).status,'completed');
 assert.equal(created,1);assert.deepEqual(options,[{adUnitId:'local-fixture'}]);
 assert.equal(closed.size,0);assert.equal(errors.size,0);
 const noId=createPlatform({wx:{createRewardedVideoAd:()=>assert.fail('unexpected SDK call')}});
 assert.equal(noId.canShowRewardedAd,false);assert.equal((await noId.showRewardedAd()).status,'unsupported');
});
