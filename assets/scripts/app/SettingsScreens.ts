import {tween,Tween,Vec3,BlockInputEvents, Color, Graphics, UITransform, isValid, Node, Sprite} from 'cc';
import {uiNode} from '../framework/cocos/UIService';
import {artwork, hit, selectFrames} from '../features/kitchen/LevelSelection';
import {DEBUG,PREVIEW} from 'cc/env';
import {gmButton,gmPanel,label} from '../features/kitchen/KitchenUI';
import {gmAccess} from '../features/kitchen/GMAccess';
import type {UserSettings} from './UserSettings';

export async function showSettings(page: Node, getSettings: () => UserSettings, saveSettings: (settings: UserSettings) => void, resetAll:()=>Promise<void>, onError:(e:unknown)=>void): Promise<void> {
    const skin = await selectFrames(['settings-sheet','close','music-row','sound-row','settings-on','settings-off']);
    if (!isValid(page,true) || page.getChildByName('SettingsModal')) return;
    const overlay = uiNode(page,'SettingsModal',0,0,720,1280);
    overlay.addComponent(BlockInputEvents);
    const shade = overlay.addComponent(Graphics);
    shade.fillColor = new Color(12,22,55,162);
    shade.rect(-360,-640,720,1280);
    shade.fill();
    const scale=.88;
    const sheet=artwork(overlay,'SettingsCard',skin.get('settings-sheet')!,0,0,643*scale,396*scale);
    hit(artwork(sheet,'SettingsClose',skin.get('close')!,241*scale,132*scale,88*scale,81*scale),()=>overlay.destroy());
    const wxEnv=(globalThis as {wx?:{getAccountInfoSync?:()=>{miniProgram?:{envVersion?:string}}}}).wx;
    if(PREVIEW||(wxEnv?wxEnv.getAccountInfoSync?.().miniProgram?.envVersion==='develop':DEBUG)){
        const value=()=>gmAccess.enabled?'GM 已开启':'GM 已关闭';
        const caption=gmButton(overlay,'GMToggle',value(),-198*scale-52,()=>{
            gmAccess.set(!gmAccess.enabled);caption.string=value();reset.active=gmAccess.enabled;
        });
        const reset=gmButton(overlay,'GMResetSave','清档',-313,()=>{
            if(!gmAccess.enabled)return;
            gmPanel(overlay,'清除本机存档？','家园、剧情、背包、花生与小游戏进度将重置。\n保留声音设置。清档后无法恢复。',[
                {title:'确认清档',run:()=>{if(gmAccess.enabled)void resetAll().catch(onError);}}
            ]);
        }).node.parent!;
        reset.active=gmAccess.enabled;
    }
    for (const [i,key] of (['music','sound'] as const).entries()) {
        const row=uiNode(sheet,key==='music'?'MusicToggle':'SoundToggle',0,(18-i*119)*scale,552*scale,99*scale);
        artwork(row,'AudioRow',skin.get(key+'-row')!,0,0,558*scale,109*scale);
        const enabled=()=>getSettings()[key];
        const frame = () => skin.get(enabled()?'settings-on':'settings-off')!;
        const knob = artwork(row,'SwitchState',frame(),185*scale,0,128*scale,64*scale).getComponent(Sprite)!;
        hit(row,()=>{
            saveSettings({...getSettings(),[key]:!enabled()});
            knob.spriteFrame=frame();Tween.stopAllByTarget(knob.node);knob.node.setScale(.9,.9,1);tween(knob.node).to(.15,{scale:Vec3.ONE},{easing:'backOut'}).start();
        });
    }
}
