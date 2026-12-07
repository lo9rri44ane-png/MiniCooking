import {sys} from 'cc';
import {mergeSaveKey} from '../merge/PeanutWallet';
import {styleStore} from './HomeStyleRules';
export const homeShop=styleStore(sys.localStorage,mergeSaveKey);
