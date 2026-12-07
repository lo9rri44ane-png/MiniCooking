import assert from 'node:assert/strict';
import {access,copyFile,cp,mkdir,mkdtemp,readFile,readdir,rename,writeFile} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundleConfig,digest,filesBelow,mediaPackage,missingSourceAssets,readJson,sourceAssets} from './wechat-resources.mjs';
import {verifyWechatPackage} from './verify-wechat-package.mjs';

// Keep the prepared input available for a retry. Only a fully checked release copy gets the requested name.
const build=resolve('build'),prepared=resolve(process.argv[2]??'build/wechatgame-dev'),dest=resolve(process.argv[3]??'build/wechatgame-local');
assert.equal(dirname(prepared),build);assert.equal(dirname(dest),build);assert.notEqual(prepared,dest);
for(const file of [dest,dest+'-audit.json']){
 try{await access(file);throw Error('Output already exists: '+file);}catch(e){if(e.code!=='ENOENT')throw e;}
}
const inventory=await sourceAssets(),sources=new Map(inventory.map(a=>[a.uuid,a.name]));
const originalGame=await readJson(join(prepared,'game.json')),configs=await Promise.all(originalGame.subpackages.map(p=>bundleConfig(join(prepared,p.root))));
const missing=missingSourceAssets(inventory,configs);
assert.equal(missing.length,0,'Prepared copy omits '+missing.length+' current assets');
const root=await mkdtemp(join(build,'.wechat-final-'));console.log('Checking a new copy in '+root);
await cp(prepared,root,{recursive:true});
const game=await readJson(join(root,'game.json')),byId={},groups=new Set();
for(const pack of game.subpackages){
 const folder=join(root,pack.root,'native');
 let paths;try{paths=await filesBelow(folder);}catch(e){if(e.code==='ENOENT')continue;throw e;}
 for(const path of paths){
  const file=basename(path),[id]=file.split('.'),asset=sources.get(id);
  if(!asset)continue;
  const name=mediaPackage(asset);if(!name)continue;
  assert.ok(!byId[id],'Duplicate media UUID '+id);
  const target=join(root,'subpackages',name,'native',id.slice(0,2));
  await mkdir(target,{recursive:true});await rename(path,join(target,file));
  byId[id]=name;groups.add(name);
 }
}
for(const name of [...groups].sort()){
 const subdir='subpackages/'+name+'/';
 await writeFile(join(root,subdir,'game.js'),'// Local game media.\n');
 game.subpackages.push({name,root:subdir});
}
await writeFile(join(root,'local-media-map.js'),'module.exports='+JSON.stringify(byId)+';\n');
await copyFile(fileURLToPath(new URL('./wechat-media.cjs',import.meta.url)),join(root,'local-media.js'));
await writeFile(join(root,'game.json'),JSON.stringify(game,null,2));

const src=join(root,'src'),settingsName=(await readdir(src)).find(n=>/^settings\.[^.]+\.json$/.test(n)),settings=await readFile(join(src,settingsName));
const settingsNew='settings.'+digest(settings)+'.json';
if(settingsNew!==settingsName)await rename(join(src,settingsName),join(src,settingsNew));
const gamePath=join(root,'game.js'),gameText=await readFile(gamePath,'utf8'),applicationFile=gameText.match(/\.\/(application\.[0-9a-f]+\.js)/)?.[1];
assert.ok(applicationFile,'Unknown Creator bootstrap');
const applicationText=await readFile(join(root,applicationFile),'utf8');
assert.ok(applicationText.includes(settingsName),'Bootstrap references a different settings file');
const readyApplication=applicationText.replaceAll(settingsName,settingsNew),nextApp='application.'+digest(readyApplication)+'.js';
await writeFile(join(root,applicationFile),readyApplication);
if(nextApp!==applicationFile)await rename(join(root,applicationFile),join(root,nextApp));
const init='return application.init(cc);';assert.equal(gameText.split(init).length,2,'Unexpected Creator game.js');
const boot=gameText.replaceAll(applicationFile,nextApp).replace(init,"require('./local-media.js')(cc.assetManager, wx, require('./local-media-map.js'));\n        "+init);
await writeFile(gamePath,boot);
const report=await verifyWechatPackage(root);
await rename(root,dest);report.project=dest;
await writeFile(dest+'-audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
