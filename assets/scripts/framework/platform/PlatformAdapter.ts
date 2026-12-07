interface RewardVideo{
 load():Promise<void>;show():Promise<void>;
 onClose(fn:(result:{isEnded?:boolean})=>void):void;offClose(fn:(result:{isEnded?:boolean})=>void):void;
 onError(fn:(error:unknown)=>void):void;offError(fn:(error:unknown)=>void):void;
}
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
    readonly canShowRewardedAd:boolean;
    share(title: string): Promise<PlatformResult>;
    login(): Promise<PlatformResult>;
    showRewardedAd(): Promise<PlatformResult>;
}
export function createPlatform(environment: {
    wx?: MiniSDK;
    tt?: MiniSDK;
    native?: boolean;
    testBuild?: boolean;
    wechatRewardedAdUnitId?:string;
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
    const adUnitId=environment.wechatRewardedAdUnitId?.trim();
    const canShowRewardedAd=testRewards||!!(adUnitId&&environment.wx?.createRewardedVideoAd);
    let video:RewardVideo|undefined;
    let pending=false;
    async function showRewardedAd():Promise<PlatformResult>{

        if(pending)return {ok:false,status:'failed',message:'广告播放中'};
        pending=true;
        try{
            if(testRewards){
                await Promise.resolve();
                return {ok:true,status:'completed',message:'测试版免广告'};
            }
            if(!environment.wx?.createRewardedVideoAd||!adUnitId)return {ok:false,status:'unsupported',message:'激励视频暂未开放'};
            const ad=video??(video=environment.wx.createRewardedVideoAd({adUnitId}));
            return await new Promise<PlatformResult>(resolve=>{
                let settled=false,showing=false,shown=false,completed=false;
                const finish=(value:PlatformResult)=>{
                    if(settled)return;
                    settled=true;
                    try{ad.offClose(close);}finally{try{ad.offError(error);}finally{resolve(value);}}
                };
                const close=(value:{isEnded?:boolean})=>{
                    if(settled||completed)return;
                    if(!showing||value?.isEnded!==true){finish({ok:false,status:'cancelled'});return;}
                    completed=true;
                    if(shown)finish({ok:true,status:'completed'});
                };
                const error=(e:unknown)=>finish({ok:false,status:'failed',message:String(e)});
                try{
                    ad.onClose(close);ad.onError(error);
                    void ad.load().then(async()=>{
                        if(settled)return;
                        showing=true;await ad.show();shown=true;
                        if(completed)finish({ok:true,status:'completed'});
                    }).catch(error);
                }catch(e){error(e);}
            });
        }catch(e){return {ok:false,status:'failed',message:String(e)};}finally{pending=false;}
    }
    return { kind, testRewards,canShowRewardedAd, login: unsupported, showRewardedAd, async share(title) { if (!sdk?.shareAppMessage)
            return unsupported(); try {
            sdk.shareAppMessage({ title });
            return { ok: true, status: 'requested' };
        }
        catch (e) {
            return { ok: false, status: 'failed', message: String(e) };
        } } };
}
