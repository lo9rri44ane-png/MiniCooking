import {createHash} from 'node:crypto';import {readdir,readFile} from 'node:fs/promises';
export async function sourceSignature(){
 const files=[];
 async function walk(dir){
  for(const item of await readdir(dir,{withFileTypes:true})){
   const path=dir+'/'+item.name;
   if(item.isDirectory())await walk(path);
   else if(item.isFile())files.push(path);
  }
 }
 await walk('assets');
 files.push('settings/v2/packages/engine.json','settings/v2/packages/project.json','settings/v2/packages/builder.json','package.json');
 const hash=createHash('sha256');
 for(const path of files.sort())hash.update(path).update(await readFile(path));
 return hash.digest('hex');
}
