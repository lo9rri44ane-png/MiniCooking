import {tween,Vec3,BlockInputEvents,Button,Color,Graphics,isValid,Node,resources,Sprite,SpriteFrame,UITransform} from 'cc';
import {uiNode,UIService} from '../../framework/cocos/UIService';
import {coverShade} from '../../framework/cocos/ScreenBackdrop';
import type {PlatformAdapter} from '../../framework/platform/PlatformAdapter';
import {EnergyBank,ENERGY_CAP} from './Energy';
import {gmAccess} from './GMAccess';
import {gmButton,gmPanel,label} from './KitchenUI';
import {hit} from './LevelSelection';
import {rewardButton} from './RewardButton';
import {roundImage} from './RoundHud';

export async function showEnergy(parent:Node,bank:EnergyBank,ui:UIService,platform:PlatformAdapter){
 if(parent.getChildByName('EnergyDialog'))return;
 const overlay=uiNode(parent,'EnergyDialog',0,0,720,1280);overlay.addComponent(BlockInputEvents);
 try{
  await Promise.all(['sheet','close','nut','primary','reward-icon','resting','stocked'].map(key=>{
   const path='art/latest/'+(['nut','reward-icon'].includes(key)?'ui/shared/':'round-hud/')+key+'/spriteFrame';
   return resources.get(path,SpriteFrame)||new Promise<SpriteFrame>((yes,no)=>resources.load(path,SpriteFrame,(err,f)=>err?no(err):yes(f)));
  }));
  if(!isValid(overlay,true))return;
  const shade=overlay.addComponent(Graphics);shade.fillColor=new Color(15,23,48,162);shade.rect(-360,-640,720,1280);shade.fill();
  coverShade(overlay);
  const panel=roundImage(overlay,'sheet',0,0,520,603,'EnergySheet');
  label(panel,'体力',0,242,330,72,48,'#55331E').isBold=true;
  hit(roundImage(panel,'close',211,252,51,51,'EnergyClose'),()=>overlay.destroy());
  const resting=roundImage(panel,'resting',0,67,297,243,'EnergyResting');
  const stocked=roundImage(panel,'stocked',0,67,297,243,'EnergyStocked');
  roundImage(panel,'nut',-69,-95,51,51,'EnergyNut');
  const count=label(panel,'',32,-95,148,66,46,'#55331E');count.isBold=true;
  const clock=label(panel,'',0,-151,280,53,32,'#55331E');clock.isBold=true;
  let busy=false;
  const button=rewardButton(panel,0,-231,platform.testRewards?'测试 +5':'+5',()=>{void claim();},true);
  button.active=platform.canShowRewardedAd;
  function update(){
   const {value,remainingMs}=bank.snapshot(),full=value>=ENERGY_CAP;
   count.string=value+'/'+ENERGY_CAP;const sec=Math.ceil(remainingMs/1000);
   clock.string=full?'已满':Math.floor(sec/60).toString().padStart(2,'0')+':'+(sec%60).toString().padStart(2,'0');
   resting.active=!full;stocked.active=full;
   button.getComponent(Button)!.interactable=!full&&!busy&&!bank.error;
   for(const s of button.getComponentsInChildren(Sprite))s.grayscale=full||busy;
  }
  async function claim(){
   if(busy||bank.error||!platform.canShowRewardedAd||bank.snapshot().value>=ENERGY_CAP)return;
   busy=true;update();
   try{
    const result=await platform.showRewardedAd();
    if(result.ok&&result.status==='completed'){
     bank.rewardChestnuts();
     if(isValid(overlay,true)){count.node.setScale(.85,.85,1);tween(count.node).to(.2,{scale:Vec3.ONE},{easing:'backOut'}).start();}
     ui.notify(platform.testRewards?'测试版免广告 · 已领取板栗':'已领取板栗');
    }
    else ui.notify(result.status==='cancelled'?'看完广告后可领取板栗':'广告暂不可用，请稍后再试');
   }catch{ui.notify('领取失败，请稍后再试');}
   finally{busy=false;if(isValid(overlay,true))update();}
  }
  if(gmAccess.enabled)gmButton(overlay,'EnergyGM','体力 GM',-354,()=>{
   overlay.destroy();gmPanel(parent,'体力 GM',count.string,[1,5,10].map(amount=>({title:amount===10?'体力补满':'体力 +'+amount,run:()=>bank.addGM(amount)})));
  });
  const off=bank.subscribe(update),timer=setInterval(update,250);
  overlay.once(Node.EventType.NODE_DESTROYED,()=>{off();clearInterval(timer);});update();
 }catch(err){if(isValid(overlay,true))overlay.destroy();ui.notify('体力界面加载失败：'+String(err));}
}
