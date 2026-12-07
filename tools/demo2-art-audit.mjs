import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,access} from 'node:fs/promises';

const manifest=JSON.parse(await readFile('art/demo2/manifest.json','utf8'));
await access(manifest.styleReference);
for(const entry of manifest.assets){
 const extension=entry.resource.endsWith('/window')?'.jpg':'.png';
 const path='assets/resources/'+entry.resource+extension;
 const bytes=await readFile(path);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,path);
 await access(entry.source);
 const meta=JSON.parse(await readFile(path+'.meta','utf8'));
 const frame=Object.values(meta.subMetas).find(sub=>sub.importer==='sprite-frame')?.userData;
 assert.ok(frame,'Creator sprite frame '+path);
 assert.deepEqual([frame.rawWidth,frame.rawHeight],entry.size,path);
}
console.log('装盘收纳 '+manifest.assets.length+' 张实装图片的来源、尺寸和摘要相符。');
