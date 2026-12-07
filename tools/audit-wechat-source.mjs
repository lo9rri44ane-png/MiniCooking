import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {mediaPackage,sourceAssets} from './wechat-resources.mjs';

const assets=await sourceAssets(),groups={};
const group=name=>name.startsWith('resources/art/latest/')?name.split('/').slice(3,4)[0]:name.startsWith('resources/audio/')?'audio':name.startsWith('resources/prefabs/')?'prefabs':name.startsWith('HamsterWardrobe/')?'wardrobe-dependencies':'other';
for(const a of assets){
 const row=groups[group(a.name)]??={files:0,sourceBytes:0};
 row.files++;row.sourceBytes+=a.bytes;
}
const report={sourceAssets:assets.length,sourceBytes:assets.reduce((n,a)=>n+a.bytes,0),groups};

// A dry run on source media. Creator controls import packing and the final package also contains JS and engine files.
if(process.argv.includes('--measure-media')){
 const {optimizePng}=await import('./wechat-images.mjs');
 const media=assets.filter(a=>/\.(png|jpe?g|wav)$/i.test(a.name));
 let cursor=0,measured=0,bytes=0;const packages={};
 async function measure(){
  while(cursor<media.length){
   const a=media[cursor++],data=await readFile(join('assets',a.name));
   let compressed=data.length;
   if(a.name.endsWith('.png'))compressed=(await optimizePng(data,{allowJpeg:true})).buffer.length;
   if(a.name.endsWith('.wav')){
    if(data.toString('ascii',0,4)!=='RIFF'||data.toString('ascii',8,12)!=='WAVE')throw Error(a.name);
    let channels,rate,bits;
    for(let i=12;i+8<=data.length;){
     const id=data.toString('ascii',i,i+4),n=data.readUInt32LE(i+4);
     if(id==='fmt '){channels=data.readUInt16LE(i+10);rate=data.readUInt32LE(i+12);bits=data.readUInt16LE(i+22);}
     if(id==='data'){
      if(bits!==16||!channels||!rate)throw Error('Expected PCM16 WAV: '+a.name);
      const frames=n/(2*channels);
      compressed=44+2*channels*Math.round(frames*Math.min(rate,22050)/rate);
     }
     i+=8+n+(n%2);
    }
   }
   bytes+=compressed;
   const part=packages[mediaPackage(a.name)??'startup']??={files:0,bytes:0};part.files++;part.bytes+=compressed;
   const row=groups[group(a.name)];row.measuredMediaBytes=(row.measuredMediaBytes??0)+compressed;
   if(++measured%100===0)console.error('已核对素材 '+measured+'/'+media.length);
  }
 }
 await Promise.all(Array.from({length:3},measure));
 report.mediaProjection={files:media.length,bytes,packages,jpegAssumption:'Standalone import descriptor for each fully opaque PNG',excludes:['engine','scripts','Creator metadata','non-media assets']};
}
console.log(JSON.stringify(report,null,2));
