import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import vm from 'node:vm';

// Exercise the shipped module: Creator's release transform differs from the TS test runner.
const root=process.argv[2];
assert.ok(root,'Pass a packaged WeChat game directory');
const modules=new Map();
const context=vm.createContext({System:{register(name,deps,declare){
 if(typeof name==='string')modules.set(name,{deps,declare});
 else deps(()=>{},{})?.execute();
}}});
async function evaluate(dir,pattern){
 for(const file of await readdir(dir))if(pattern.test(file))vm.runInContext(await readFile(join(dir,file),'utf8'),context);
}
await evaluate(join(root,'src/chunks'),/\.js$/);
await evaluate(join(root,'subpackages/main'),/^index\..+\.js$/);
function instantiate(id,resolve){
 const module=modules.get(id),exports={};
 assert.ok(module,'Missing built module '+id);
 const body=module.declare((key,value)=>typeof key==='string'?(exports[key]=value):Object.assign(exports,key),{});
 module.deps.forEach((dep,i)=>body.setters[i]?.(resolve(dep)));
 body.execute();
 return exports;
}
const decorId='chunks:///_virtual/HomeDecor.ts';
const helpers=modules.get(decorId).deps.find(dep=>dep.includes('BabelHelpers'));
const babel=instantiate(new URL(helpers,decorId).href,()=>({}));
const resourcesDir=join(root,'subpackages/resources');
const config=JSON.parse(await readFile(join(resourcesDir,(await readdir(resourcesDir)).find(s=>/^config\..+\.json$/.test(s))),'utf8'));
const paths=new Set(Object.values(config.paths).map(row=>row[0]));
for(const selection of [Array(8).fill(0),Array(8).fill(1),[1,0,1,0,0,1,0,1]]){
 const loads=[],floorSprite={},finished=new Error('Reached room layout');
 class SpriteFrame {}
 const cc={cclegacy:{_RF:{push(){},pop(){}}},SpriteFrame,Rect:class {},resources:{
  get(){return null;},load(path,type,done){
   assert.ok(paths.has(path),'Missing built sprite: '+path);
   loads.push(path);done(null,{path,texture:{},rect:{clone(){return {};}}});
  }
 }};
 const built=instantiate(decorId,dep=>{
  if(dep===helpers)return babel;
  if(dep==='cc')return cc;
  if(dep.includes('HomeStyleShop'))return {homeShop:{read:()=>({homeStyle:{decor:selection}})}};
  return {};
 });
 const selected=built.selectedDecor();
 const scene=await built.decorRoom(selected[0]);
 const floor={getComponent:()=>({set spriteFrame(value){floorSprite.frame=value;},setContentSize(){throw finished;}})};
 await assert.rejects(built.homeDecor({},floor,[],new Map(),()=>{},{},selected),err=>err===finished);
 assert.equal(floorSprite.frame.path,scene.path);
 assert.equal(loads.length,1+4*new Set(selection).size);
 for(const set of new Set(selection)){
  const skin=['cabin','sea'][set];
  for(const suffix of ['','-items','-shelf','-rug'])assert.ok(loads.includes('art/latest/home/decor/'+skin+suffix+'/spriteFrame'));
 }
}
console.log('Built home decor passed for cabin, sea and mixed furniture');
