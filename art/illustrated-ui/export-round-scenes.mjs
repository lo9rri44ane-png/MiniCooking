import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {sharp} from '../../tools/art-contours.mjs';
import {assertProject,callEditor} from '../../tools/editor.mjs';

const directory='art/illustrated-ui',root='assets/resources/art/latest';
const entries=[
 ['breakfast','backgrounds/battle.png'],['street','backgrounds/street_battle.png'],
 ['garden','harvest/garden.jpg'],['pantry','harvest/pantry/scene.jpg'],
 ['shelf-restaurant','select/shelf-restaurant.png'],['shelf-harvest','select/shelf-harvest.png']
];
const sha=data=>createHash('sha256').update(data).digest('hex');
await assertProject();
const report=[];
for(const [key,relative] of entries){
 const source=join(directory,'source','restaurant-harvest',key+'.png'),target=join(root,relative);
 const input=await readFile(source),meta=JSON.parse(await readFile(target+'.meta','utf8'));
 const sprite=Object.values(meta.subMetas).find(m=>m.importer==='sprite-frame');
 const {rawWidth:w,rawHeight:h}=sprite.userData;
 const banner=key.startsWith('shelf-');
 // Fit the whole illustration. Only the full-bleed backgrounds allow an aspect-ratio rounding crop.
 let pixels=sharp(input);
 if(banner){
  const sticker=await pixels.trim({background:'#00000000',threshold:4}).png().toBuffer();
  pixels=sharp(sticker).resize(w-8,h-8,{fit:'contain',background:'#00000000'}).extend({top:4,bottom:4,left:4,right:4,background:'#00000000'});
 }else{
  const frame=await pixels.metadata();
  assert.ok(Math.abs((frame.width/frame.height)/(w/h)-1)<.01,key+' composition has a different aspect ratio');
  pixels=pixels.resize(w,h,{fit:'cover'}).removeAlpha();
 }
 const bytes=target.endsWith('.jpg')?await pixels.jpeg({quality:93,mozjpeg:true}).toBuffer():await pixels.png({compressionLevel:9}).toBuffer();
 await writeFile(target,bytes);
 report.push({key,source:source.replaceAll('\\','/'),target:target.replaceAll('\\','/'),width:w,height:h,sha256:sha(bytes),sourceSha256:sha(input),uuid:meta.uuid,spriteUuid:sprite.uuid});
}
for(const place of ['breakfast','street']){
 const key=place+'-surround',source=directory+'/source/restaurant-harvest/'+key+'.png',target=root+'/backgrounds/'+key+'.jpg';
 const input=await readFile(source),{data,info}=await sharp(input).removeAlpha().jpeg({quality:90,mozjpeg:true}).toBuffer({resolveWithObject:true});
 await writeFile(target,data);
 report.push({key,source,target,width:info.width,height:info.height,sha256:sha(data),sourceSha256:sha(input)});
}
for(const folder of ['backgrounds','harvest','select'])await callEditor('project_refresh_assets',{folder:'db://assets/resources/art/latest/'+folder});
for(const row of report.filter(r=>!r.uuid)){
 const meta=JSON.parse(await readFile(row.target+'.meta','utf8'));
 row.uuid=meta.uuid;row.spriteUuid=Object.values(meta.subMetas).find(m=>m.importer==='sprite-frame').uuid;
}
await writeFile(join(directory,'verification','restaurant-harvest-assets.json'),JSON.stringify(report,null,2)+'\n');
console.log(report.map(a=>a.target+' '+a.width+'×'+a.height).join('\n'));
