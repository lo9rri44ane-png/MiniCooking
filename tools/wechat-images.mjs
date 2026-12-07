import {sharp} from './art-contours.mjs';

// Evaluate colours only where visible. Alpha and dimensions are checked independently.
function quality(source,encoded){
 if(source.length!==encoded.length)throw Error('Image dimensions changed during encoding');
 let error=0;
 for(let i=0;i<source.length;i+=4){
  const alpha=Math.max(source[i+3],encoded[i+3])/255;
  for(let channel=0;channel<3;channel++)error+=(source[i+channel]-encoded[i+channel])**2*alpha;
  error+=(source[i+3]-encoded[i+3])**2;
 }
 return error?10*Math.log10(255**2/(error/source.length)):99;
}

export async function optimizePng(input,{allowJpeg=false}={}){
 const {data,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const encode=()=>sharp(data,{raw:{width:info.width,height:info.height,channels:4}});
 let buffer=input,format='png',psnr=99;
 async function consider(output,ext){
  if(output.length>=buffer.length)return;
  const measured=quality(data,await sharp(output).ensureAlpha().raw().toBuffer());
  if(measured>=36){buffer=output;format=ext;psnr=measured;}
 }
 if(allowJpeg){
  let opaque=true;
  for(let i=3;i<data.length;i+=4)if(data[i]!==255){opaque=false;break;}
  if(opaque)await consider(await encode().removeAlpha().jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer(),'jpg');
 }
 for(const paletteQuality of [95,85,75]){
  const before=buffer;
  await consider(await encode().png({palette:true,quality:paletteQuality,colours:256,dither:.5,effort:8}).toBuffer(),'png');
  if(buffer===before&&format==='png')break;
 }
 if(buffer===input)await consider(await encode().png({palette:false,compressionLevel:9,adaptiveFiltering:true}).toBuffer(),'png');
 return {buffer,format,psnr,width:info.width,height:info.height};
}
