import {PRINT_BACKGROUND_PATH} from '../framework/cocos/PrintBackground';
import {createBootArtwork} from '../framework/cocos/BootArtwork';
import {preloadIllustratedControls} from '../framework/cocos/IllustratedControls';
import {GamePacks} from './GamePacks';
import {bindKitchenAudio,clickSound,soundPath,selectKitchenMusic} from '../features/kitchen/KitchenSound';
import {setUIFeedback,setUIPageFeedback} from '../framework/cocos/UIService';
import {gmAccess} from '../features/kitchen/GMAccess';
import {BootProgress} from '../framework/core/BootProgress';
import {Prefab,Node} from 'cc';
import {AssetLease} from '../framework/core/AssetCache';
import {breakfastSurface,hasBreakfastArt,setBreakfastImage} from '../features/kitchen/BreakfastArt';
import {setUITheme} from '../framework/cocos/UIService';
import {releaseKitchenAnimations} from '../features/kitchen/KitchenAnimationLibrary';
import {loadBreakfastArt,releaseBreakfastArt} from '../features/kitchen/BreakfastArt';
import {HOME_PREFABS,loadUIPrefabs,releaseUIPrefabs} from '../framework/cocos/PrefabFactory';
import { _decorator, Component, UITransform, JsonAsset, Label, game, Game, view, ResolutionPolicy, sys, isValid } from 'cc';
import { CocosAssets } from '../framework/cocos/CocosAssets';
import { AudioService } from '../framework/cocos/AudioService';
import { UIService } from '../framework/cocos/UIService';
import { EventBus } from '../framework/core/EventBus';
import {DEBUG,PREVIEW} from 'cc/env';
import { createPlatform } from '../framework/platform/PlatformAdapter';
import type { MiniSDK } from '../framework/platform/PlatformAdapter';
import { validateConfig, DEFAULT_CONFIG } from './GameConfig';
import { settingsStore } from './UserSettings';
import type { UserSettings } from './UserSettings';
import { registerPages } from './Pages';
import type { AppEvents } from './Pages';
const { ccclass } = _decorator;
@ccclass('MinigameApplication')
export class MinigameApplication extends Component {
    private packs:GamePacks|null=null;
    private assets = new CocosAssets();
    private ui: UIService | null = null;
    private audio: AudioService | null = null;
    private events = new EventBus<AppEvents>();
    private offSettings: (() => void) | null = null;
    private boot=new BootProgress();private dead = false;private printTemplate:AssetLease<Prefab>|null=null;private loadingNodes:Node[]=[];
    private unlockAudio=()=>this.audio?.unlock();
    private hide = () => this.audio?.suspend();
    private show = () => this.audio?.resume();
    private syncViewport=()=>{if(this.node.isValid)this.node.getComponent(UITransform)!.setContentSize(view.getVisibleSize());};
    start(): void { view.setDesignResolutionSize(DEFAULT_CONFIG.width, DEFAULT_CONFIG.height, ResolutionPolicy.FIXED_WIDTH);
        this.syncViewport();view.on('canvas-resize',this.syncViewport,this);view.on('design-resolution-changed',this.syncViewport,this);
        this.node.once(Node.EventType.NODE_DESTROYED,()=>{view.off('canvas-resize',this.syncViewport,this);view.off('design-resolution-changed',this.syncViewport,this);});
        void this.initialize().catch(error => { if (this.dead || !isValid(this.node))
        return;this.boot.stop();for(const label of this.node.getComponentsInChildren(Label))if(label.node.name==='BootLoadingStatus')label.string='加载失败，请刷新重试';if (!this.ui)
        this.ui = new UIService(this.node, DEFAULT_CONFIG.width, DEFAULT_CONFIG.height); this.ui.popup('启动未完成', String(error) + '\n请先让 Creator 导入资源并检查控制台。'); }); }
    private async initialize(): Promise<void> {
        const display=createBootArtwork(this.node,this.assets);
        this.loadingNodes.push(display.node);
        const update=(stage:number,done:number,total:number,name:string)=>{if(!this.dead)display.show(this.boot.update(stage,done,total),name,done,total);};
        update(0,0,1,'准备厨房');
        const [backgroundLease]=await Promise.all([this.assets.retain(PRINT_BACKGROUND_PATH,Prefab),preloadIllustratedControls(),display.ready]);
        if(this.dead){backgroundLease.release();return;}
        this.printTemplate=backgroundLease;
        update(0,1,1,'背景就绪');
        await loadUIPrefabs(this.assets,(d,t)=>update(1,d,t,'加载界面'),HOME_PREFABS);if(this.dead)return;
        await loadBreakfastArt(this.assets,(d,t)=>update(2,d,t,'加载首页美术'),'home');if(this.dead)return;
                setUITheme((node,role)=>{let inside=false,overlay=false;for(let p:Node|null=node;p;p=p.parent){if(p.name==='KitchenGame')inside=true;if(p===this.ui?.overlays)overlay=true;}const battle=inside||(overlay&&!!this.ui?.pages.children.some(n=>n.name==='KitchenGame'));const path=battle?(role==='button'?'v13/ui/cancel_button':'v13/ui/dialog_panel'):(role==='button'?'v9/ui/button_secondary':'v9/ui/panel');if(hasBreakfastArt(path)){if(role==='button'){const t=node.getComponent(UITransform)!;setBreakfastImage(node,path,t.width,t.height);}else{breakfastSurface(node,path);}}});
        const lease = await this.assets.retain('config/framework', JsonAsset);if(this.dead){lease.release();releaseUIPrefabs();releaseBreakfastArt();releaseKitchenAnimations();return;}
        let config;
        try {
            config = validateConfig(lease.asset.json);
        }
        finally {
            lease.release();
        }
        if (this.dead || !isValid(this.node))
            return;
        update(4,1,4,'准备配置');
        view.setDesignResolutionSize(config.width, config.height, ResolutionPolicy.FIXED_WIDTH);
        this.syncViewport();
        this.ui = new UIService(this.node, config.width, config.height);
        this.audio = new AudioService(this.node, this.assets);
        const store = settingsStore(config.namespace);
        let settings: UserSettings;
        try {
            settings = store.load();
        }
        catch (error) {
            settings = { music: true, sound: true };
            this.ui.popup('设置读取失败', String(error) + '\n原存档保留，当前仅使用临时默认设置。');
        }
        const env = globalThis as unknown as {
            wx?: MiniSDK;
            tt?: MiniSDK;
        };
        const platform = createPlatform({ wx: env.wx, tt: env.tt, native: sys.isNative, testBuild: PREVIEW||DEBUG, wechatRewardedAdUnitId:config.wechatRewardedAdUnitId });
        this.offSettings = this.events.on('settings', value => this.audio?.configure(value.music, value.sound));
        this.audio.configure(settings.music, settings.sound);
        await this.audio.preloadEffects([soundPath('click')],()=>update(4,2,4,'加载音效'));if(this.dead)return;
        bindKitchenAudio(this.audio);await selectKitchenMusic('home');if(this.dead)return;update(4,3,4,'音乐就绪');setUIFeedback(clickSound);setUIPageFeedback(id=>{void selectKitchenMusic(id).catch(error=>console.warn('背景音乐切换失败',error));});
        this.packs=new GamePacks(this.assets,this.ui);
        registerPages(this.ui, this.events, platform, () => ({ ...settings }), value => { store.save(value); settings = { ...value }; this.events.emit('settings', settings); }, config.title);
        if(typeof document!=='undefined'){document.addEventListener('pointerdown',this.unlockAudio);document.addEventListener('keydown',this.unlockAudio);}
        game.on(Game.EVENT_HIDE, this.hide, this);
        game.on(Game.EVENT_SHOW, this.show, this);
        update(3,0,1,'创建家园');await this.ui.go('home');if(this.dead)return;
        update(3,1,1,'家园就绪');update(4,4,4,'准备完成');for(const node of this.loadingNodes)node.destroy();this.loadingNodes=[];
    }
    onDestroy(): void { this.dead = true;this.packs?.dispose();bindKitchenAudio(null);setUIFeedback(null);setUIPageFeedback(null);this.boot.stop();for(const node of this.loadingNodes)if(isValid(node,true))node.destroy();this.loadingNodes=[];setUITheme(null);this.printTemplate?.release();this.printTemplate=null; if(typeof document!=='undefined'){document.removeEventListener('pointerdown',this.unlockAudio);document.removeEventListener('keydown',this.unlockAudio);}game.off(Game.EVENT_HIDE, this.hide, this); game.off(Game.EVENT_SHOW, this.show, this); this.offSettings?.(); this.ui?.dispose();gmAccess.set(false); this.audio?.dispose(); releaseUIPrefabs();releaseBreakfastArt();releaseKitchenAnimations(); this.assets.close(); this.events.clear(); }
}
