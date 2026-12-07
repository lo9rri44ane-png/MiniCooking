import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdir,readFile,stat} from 'node:fs/promises';
import {extname,join,relative,resolve,sep} from 'node:path';

export const APP_ID='wx18786e6d01c6cc22';
export const MAIN_LIMIT=4*1024**2;
export const TOTAL_LIMIT=30*1024**2;
export const digest=data=>createHash('md5').update(data).digest('hex').slice(0,5);
export const readJson=async file=>JSON.parse(await readFile(file,'utf8'));
const slash=path=>path.replaceAll('\\','/');

export function mediaPackage(name){
 const art='resources/art/latest/';
 if(name.startsWith('resources/audio/')){
  const key=name.split('/').at(-1);
  if(['music.wav','click.wav'].includes(key))return null;
  return key.startsWith('music_battle_')?'media-battle-music':'media-effects';
 }
 if(!name.startsWith(art))return null;
 const key=name.slice(art.length);
 if(key.startsWith('home/decor/cabin'))return 'media-cabin';
 if(key.startsWith('home/decor/sea'))return 'media-sea';
 if(key.startsWith('home/wear/'))return 'media-wardrobe';
 if(/^home\/outing\/(garden|seedling)\./.test(key))return 'media-garden';
 if(/^home\/outing\/(fishing|carp|koi|float)\./.test(key))return 'media-fishing';
 if(/^home\/outing\/market\./.test(key))return 'media-market';
 if(/^home\/outing\/night-house\./.test(key))return 'media-town';
 if(/^home\/(?:outing\/)?night[-/]/.test(key))return 'media-night';
 if(/^home\/town[.-]/.test(key))return 'media-town';
 if(/^home\/social\/(item-|meal-)/.test(key))return 'media-week';
 if(key.startsWith('merge/'))return /^merge\/(rabbit|bear|peanut|basket|bread2|berry2)\./.test(key)?null:'media-merge';
 for(const group of ['bubble','harvest','jigsaw','demo2'])if(key.startsWith(group+'/'))return 'media-'+(group==='demo2'?'packing':group);
 if(key.startsWith('characters/'))return 'media-actors';
 if(/^(board\/board_6|backgrounds\/battle)\./.test(key))return null;
 if(/^(backgrounds|board|campaign|devices|dishes|effects|ingredients|restaurant)\//.test(key)||/^ui\/(?!shared\/)/.test(key))return 'media-restaurant';
 return null;
}

export async function filesBelow(directory){
 const out=[];
 async function visit(dir){
  const children=await readdir(dir,{withFileTypes:true});
  for(const entry of children){
   const path=join(dir,entry.name);
   if(entry.isDirectory())await visit(path);
   else if(entry.isFile())out.push(path);
  }
 }
 await visit(directory);
 return out.sort();
}

export function expandId(value){
 const [id,suffix]=value.split('@');
 if(id.length!==22)return value; // Full UUID, or a short import-pack ID.
 const hex=id.slice(0,2)+Buffer.from(id.slice(2),'base64').toString('hex');
 const uuid=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
 return suffix?uuid+'@'+suffix:uuid;
}

export function versionedIds(config,kind){
 const result=new Map(),list=config.versions?.[kind]??[];
 assert.equal(list.length%2,0,'Incomplete '+kind+' version table');
 for(let i=0;i<list.length;i+=2){
  const key=list[i],uuid=expandId(typeof key==='number'?config.uuids[key]:key);
  assert.ok(!result.has(uuid),'Duplicate '+kind+' entry '+uuid);
  result.set(uuid,list[i+1]);
 }
 return result;
}

// Resources paths are public. Prefab/scene/clip dependencies may live outside that directory.
export async function sourceAssets(assetDir='assets'){
 const root=resolve(assetDir),files=await filesBelow(root),byId=new Map(),queue=[],seen=new Set(),result=[];
 const registered=new Set(files.filter(file=>file.endsWith('.meta')).map(file=>file.slice(0,-5)));
 for(const file of files){
  if(!file.endsWith('.meta')){
   const name=slash(relative(root,file));
   if(name.startsWith('resources/')||name.endsWith('.scene'))assert.ok(registered.has(file),'Creator metadata missing for '+name);
   continue;
  }
  const meta=await readJson(file);
  if(meta.importer==='directory')continue;
  const path=file.slice(0,-5),name=slash(relative(root,path));
  assert.ok(!byId.has(meta.uuid),'Duplicate source UUID '+meta.uuid);
  const asset={name,path,meta};
  byId.set(meta.uuid,asset);
  if(name.startsWith('resources/')||name.endsWith('.scene'))queue.push(asset);
 }
 for(let i=0;i<queue.length;i++){
  const {name,path,meta}=queue[i];
  if(seen.has(meta.uuid))continue;
  seen.add(meta.uuid);
  assert.ok(meta.imported!==false,'Creator has not imported '+name);
  const ext=extname(name),resourcePath=name.startsWith('resources/')?name.slice('resources/'.length,-ext.length):undefined;
  const asset={name,uuid:meta.uuid,bytes:(await stat(path)).size,resourcePath};
  if(meta.importer==='image'&&resourcePath){
   const sprite=Object.values(meta.subMetas??{}).find(m=>m.importer==='sprite-frame');
   if(sprite)asset.spriteUuid=sprite.uuid;
   else assert.ok(!resourcePath.startsWith('art/latest/'),'Missing SpriteFrame '+name);
  }
  result.push(asset);
  if(!['.prefab','.anim','.scene'].includes(ext))continue;
  const serialized=await readFile(path,'utf8');
  for(const m of serialized.matchAll(/"__uuid__"\s*:\s*"([^"]+)"/g)){
   const uuid=expandId(m[1]).split('@')[0],dependency=byId.get(uuid);
   assert.ok(dependency,'Missing serialized dependency '+m[1]+' in '+name);
   if(!seen.has(uuid))queue.push(dependency);
  }
 }
 return result.sort((a,b)=>a.name.localeCompare(b.name,'en'));
}

export function missingSourceAssets(assets,configs){
 const uuids=new Set(),paths=new Map();
 for(const config of configs){
  config.uuids.map(expandId).forEach(id=>uuids.add(id));
  if(config.name!=='resources')continue;
  for(const [index,entry] of Object.entries(config.paths)){
   const key=entry[0],id=expandId(config.uuids[index]);
   if(!paths.has(key))paths.set(key,new Set());
   paths.get(key).add(id);
  }
 }
 return assets.filter(a=>!uuids.has(a.uuid)
   ||(a.resourcePath&&!paths.get(a.resourcePath)?.has(a.uuid))
   ||(a.spriteUuid&&!paths.get(a.resourcePath+'/spriteFrame')?.has(a.spriteUuid)));
}

export async function bundleConfig(directory){
 const names=(await readdir(directory)).filter(name=>/^config\.[^.]+\.json$/.test(name));
 assert.equal(names.length,1,'Expected one versioned config in '+directory);
 return readJson(join(directory,names[0]));
}

export async function packageSizes(root,subpackages){
 const directory=resolve(root),packages=subpackages.map(({name,root:subdir})=>{
  const path=resolve(directory,subdir);
  assert.ok(path.startsWith(directory+sep),'Invalid subpackage root '+subdir);
  return {name,root:subdir,path,bytes:0};
 });
 let mainBytes=0;
 for(const path of await filesBelow(directory)){
  const bytes=(await stat(path)).size,part=packages.find(p=>path.startsWith(p.path+sep));
  if(part)part.bytes+=bytes;else mainBytes+=bytes;
 }
 return {mainBytes,totalBytes:packages.reduce((n,p)=>n+p.bytes,mainBytes),packages:packages.map(({path,...row})=>row)};
}
