import test from'node:test';import assert from'node:assert/strict';import{readFile,readdir}from'node:fs/promises';import{createHash}from'node:crypto';const hash=b=>createHash('sha256').update(b).digest('hex');
async function walk(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())out.push(...await walk(p));else out.push(p);}return out;}
test('current art has a single categorized root, no duplicate PNG bytes, and native template UUIDs survive grouping',async()=>{const dirs=(await readdir('assets/resources/art',{withFileTypes:true})).filter(e=>e.isDirectory()).map(e=>e.name);assert.deepEqual(dirs,['latest']);const pngs=(await walk('assets/resources/art/latest')).filter(p=>p.endsWith('.png')),hashes=await Promise.all(pngs.map(async p=>hash(await readFile(p))));assert.equal(new Set(hashes).size,pngs.length,'current runtime must share byte-identical endpoints');const migration=JSON.parse(await readFile('art/breakfast/v16/manifests/prefab-migration.json','utf8'));assert.equal(migration.moves.length,46);for(const m of migration.moves){if(/\/(AdBagSlot|RecipePanel|GuideDock|SettingsPage|RulesPage)\.prefab$/.test(m.to)){await assert.rejects(readFile(m.to),{code:'ENOENT'});continue;}assert.equal(JSON.parse(await readFile(m.to+'.meta','utf8')).uuid,m.uuid);assert.ok(m.to.split('/').length>4,'prefab must be grouped');}});
test('archived v16 local-rig exposures retain their original 300 images, hashes and shared guest endpoints',async()=>{
 const {assets}=JSON.parse(await readFile('art/breakfast/v16/manifests/animation-assets.json','utf8'));
 assert.equal(assets.length,300);
 const clips=new Set(assets.map(f=>f.clip));assert.equal(clips.size,25);
 for(const clip of clips)assert.equal(new Set(assets.filter(f=>f.clip===clip).map(f=>f.sha256)).size,12,clip);
 for(const f of assets){
  assert.equal(f.method,'single-approved-keyframe-continuous-weighted-local-rig');assert.equal(f.visualReview,'complete-local-rig-contact');
  assert.ok(f.safeMargin>=3);const original=await readFile(f.backup);assert.equal(hash(original),f.sha256);
  assert.equal(original.readUInt32BE(16),256);assert.equal(original.readUInt32BE(20),256);
 }
 for(const species of ['dog','rabbit','bear']){
  const get=(action,frame)=>assets.find(f=>f.clip==='customers/'+species+'/'+action&&f.frame===frame).sha256;
  assert.equal(get('appear',11),get('idle',0));assert.equal(get('disappear',0),get('idle',0));
 }
});
test('25 current hand-drawn clips bind 300 exposures to 294 imported images matching the approved masters',async()=>{
 const [animation,manifest,registration]=await Promise.all([
  'assets/resources/art/latest/animations/clips.json','art/illustrated-ui/verification/actors/frames.json',
  'art/illustrated-ui/verification/actors/registration.json'
 ].map(async file=>JSON.parse(await readFile(file,'utf8'))));
 const clips=Object.entries(animation.clips).filter(([key])=>/^(hamster|customers)\//.test(key));
 assert.equal(clips.length,25);assert.equal(Object.keys(registration).length,25);
 const frames=new Map(manifest.assets.map(f=>[f.runtime,f]));
 const referenced=new Set();
 for(const [key,clip] of clips){
  assert.equal(clip.frames.length,12,key);
  const proof=registration[key];assert.equal(proof.baseline,238);assert.equal(proof.uniqueFrames,12);
  assert.ok((await readFile('art/illustrated-ui/source/actors/'+proof.source)).length>0);
  const hashes=clip.frames.map(path=>{
   assert.ok(path.startsWith('art/latest/characters/'));const file='assets/resources/'+path+'.png',f=frames.get(file);
   assert.ok(f,'Missing registered exposure '+file);referenced.add(file);return f.sha256;
  });
  assert.equal(new Set(hashes).size,12,key);
 }
 assert.equal(referenced.size,294);assert.deepEqual(referenced,new Set(frames.keys()));
 for(const [file,f] of frames){
  const [runtime,backup,metadata]=await Promise.all([readFile(file),readFile(f.backup),readFile(file+'.meta','utf8')]);
  assert.ok(f.backup.startsWith('art/illustrated-ui/exports/actors/'));assert.equal(hash(runtime),f.sha256);
  assert.deepEqual(runtime,backup);assert.equal(f.width,256);assert.equal(f.height,256);
  assert.equal(runtime.readUInt32BE(16),f.width);assert.equal(runtime.readUInt32BE(20),f.height);
  assert.ok(Object.values(JSON.parse(metadata).subMetas).some(s=>s.importer==='sprite-frame'),file);
 }
 for(const species of ['dog','rabbit','bear']){
  const get=action=>animation.clips['customers/'+species+'/'+action].frames;
  assert.equal(get('appear').at(-1),get('idle')[0]);assert.equal(get('disappear')[0],get('idle')[0]);
 }
});
test('formal integrated-letter buttons, repaired hat panel and four soft lightfields retain current imported originals',async()=>{const m=JSON.parse(await readFile('art/breakfast/v16/manifests/ui-light-assets.json','utf8'));assert.equal(m.assets.length,7);for(const a of m.assets){assert.ok(a.runtime.startsWith('assets/resources/art/latest/'));assert.equal(a.visualReview,'complete-background-and-runtime-review');if(a.key==='ui/settings_panel'){await assert.rejects(readFile(a.runtime),{code:'ENOENT'});assert.equal(hash(await readFile(a.backup)),a.sha256);continue;}const b=await readFile(a.runtime);assert.equal(hash(b),a.sha256);assert.deepEqual(b,await readFile(a.backup));assert.equal(b.readUInt32BE(16),a.width);assert.equal(b.readUInt32BE(20),a.height);}assert.equal(m.assets.filter(a=>a.key.startsWith('environment/sunlight/')).length,4);});
