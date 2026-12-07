import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import install from '../tools/wechat-media.cjs';
import {digest,expandId,mediaPackage,missingSourceAssets,sourceAssets} from '../tools/wechat-resources.mjs';
import {verifyAssetTable} from '../tools/verify-wechat-package.mjs';

test('source inventory reports a public file waiting for Creator import',async()=>{
 const root=await mkdtemp(join(tmpdir(),'minicooking-unregistered-'));
 try{
  const dir=join(root,'resources');await mkdir(dir);await writeFile(join(dir,'waiting.png'),'fixture');
  await assert.rejects(sourceAssets(root),/Creator metadata missing for resources\/waiting.png/);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('native media URLs and lazy package loads apply to direct loads and nested/preloaded dependencies',async()=>{
 let transform,load,preload;
 const manager={transformPipeline:{append:f=>transform=f},pipeline:{insert:(f,i)=>{assert.equal(i,1);load=f;}},fetchPipeline:{insert:(f,i)=>{assert.equal(i,1);preload=f;}}};
 const requests=[];
 install(manager,{loadSubpackage:r=>requests.push(r)},{'ab-test':'media-merge'});
 const item={isNative:true,url:'subpackages/resources/native/ab/ab-test.12345.png'};
 const metadata={isNative:false,url:'subpackages/resources/import/ab/ab-test.12345.json'};
 const shared={isNative:true,url:'subpackages/resources/native/ab/ab-home.22222.jpg'};
 const task={input:[item,metadata,shared]};transform(task);
 assert.equal(task.output,task.input);
 assert.equal(item.url,'subpackages/media-merge/native/ab/ab-test.12345.png');
 assert.match(metadata.url,/resources\/import/);assert.match(shared.url,/resources\/native/);
 const run=pipe=>new Promise((done,fail)=>pipe(task,error=>error?fail(error):done()));
 const failures=[run(load),run(preload)];
 assert.equal(requests.length,1);
 requests[0].fail({errMsg:'offline'});
 for(const result of await Promise.allSettled(failures)){assert.equal(result.status,'rejected');assert.match(result.reason.message,/offline/);}
 const retry=run(preload);assert.equal(requests[1].name,'media-merge');requests[1].success();await retry;
 await run(load);assert.equal(requests.length,2);
});

test('package coverage requires the public path and the SpriteFrame UUID',()=>{
 const uuid='00112233-4455-6677-8899-aabbccddeeff',spriteUuid=uuid+'@f9941';
 const short='00'+Buffer.from('112233445566778899aabbccddeeff','hex').toString('base64');
 assert.equal(expandId(short+'@f9941'),spriteUuid);
 const asset={uuid,spriteUuid,resourcePath:'art/latest/home/town'};
 const config={name:'resources',uuids:[short,short+'@f9941'],paths:{0:[asset.resourcePath],1:[asset.resourcePath+'/spriteFrame']}};
 assert.deepEqual(missingSourceAssets([asset],[config]),[]);
 config.paths[1]=['some/old/name/spriteFrame'];assert.deepEqual(missingSourceAssets([asset],[config]),[asset]);
 assert.equal(mediaPackage('resources/art/latest/home/town.jpg'),'media-town');
 assert.equal(mediaPackage('resources/art/latest/home/outing/market.jpg'),'media-market');
 assert.equal(mediaPackage('resources/art/latest/home/outing/night-house.png'),'media-town');
 assert.equal(mediaPackage('resources/art/latest/home/outing/night-counter.jpg'),'media-night');
 assert.equal(mediaPackage('resources/art/latest/bubble/burst.png'),'media-bubble');
 assert.equal(mediaPackage('resources/art/latest/board/board_6.png'),null);
});

test('native manifest fails on missing payload, wrong version, or bytes that changed under the same name',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'wechat-native-'));
 try{
  const source=Buffer.from('test media'),ver=digest(source),id='ab01';
  const config={name:'resources',uuids:[id],versions:{native:[0,ver]}};
  await assert.rejects(verifyAssetTable(dir,config,'native'),/Missing native file/);
  const media=join(dir,'native','ab');await mkdir(media,{recursive:true});const path=join(media,id+'.'+ver+'.png');await writeFile(path,source);
  assert.equal(await verifyAssetTable(dir,config,'native'),1);
  await writeFile(path,'changed');await assert.rejects(verifyAssetTable(dir,config,'native'),/hash mismatch/);
  config.versions.native[1]='fffff';await assert.rejects(verifyAssetTable(dir,config,'native'),/manifest/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('local packaging keeps its input, relocates declared media, and rejects later source changes',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wechat-local-fixture-'));
 const tool=name=>fileURLToPath(new URL('../tools/'+name,import.meta.url));
 const run=(name,...args)=>promisify(execFile)(process.execPath,[tool(name),...args],{cwd:root});
 const put=async(path,data)=>{const file=join(root,path);await mkdir(dirname(file),{recursive:true});await writeFile(file,data);};
 const json=(p,v)=>put(p,JSON.stringify(v));
 try{
  const key='art/latest/home/outing/market',asset='assets/resources/'+key+'.jpg';
  const image=await readFile(asset),meta=JSON.parse(await readFile(asset+'.meta')),id=meta.uuid;
  const sprite=Object.values(meta.subMetas).find(m=>m.importer==='sprite-frame').uuid;
  await put(asset,image);await json(asset+'.meta',meta);
  await json('package.json',{});for(const n of ['engine','project','builder'])await json('settings/v2/packages/'+n+'.json',{});
  const raw='build/wechatgame',bundleVers={},file=id+'.'+digest(image)+'.jpg';
  for(const name of ['main','resources']){
   const resources=name==='resources',config={name,uuids:resources?[id,sprite]:[],paths:resources?{0:[key],1:[key+'/spriteFrame']}:{},versions:{import:[],native:resources?[0,digest(image)]:[]}};
   const ver=digest(JSON.stringify(config)),base=raw+'/assets/'+name+'/';bundleVers[name]=ver;
   await json(base+'config.'+ver+'.json',config);await put(base+'index.'+ver+'.js','');
   if(resources)await put(base+'native/'+id.slice(0,2)+'/'+file,image);
  }
  const settings={assets:{bundleVers,remoteBundles:[],subpackages:[]}},settingsName='settings.'+digest(JSON.stringify(settings))+'.json';
  await json(raw+'/src/'+settingsName,settings);
  await json(raw+'/project.config.json',{compileType:'game',appid:'wx18786e6d01c6cc22'});await json(raw+'/game.json',{});
  await put(raw+'/application.abcde.js',"const path='src/"+settingsName+"';");
  await put(raw+'/game.js',"System.import('./application.abcde.js');function init(){return application.init(cc);}");
  await run('package-wechat-local.mjs');await run('finalize-wechat-local.mjs');
  const verified=JSON.parse((await run('verify-wechat-package.mjs')).stdout);
  assert.equal(verified.routedAssets,1);assert.equal(verified.nativeHashesVerified,1);assert.equal(verified.missingCurrentAssets,0);
  for(const dir of ['wechatgame/assets/resources','wechatgame-dev/subpackages/resources','wechatgame-local/subpackages/media-market']){
   assert.deepEqual(await readFile(join(root,'build',dir,'native',id.slice(0,2),file)),image);
  }
  await put(asset,Buffer.from('later replacement'));
  await assert.rejects(run('verify-wechat-package.mjs'),/Workspace changed/);
 }finally{await rm(root,{recursive:true,force:true});}
});
