import {Label,Node} from 'cc';
import {roundImage} from './RoundHud';
import {label} from './KitchenUI';
export class StepsCounter{
 private readonly digits:Label;
 constructor(parent:Node){
  roundImage(parent,'counter',278,568,148,86,'StepsCounter');
  label(parent,'剩余步数',278,589,134,31,21,'#56351F').isBold=true;
  roundImage(parent,'paw',251,552,26,25,'StepsPaw');
  this.digits=label(parent,'',292,552,67,42,33,'#56351F');
  this.digits.isBold=true;
 }
 setValue(value:number){this.digits.string=String(Math.max(0,Math.floor(value)));}
}
