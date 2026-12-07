import assert from 'node:assert/strict';
import {access,cp,mkdir,mkdtemp,readFile,readdir,rename,writeFile} from 'node:fs/promises';
import {basename,dirname,extname,join,resolve} from 'node:path';
import {APP_ID,bundleConfig,digest,expandId,filesBelow,missingSourceAssets,readJson,sourceAssets,versionedIds} from './wechat-resources.mjs';
import {sourceSignature} from './source-signature.mjs';

const build=resolve('build'),source=resolve(process.argv[2]??'build/wechatgame'),dest=resolve(process.argv[3]??'build/wechatgame-dev');
for(const dir of [source,dest])assert.equal(dirname(dir),build,'Use a direct child of build');
assert.notEqual(source,dest);
for(const file of [dest,dest+'-images.json',dest+'-audit.json',dest+'-audio.json']){
 try{await access(file);throw Error('Output already exists: '+file);}catch(e){if(e.code!=='ENOENT')throw e;}
}
const project=await readJson(join(source,'project.config.json'));assert.equal(project.appid,APP_ID);
const bundles=['resources','main'],configs=await Promise.all(bundles.map(name=>bundleConfig(join(source,'assets',name))));
const signature=await sourceSignature(),inventory=await sourceAssets();
const missing=missingSourceAssets(inventory,configs);
assert.equal(missing.length,0,'Creator build omits '+missing.length+' current assets: '+missing.slice(0,6).map(a=>a.name).join(', '));
const nativeInputs=new Map();
for(const c of configs){
 for(const [id,version] of versionedIds(c,'native'))nativeInputs.set(id,{dir:join(source,'assets',c.name,c.nativeBase||'native'),version});
}
for(const asset of inventory.filter(a=>/\.(png|jpe?g|wav)$/i.test(a.name))){
 const entry=nativeInputs.get(asset.uuid);assert.ok(entry,'Missing native media '+asset.name);
 const file=join(entry.dir,asset.uuid.slice(0,2),asset.uuid+'.'+entry.version+extname(asset.name));
 assert.ok((await readFile(file)).equals(await readFile(join('assets',asset.name))),'Stale or already processed Creator media '+asset.name);
}
const root=await mkdtemp(join(build,'.wechat-prepare-'));
console.log('Preparing a new copy in '+root);
await cp(source,root,{recursive:true});
const settingsName=(await readdir(join(root,'src'))).find(f=>/^settings\.[^.]+\.json$/.test(f));
const settings=await readJson(join(root,'src',settingsName));
assert.deepEqual(settings.assets.remoteBundles??[],[],'Use local Creator bundles');
const game=await readJson(join(root,'game.json'));
assert.equal(game.subpackages?.length??0,0,'Expected the original Creator build before local packaging');
const audit=[];

async function prepareBundle(name,config){
 const folder=join(root,'assets',name),previous=settings.assets.bundleVers[name];
 await access(join(folder,'config.'+previous+'.json'));
 const indexes=kind=>{
  const list=config.versions?.[kind]??[],map=new Map();
  for(let i=0;i<list.length;i+=2){
   const ref=list[i];map.set(expandId(typeof ref==='number'?config.uuids[ref]:ref),i+1);
  }
  return map;
 };
 const natives=indexes('native'),imports=indexes('import');
 let images=[];
 if(natives.size)images=(await filesBelow(join(folder,config.nativeBase||'native'))).filter(p=>p.endsWith('.png'));
 const optimizePng=images.length?(await import('./wechat-images.mjs')).optimizePng:null;
 let cursor=0;
 async function optimize(){
  while(cursor<images.length){
   const path=images[cursor++],[id,old]=basename(path).split('.'),slot=natives.get(id),importSlot=imports.get(id);
   const sourceBytes=await readFile(path);
   assert.equal(config.versions.native[slot],old,'Unlisted PNG '+path);
   let descriptor,descriptorPath,oldImport;
   if(importSlot!==undefined){
    oldImport=config.versions.import[importSlot];
    descriptorPath=join(folder,config.importBase||'import',id.slice(0,2),id+'.'+oldImport+'.json');
    descriptor=await readFile(descriptorPath,'utf8');
   }
   const canChangeFormat=!!descriptor?.includes('cc.ImageAsset')&&descriptor.split('"fmt":"0"').length===2;
   const out=await optimizePng(sourceBytes,{allowJpeg:canChangeFormat});
   if(out.format==='jpg'){
    const next=descriptor.replace('"fmt":"0"','"fmt":"1"'),ver=digest(next);
    await writeFile(descriptorPath,next);
    if(ver!==oldImport)await rename(descriptorPath,join(dirname(descriptorPath),id+'.'+ver+'.json'));
    config.versions.import[importSlot]=ver;
   }
   const version=digest(out.buffer),nextPath=join(dirname(path),id+'.'+version+'.'+out.format);
   await writeFile(path,out.buffer);
   if(nextPath!==path)await rename(path,nextPath);
   config.versions.native[slot]=version;
   audit.push({bundle:name,id,before:sourceBytes.length,after:out.buffer.length,format:out.format,width:out.width,height:out.height,psnr:out.psnr});
  }
 }
 const results=await Promise.allSettled(Array.from({length:3},optimize));
 const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
 const json=JSON.stringify(config),version=digest(json);
 await writeFile(join(folder,'config.'+previous+'.json'),json);
 if(version!==previous){
  await rename(join(folder,'config.'+previous+'.json'),join(folder,'config.'+version+'.json'));
  await rename(join(folder,'index.'+previous+'.js'),join(folder,'index.'+version+'.js'));
 }
 settings.assets.bundleVers[name]=version;
 const output=join(root,'subpackages',name);
 await rename(folder,output);await writeFile(join(output,'game.js'),"require('./index."+version+".js');\n");
}
await mkdir(join(root,'subpackages'),{recursive:true});
for(const [index,name] of bundles.entries())await prepareBundle(name,configs[index]);
game.subpackages=bundles.map(name=>({name,root:'subpackages/'+name+'/'}));
settings.assets.subpackages=bundles;settings.assets.server='';settings.assets.remoteBundles=[];
await writeFile(join(root,'src',settingsName),JSON.stringify(settings));
await writeFile(join(root,'game.json'),JSON.stringify(game,null,2));
assert.equal(await sourceSignature(),signature,'Sources changed while preparing the local package');
await writeFile(join(root,'wechat-source.json'),JSON.stringify({sourceSignature:signature,verifiedOriginalMedia:inventory.filter(a=>/\.(png|jpe?g|wav)$/i.test(a.name)).length}));
await rename(root,dest);
await writeFile(dest+'-images.json',JSON.stringify(audit.sort((a,b)=>a.id.localeCompare(b.id)),null,2));
console.log(JSON.stringify({copy:dest,images:audit.length,inputBytes:audit.reduce((n,a)=>n+a.before,0),outputBytes:audit.reduce((n,a)=>n+a.after,0)}));
