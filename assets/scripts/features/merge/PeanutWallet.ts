import {Node,SpriteFrame} from 'cc';
import {artwork,plate} from '../kitchen/LevelSelection';
import {label} from '../kitchen/KitchenUI';

export const mergeSaveKey='minicooking.merge.v1';
export function peanutWallet(page:Node,header:SpriteFrame,icon:SpriteFrame,x:number,y:number){
 const node=plate(page,'Wallet',header,x,y,153,68);
 artwork(node,'Peanut',icon,-39,0,44,44);
 const amount=label(node,'0',23,0,90,54,26,'#62452F');
 return {node,amount};
}
