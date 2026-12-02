interface RewardVideo{
 load():Promise<void>;show():Promise<void>;
 onClose(fn:(result:{isEnded?:boolean})=>void):void;offClose(fn:(result:{isEnded?:boolean})=>void):void;
 onError(fn:(error:unknown)=>void):void;offError(fn:(error:unknown)=>void):void;
}
export const rewardedVideoConfig={wechatAdUnitId:''};
export interface MiniSDK {
    getAccountInfoSync?:()=>{miniProgram?:{envVersion?:string}};
    createRewardedVideoAd?: (options:{adUnitId:string})=>RewardVideo;
    shareAppMessage?: (options: {
        title: string;
    }) => void;
}
export interface PlatformResult {
    ok: boolean;
    status: 'requested' | 'unsupported' | 'failed' | 'completed' | 'cancelled';
    message?: string;
}
export interface PlatformAdapter {
    kind: 'web' | 'wechat' | 'douyin' | 'native';
    readonly testRewards:boolean;
    share(title: string): Promise<PlatformResult>;
    login(): Promise<PlatformResult>;
    showRewardedAd(): Promise<PlatformResult>;
}
export function createPlatform(environment: {
    wx?: MiniSDK;
    tt?: MiniSDK;
    native?: boolean;
    testBuild?: boolean;
}): PlatformAdapter {
    const sdk = environment.wx || environment.tt;
    const kind = environment.wx ? 'wechat' : environment.tt ? 'douyin' : environment.native ? 'native' : 'web';
    const unsupported = async (): Promise<PlatformResult> => ({ ok: false, status: 'unsupported', message: '尚未配置平台SDK、应用ID及服务端，未执行此操作' });
    function isTestVersion():boolean {
        if(!environment.wx)return environment.testBuild===true;
        try{
            const version=environment.wx.getAccountInfoSync?.()?.miniProgram?.envVersion;
            return version==='develop'||version==='trial';
        }catch{return false;}
    }
    const testRewards=isTestVersion();
    let pending=false;
    async function showRewardedAd():Promise<PlatformResult>{

        if(pending)return {ok:false,status:'failed',message:'广告播放中'};
        pending=true;
        try{
            if(testRewards){
                await Promise.resolve();
                return {ok:true,status:'completed',message:'测试版免广告'};
            }
            if(!environment.wx?.createRewardedVideoAd||!rewardedVideoConfig.wechatAdUnitId)return unsupported();
            const ad=environment.wx.createRewardedVideoAd({adUnitId:rewardedVideoConfig.wechatAdUnitId});
            return await new Promise<PlatformResult>(resolve=>{
                const finish=(value:PlatformResult)=>{ad.offClose(close);ad.offError(error);resolve(value);};
                const close=(value:{isEnded?:boolean})=>finish(value?.isEnded===true?{ok:true,status:'completed'}:{ok:false,status:'cancelled'});
                const error=(e:unknown)=>finish({ok:false,status:'failed',message:String(e)});
                ad.onClose(close);ad.onError(error);void ad.load().then(()=>ad.show()).catch(error);
            });
        }catch(e){return {ok:false,status:'failed',message:String(e)};}finally{pending=false;}
    }
    return { kind, testRewards, login: unsupported, showRewardedAd, async share(title) { if (!sdk?.shareAppMessage)
            return unsupported(); try {
            sdk.shareAppMessage({ title });
            return { ok: true, status: 'requested' };
        }
        catch (e) {
            return { ok: false, status: 'failed', message: String(e) };
        } } };
}
