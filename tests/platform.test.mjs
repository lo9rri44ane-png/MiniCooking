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
