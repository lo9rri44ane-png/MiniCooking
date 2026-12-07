import assert from 'node:assert/strict';
import {access,readFile,readdir} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {APP_ID,MAIN_LIMIT,TOTAL_LIMIT,bundleConfig,digest,filesBelow,missingSourceAssets,packageSizes,readJson,sourceAssets,versionedIds} from './wechat-resources.mjs';
import {sourceSignature} from './source-signature.mjs';

export async function verifyAssetTable(directory,config,kind,relocated=new Map()){
 const expected=versionedIds(config,kind),found=new Set();
 const folder=join(directory,config[kind+'Base']||kind);
 let files;
 try{files=await filesBelow(folder);}catch(e){if(e.code==='ENOENT')files=[];else throw e;}
 if(kind==='native')for(const id of expected.keys())if(relocated.has(id)){files.push(relocated.get(id));relocated.delete(id);}
 for(const path of files){
  const match=/^([^.]+)\.([a-f0-9]{5})\.[^.]+$/.exec(basename(path));
  assert.ok(match,'Unversioned asset '+path);
  const [,uuid,version]=match;
  assert.equal(basename(dirname(path)),uuid.slice(0,2),'Wrong asset directory '+path);
  assert.equal(expected.get(uuid),version,'Asset version missing from '+config.name+' manifest: '+path);
  assert.ok(!found.has(uuid),'Duplicate '+kind+' file '+uuid);
  assert.equal(digest(await readFile(path)),version,'File hash mismatch '+path);
  found.add(uuid);
 }
 for(const id of expected.keys())assert.ok(found.has(id),'Missing '+kind+' file '+id+' in '+directory);
 return found.size;
}

export async function verifyWechatPackage(root,{historical=false}={}){
 const game=await readJson(join(root,'game.json')),project=await readJson(join(root,'project.config.json'));
 assert.equal(project.appid,APP_ID);
 assert.equal(project.compileType,'game');
 const settingsFiles=(await readdir(join(root,'src'))).filter(p=>/^settings\.[a-f0-9]+\.json$/.test(p));
 assert.equal(settingsFiles.length,1,'Expected one versioned settings file');
 const settingsName=settingsFiles[0],settingsText=await readFile(join(root,'src',settingsName));
 assert.equal(settingsName,'settings.'+digest(settingsText)+'.json','Settings version mismatch');
 const settings=JSON.parse(settingsText),names=game.subpackages.map(p=>p.name);
 const boot=await readFile(join(root,'game.js'),'utf8'),app=boot.match(/\.\/(application\.[0-9a-f]+\.js)/)?.[1];
 assert.ok(app,'Missing Creator application entry');
 assert.ok((await readFile(join(root,app),'utf8')).includes(settingsName),'Application references a different settings file');
 assert.equal(settings.assets.server,'');
 assert.deepEqual(settings.assets.remoteBundles,[]);
 const media=game.subpackages.filter(p=>p.name.startsWith('media-')),bundles=game.subpackages.filter(p=>!p.name.startsWith('media-'));
 assert.deepEqual([...settings.assets.subpackages].sort(),bundles.map(p=>p.name).sort(),'Creator/WeChat bundle lists differ');
 assert.equal(new Set(names).size,names.length,'Duplicate subpackage');
 assert.ok(names.includes('resources')&&names.includes('main'),'Missing local resources or logic package');
 const sizes=await packageSizes(root,game.subpackages);
 assert.ok(sizes.mainBytes<=MAIN_LIMIT,'Main package exceeds project budget: '+sizes.mainBytes);
 assert.ok(sizes.totalBytes<=TOTAL_LIMIT,'Total exceeds project budget: '+sizes.totalBytes);
 const relocated=new Map();
 if(media.length){
  assert.ok(boot.includes("require('./local-media.js')(cc.assetManager, wx, require('./local-media-map.js'))"),'Missing local media loader');
  await access(join(root,'local-media.js'));
  const mapText=await readFile(join(root,'local-media-map.js'),'utf8');
  const byId=JSON.parse(mapText.replace(/^module\.exports=/,'').replace(/;\s*$/,''));
  for(const part of media){
   assert.equal(part.root,'subpackages/'+part.name+'/');
   await access(join(root,part.root,'game.js'));
   for(const path of await filesBelow(join(root,part.root,'native'))){
    const id=basename(path).split('.')[0];
    assert.equal(byId[id],part.name,'Wrong WeChat media route '+id);
    assert.ok(!relocated.has(id),'Duplicate local media '+id);relocated.set(id,path);
   }
  }
  assert.equal(relocated.size,Object.keys(byId).length,'WeChat media map points to absent files');
 }
 const routedAssets=relocated.size;
 let nativeHashesVerified=0,importHashesVerified=0;
 const configs=[];
 for(const part of bundles){
  const dir=join(root,part.root),version=settings.assets.bundleVers[part.name],config=await bundleConfig(dir);
  await access(join(dir,'config.'+version+'.json'));
  assert.equal(config.name,part.name,'Bundle name mismatch');
  await access(join(dir,'index.'+version+'.js'));
  const entry=await readFile(join(dir,'game.js'),'utf8');
  assert.ok(entry.includes('index.'+version+'.js'),'Entry point references wrong version for '+part.name);
  importHashesVerified+=await verifyAssetTable(dir,config,'import');
  nativeHashesVerified+=await verifyAssetTable(dir,config,'native',relocated);
  configs.push(config);
 }
 assert.equal(relocated.size,0,'Media files without a Creator native manifest entry');
 const inventory=await sourceAssets(),missing=missingSourceAssets(inventory,configs);
 if(!historical){
  assert.equal(missing.length,0,'Package omits '+missing.length+' current assets, including '+missing.slice(0,8).map(a=>a.name).join(', '));
  const stamp=await readJson(join(root,'wechat-source.json'));
  assert.equal(stamp.sourceSignature,await sourceSignature(),'Workspace changed since this package was prepared');
 }
 return {project:root,historical,sourceAssets:inventory.length,missingCurrentAssets:missing.length,...sizes,routedAssets,importHashesVerified,nativeHashesVerified};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2),historical=args.includes('--historical'),root=args.find(arg=>!arg.startsWith('--'))??'build/wechatgame-local';
 try{console.log(JSON.stringify(await verifyWechatPackage(root,{historical}),null,2));}
 catch(e){console.error(e.code==='ENOENT'?`缺少微信产物或清单文件 ${e.path}。源码检查使用 npm run verify:wechat:source。`:e.message);process.exitCode=1;}
}
