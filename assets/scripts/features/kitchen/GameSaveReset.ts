import {readStoredValue,type StoragePort} from '../../framework/core/SaveStore';
const extraProgressKeys=['minicooking.merge.v1','minicooking.home-social.v1','minicooking.home-clock.v1','minicooking-home-decor-v1','kitchen-wardrobe-prefab-v1','mini-cooking-demo2-rect-v2'] as const;
export interface KitchenResetOperation {
 key:'kitchen-campaign-v1'|'kitchen-energy-v1';
 read:()=>string|null;write:(value:string|null)=>void;fresh:string;accept:()=>void;
}
export interface KitchenResetParticipant {prepareReset():KitchenResetOperation;}
/** Call only after an explicit destructive confirmation. No in-memory changes precede both writes. */
export function resetKitchenSave(campaign:KitchenResetParticipant,energy:KitchenResetParticipant,allProgress?:StoragePort):void {
 const operations=[campaign.prepareReset(),energy.prepareReset()];
 if(operations[0].key!=='kitchen-campaign-v1'||operations[1].key!=='kitchen-energy-v1')throw Error('拒绝重置非厨房存档');
 const records:Array<{key:string;fresh:string|null;read:()=>string|null;write:(value:string|null)=>void}>=[...operations];
 if(allProgress)for(const key of extraProgressKeys)records.push({key,fresh:null,read:()=>readStoredValue(allProgress,key),write:value=>{
  if(value===null)allProgress.removeItem(key);else allProgress.setItem(key,value);
 }});
 const previous=records.map(o=>o.read());let attempted=-1;
 try{for(let i=0;i<records.length;i++){attempted=i;records[i].write(records[i].fresh);}}
 catch(error){const failures:string[]=[];for(let i=attempted;i>=0;i--){try{records[i].write(previous[i]);}catch(e){failures.push(records[i].key+': '+String(e));}}
  throw Error('清档失败，'+(failures.length?'部分原件恢复失败，请勿继续游戏：'+failures.join('；'):'原存档已恢复')+'；'+String(error));}
 for(const operation of operations)operation.accept();
}
