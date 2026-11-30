import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {BubbleBoard,makeBubbleLevel} from '../assets/scripts/features/bubble/BubbleRules.ts';
const out='docs/verification/bubble/completion';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']});
const errors=[],summary=[];
try{for(let level=0;level<3;level++){
 const context=await browser.newContext({viewport:{width:500,height:880}}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
 const click=async text=>{for(let i=0;i<450;i++){if(await p.evaluate(async text=>{if(!window.System)return false;const c=await System.import('cc'),b=c.director.getScene()?.getComponentsInChildren(c.Button).find(b=>b.node.activeInHierarchy&&b.node.getComponentInChildren(c.Label)?.string===text);if(!b)return false;b.node.emit(c.Button.EventType.CLICK);return true},text))return;await p.waitForTimeout(200);}throw Error('missing '+text)};
 await click('选择玩法');await click('泡泡囤粮');await click('第'+(level+1)+'关');await p.waitForTimeout(1800);
 const snapshot=()=>p.evaluate(async()=>{const c=await System.import('cc'),s=c.director.getScene();if(!s)return {bubbles:[],labels:[],transient:true};const all=s.getComponentsInChildren(c.UITransform).map(t=>t.node),n=all.find(n=>n.name==='Bubbles');return {bubbles:(n?.children??[]).filter(n=>/^Bubble-\d+$/.test(n.name)).map(n=>({id:Number(n.name.slice(7)),x:n.position.x,y:n.position.y,uuid:n.getChildByName('Food')?.getComponent(c.Sprite)?.spriteFrame?.uuid})),ammo:all.find(n=>n.name==='CurrentFood')?.getComponent(c.Sprite)?.spriteFrame?.uuid,labels:s.getComponentsInChildren(c.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string)};});
 const initial=await snapshot(),colors=new Map(),template=makeBubbleLevel(level);for(const b of initial.bubbles)colors.set(b.uuid,template.find(q=>q.id===b.id).color);
 const point=(x,y)=>p.evaluate(async({x,y})=>{const c=await System.import('cc'),s=c.director.getScene(),n=s.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='BubblePlay'),cam=s.getComponentInChildren(c.Canvas).cameraComponent,v=cam.worldToScreen(n.convertToWorldSpaceAR(new c.Vec3(x,y))),cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect();return{x:r.x+v.x*r.width/cv.width,y:r.y+(cv.height-v.y)*r.height/cv.height}},{x,y});
 const shots=[];let state;
 for(let shot=0;shot<100;shot++){
  state=await snapshot();if(state.labels.includes('收集完成啦！')||state.labels.includes('输送槽满啦')||!state.bubbles.length)break;
  const geometry=new BubbleBoard([]),current=state.bubbles.map(b=>{const row=Math.round((geometry.config.top-geometry.config.radius-b.y)/(Math.sqrt(3)*geometry.config.radius)),col=Math.round((b.x-geometry.config.left-geometry.config.radius)/(2*geometry.config.radius)-(row%2)*.5);return{id:b.id,row,col,color:colors.get(b.uuid)};}),color=colors.get(state.ammo);
  if(color===undefined)throw Error('unknown ammo UUID');let chosen;
  for(let x=-280;x<=280;x+=4){const m=new BubbleBoard(current),r=m.shoot({x:0,y:-254},{x,y:600},color);if(!r.valid)continue;const clear=r.removed.length+r.dropped.length,robust=[-5,5].every(dx=>{const q=new BubbleBoard(current).shoot({x:0,y:-254},{x:x+dx,y:600},color);return q.valid&&(!clear||q.removed.length+q.dropped.length>0);});if(!robust)continue;const score=clear*1000+(r.added?m.center(r.added.row,r.added.col).y:0);if(!chosen||score>chosen.score)chosen={x,score,clear};}
  if(!chosen){shots.push({blocked:true});break;}const a=await point(0,-250),z=await point(chosen.x,346);await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(z.x,z.y,{steps:8});await p.mouse.up();await p.waitForTimeout(2400);const after=await snapshot();shots.push({x:chosen.x,color,expectedClear:chosen.clear,before:state.bubbles.length,after:after.bubbles.length});console.log('level',level+1,'shot',shot+1,shots.at(-1));
 }
 for(let wait=0;wait<100;wait++){state=await snapshot();if(state.labels.includes('收集完成啦！')||state.labels.includes('输送槽满啦'))break;if(state.bubbles.length)break;await p.waitForTimeout(500);}
 const won=state.labels.includes('收集完成啦！');await p.screenshot({path:out+'/level-'+(level+1)+(won?'-win':'-end')+'.png'});summary.push({level:level+1,won,remaining:state.bubbles.length,labels:state.labels,shots});await context.close();}
}finally{await writeFile(out+'/summary.json',JSON.stringify({errors,levels:summary},null,2));await browser.close();}
if(errors.length||summary.some(s=>!s.won))process.exitCode=1;


