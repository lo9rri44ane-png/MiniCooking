import {BlockInputEvents, Color, Graphics, isValid, Node, Sprite} from 'cc';
import {uiNode} from '../framework/cocos/UIService';
import {artwork, hit, selectFrames} from '../features/kitchen/LevelSelection';
import {gmAccess} from '../features/kitchen/GMAccess';
import type {UserSettings} from './UserSettings';

export async function showSettings(page: Node, getSettings: () => UserSettings, saveSettings: (settings: UserSettings) => void): Promise<void> {
    const skin = await selectFrames(['settings-sheet','settings-on','settings-off','music_icon','sound_icon']);
    if (!isValid(page,true) || page.getChildByName('SettingsModal')) return;
    const overlay = uiNode(page,'SettingsModal',0,0,720,1280);
    overlay.addComponent(BlockInputEvents);
    const shade = overlay.addComponent(Graphics);
    shade.fillColor = new Color(12,22,55,162);
    shade.rect(-360,-640,720,1280);
    shade.fill();
    const scale = 1.21;
    const sheet = artwork(overlay,'SettingsCard',skin.get('settings-sheet')!,0,0,463*scale,350*scale);
    hit(uiNode(sheet,'SettingsClose',184*scale,130*scale,74,76),()=>overlay.destroy());
    for (const [i,key] of (['music','sound','gm'] as const).entries()) {
        const row = uiNode(sheet,key==='music'?'MusicToggle':key==='sound'?'SoundToggle':'GMToggle',0,(50-i*80)*scale,398*scale,66*scale);
        if (key!=='gm') artwork(row,'AudioIcon',skin.get(key+'_icon')!,-149*scale,0,59,58);
        const enabled = () => key==='gm'?gmAccess.enabled:getSettings()[key];
        const frame = () => skin.get(enabled()?'settings-on':'settings-off')!;
        const knob = artwork(row,'SwitchState',frame(),136*scale,0,85*scale,43*scale).getComponent(Sprite)!;
        hit(row,()=>{
            if (key==='gm') gmAccess.set(!gmAccess.enabled);
            else saveSettings({...getSettings(),[key]:!enabled()});
            knob.spriteFrame=frame();
        });
    }
}
