import {Label,Node} from 'cc';
import {roundImage} from './RoundHud';
import {label} from './KitchenUI';
export class StepsCounter{
 private readonly digits:Label;
 constructor(parent:Node){
  const card=roundImage(parent,'counter',256,562,172,90,'StepsCounter');
  const title=label(card,'剩余步数',0,13,118,26,19,'#56351F');
  title.node.name='StepsTitle';title.isBold=true;
  roundImage(card,'paw',-19,-13,24,23,'StepsPaw');
  this.digits=label(card,'',17,-13,48,30,25,'#56351F');
  this.digits.node.name='StepsRemaining';this.digits.isBold=true;
 }
 setValue(value:number){this.digits.string=String(Math.max(0,Math.floor(value)));}
}
