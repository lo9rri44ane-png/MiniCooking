import {Label,Node} from 'cc';
import {roundImage} from './RoundHud';
import {breakfastImage} from './BreakfastArt';
import {label} from './KitchenUI';

/** Remaining customers, including the queue. */
export class CustomerCounterView {
 readonly node:Node;private value:Label;
 constructor(parent:Node,x=0,y=279){
  this.node=roundImage(parent,'counter',x,y,100,45,'CustomerCounter');
  breakfastImage(this.node,'CustomerSilhouette','v18/ui/customer_silhouette',-17,0,24,24);
  this.value=label(this.node,'×0',13,0,39,31,20,'#56351F');this.value.isBold=true;
 }
 update(remaining:number):void{const text='×'+Math.max(0,Math.floor(remaining));if(this.value.string!==text)this.value.string=text;}
 dispose():void{if(this.node.isValid)this.node.destroy();}
}
