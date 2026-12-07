import {sys} from 'cc';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {parse} from '../merge/MergeRules';
import {readHomeTime} from './HomeClock';
import {newWeek} from './FirstWeek';
import {miniClear,roles,type Lane} from './RiverLifeRules';

/** A normal first clear doubles as an optional day of practice in the town. */
export function settleRiverGame(lane:Lane,level:string):string{
 const account=parse(sys.localStorage.getItem(mergeSaveKey),Date.now());
 const result=miniClear(account.week??newWeek(),readHomeTime().day,lane,level);
 if(!result.fresh)return '';
 sys.localStorage.setItem(mergeSaveKey,JSON.stringify({...account,week:result.week,peanuts:account.peanuts+result.pay}));
 return roles[lane].name+'实践已记录'+(result.pay?' · 今日补贴 +'+result.pay+' 花生':'');
}
export function riverClears(lane:Lane){
 return parse(sys.localStorage.getItem(mergeSaveKey),Date.now()).week?.life?.games?.[lane]??[];
}
