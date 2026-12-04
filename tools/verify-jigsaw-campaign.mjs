import {chromium} from 'playwright';
import {mkdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {first,levels,slide,settle,linked} from '../assets/scripts/features/jigsaw/JigsawRules.ts';

const level=Number(process.argv[2]??20)-1;
const routes=JSON.parse(await readFile('tests/jigsaw-campaign-routes.json'));
const out='docs/verification/jigsaw/collection';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:500,height:880}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:7456',{waitUntil:'domcontentloaded'});
 for(const name of ['Banner-jigsaw',...(level>=12?['NextPage']:[]),'Level-'+(level+1)]){
  let hit=false;for(let i=0;i<230&&!hit;i++){hit=await page.evaluate(async name=>{
   if(!window.System)return false;
   const c=await System.import('cc'),button=c.director?.getScene()?.getComponentsInChildren(c.Button).find(b=>b.node.activeInHierarchy&&b.node.name===name);
   if(!button)return false;button.node.emit(c.Button.EventType.CLICK);return true;
  },name);if(!hit)await page.waitForTimeout(200);}assert.ok(hit,name);
 }
 let loaded=false;for(let i=0;i<200&&!loaded;i++){loaded=await page.evaluate(async()=>{const c=await System.import('cc');return c.director?.getScene()?.getComponentsInChildren(c.UITransform).some(t=>t.node.name==='BoardInput'&&t.node.activeInHierarchy);});if(!loaded)await page.waitForTimeout(200);}assert.ok(loaded,'BoardInput');
 const points=await page.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene(),root=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='JigsawPage');
  const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),rect=cv.getBoundingClientRect();
  window.effectHistory=new Set();window.pigments={};
  function observe(){
   if(!root.node.isValid)return;
   for(const n of root.node.getChildByName('Effects').children){
    if(n.name==='CompletedPuzzle'){
     const graphics=n.getComponentsInChildren(c.Graphics).find(g=>g.node.name==='TilePigment');
     const face=n.getComponentsInChildren(c.Sprite).find(s=>s.node.name.includes('-q'));
     if(graphics&&face&&graphics.fillColor.a>0){
      const key=face.node.name.split('-q')[0],{r,g,b}=graphics.fillColor;
      (window.pigments[key]??=new Set()).add([r,g,b].join(','));
     }
    }
    if(n.name.startsWith('MechanismFX-'))window.effectHistory.add(n.name.replace('MechanismFX-',''));
   }requestAnimationFrame(observe);
  }observe();
  window.jigsawLabels=()=>root.getComponentsInChildren(c.Label).map(l=>l.string);
  return Array.from({length:64},(_,i)=>{
   const w=cam.worldToScreen(root.convertToWorldSpaceAR(new c.Vec3(-294+i%8*84,300-(i>>3)*84)));
   return [rect.x+w.x*rect.width/cv.width,rect.y+(cv.height-w.y)*rect.height/cv.height];
  });
 });
 await page.screenshot({path:out+'/level-'+(level+1)+'.png'});
 let state=first(level);
 for(const [id,d] of routes[level-5]){
  const [dx,dy]=[[1,0],[-1,0],[0,1],[0,-1]][d],cell=state.cells[id],ids=linked(state,id);
  const before=state;
  const end=settle(state,slide(state,ids,dx,dy).landing,ids);state=end.state;
  const opened=levels[level].barriers.some(b=>b.kind==='gate'&&!before.won[b.family]&&state.won[b.family]);
  const effect=opened?'gate':state.broken.length>before.broken.length?'cookie':null;
  await page.mouse.move(...points[cell]);await page.mouse.down();
  await page.mouse.move(...points[cell+dx+8*dy]);await page.mouse.up();
  await page.waitForFunction(n=>window.jigsawLabels().includes(String(n)),state.moves,{timeout:4000});
  if(effect){
   await page.waitForFunction(e=>window.effectHistory.has(e),effect,{timeout:3000});
   await page.screenshot({path:out+'/level-'+(level+1)+'-'+effect+'.png'});
  }
  await page.waitForTimeout(320);
 }
 await page.waitForFunction(()=>window.jigsawLabels().some(l=>l==='拼图收齐啦！'||l==='两座奖杯收齐啦！'),null,{timeout:16000});
 await page.screenshot({path:out+'/level-'+(level+1)+'-complete.png'});
 const sampled=await page.evaluate(()=>Object.fromEntries(Object.entries(window.pigments).map(([k,v])=>[k,[...v]])));
 const rgb={hamster:'144,207,52',parrot:'237,152,37',rabbit:'194,76,131',fox:'69,169,166',bear:'225,171,78',cat:'148,122,204',turtle:'70,158,188',otter:'227,148,100'};
 for(const {key} of levels[level].puzzles)assert.deepEqual(sampled[key],[rgb[key]]);
 assert.deepEqual(errors,[]);console.log('Preview won level',level+1,'with',levels[level].moves-state.moves,'swipes');
}finally{await browser.close();}
