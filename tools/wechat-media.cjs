// Copied to the WeChat main package. Creator still owns UUIDs, SpriteFrames, versions and reference counts.
module.exports=function installLocalMedia(manager,wx,byId){
 const loads=new Map();
 function load(name){
  let pending=loads.get(name);
  if(!pending){
   pending=new Promise((resolve,reject)=>wx.loadSubpackage({
    name,success:resolve,fail:error=>reject(new Error(error.errMsg||'无法下载 '+name))
   })).catch(error=>{loads.delete(name);throw error;});
   loads.set(name,pending);
  }
  return pending;
 }
 manager.transformPipeline.append(task=>{
  task.output=task.input;
  for(const item of task.input){
   if(!item.isNative)continue;
   const match=/(?:^|\/)subpackages\/(?:resources|main)\/native\/([\da-f]{2})\/([^./]+)(\.[\da-f]{5}\.[^/]+)$/.exec(item.url);
   const name=match&&byId[match[2]];
   if(name)item.url='subpackages/'+name+'/native/'+match[1]+'/'+match[2]+match[3];
  }
 });
 function ensureLocal(task,done){
  task.output=task.input;
  const groups=new Set();
  for(const item of task.input){
   const match=/^subpackages\/(media-[a-z-]+)\//.exec(item.url);
   if(match)groups.add(match[1]);
  }
  if(!groups.size){done();return;}
  Promise.all(Array.from(groups,load)).then(()=>done(),done);
 }
 // 3.8.8 resolves URLs in the first pipe of both pipelines, including nested native dependencies.
 manager.pipeline.insert(ensureLocal,1);
 manager.fetchPipeline.insert(ensureLocal,1);
};
