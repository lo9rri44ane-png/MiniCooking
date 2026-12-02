import {gmAccess} from './GMAccess';
import {initialState,move,settleAtStation} from './Rules';
import type {Level,State,Direction,ActionEvent,MoveOptions} from './Rules';
import {EnergyBank} from './Energy';
function clone(s:State):State{return {...s,pos:[...s.pos],remaining:[...s.remaining],bag:{...s.bag},done:s.done.map(a=>[...a]),active:[...s.active],...(s.usedPads?{usedPads:[...s.usedPads]}:{}),...(s.openDoors?{openDoors:[...s.openDoors]}:{})};}
export interface RewardedAdPort {showRewardedAd():Promise<{ok:boolean;status:string;message?:string}>;} 
export class KitchenSession {
 readonly base:Level;level:Level;state:State;private adPending=false;gm=false;assisted=false;overtimeUsed=false;
 private bank:EnergyBank;private attempt:string|null;private history:{state:State}[]=[];private exited=false;
 constructor(level:Level,bank:EnergyBank){this.base=level;this.level={...level};this.state=initialState(this.level);this.bank=bank;this.attempt=bank.begin();}
 private propAllowed(name:'undo'|'overtime'):boolean{return !this.level.availableProps||this.level.availableProps.includes(name);}
 get canUndo():boolean{return this.propAllowed('undo')&&this.history.length>0&&this.state.status==='playing'&&!this.exited;}
 private settle():void{if(!this.attempt)return;if(this.state.status==='won')this.bank.end(this.attempt,'won');}
 slide(direction:Direction,options:MoveOptions={}):{state:State;events:ActionEvent[]}{if(this.exited)return {state:this.state,events:[]};const r=move(this.level,this.state,direction,options);if(r.state.steps!==this.state.steps)this.history.push({state:clone(this.state)});this.state=r.state;this.settle();return r;}
 resolveReadyOrders(readySet:ReadonlySet<number>):{state:State;events:ActionEvent[]}{if(this.exited||this.state.status!=='playing')return {state:this.state,events:[]};const r=settleAtStation(this.level,this.state,{readyCustomers:readySet});this.state=r.state;this.settle();return r;}
 overtime():boolean{if(this.exited||!this.propAllowed('overtime')||this.overtimeUsed||this.state.status!=='playing')return false;this.overtimeUsed=true;this.assisted=true;this.level.budget+=3;if(this.state.status==='steps')this.state.status='playing';return true;}
 undo():boolean{if(!this.canUndo)return false;const old=this.history.pop()!;this.state=clone(old.state);this.assisted=true;return true;}
 async revive(ad:RewardedAdPort):Promise<boolean>{
  const status=this.state.status;
  if(this.exited||this.adPending||(status!=='steps'&&status!=='full')||(status==='full'&&!this.history.length))return false;
  this.adPending=true;
  try{
   const result=await ad.showRewardedAd();
   if(this.exited||this.state.status!==status||!result.ok||result.status!=='completed')return false;
   if(status==='full')this.state=clone(this.history.pop()!.state);
   this.level.budget+=3;this.state.status='playing';this.assisted=true;return true;
  }finally{this.adPending=false;}
 }
 private enableGM():void{if(this.attempt){this.bank.end(this.attempt,'gm');this.attempt=null;}this.gm=true;}
 addGMSteps(n:number):void{gmAccess.require();if(!Number.isInteger(n)||n<1||this.state.status==='won'||this.exited)return;this.enableGM();this.level.budget+=n;if(this.state.status==='steps')this.state.status='playing';}
 resetGM():void{gmAccess.require();this.enableGM();this.level={...this.base};this.state=initialState(this.level);this.history=[];this.assisted=false;this.overtimeUsed=false;this.exited=false;}
 exit():void{if(this.exited)return;this.exited=true;if(this.attempt){this.bank.end(this.attempt,this.state.status==='won'?'won':'quit');this.attempt=null;}}
}


