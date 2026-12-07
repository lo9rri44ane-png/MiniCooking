import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {first,levels,slide,settle,linked} from '../assets/scripts/features/jigsaw/JigsawRules.ts';
import {clickRepair,enterRepair,repairContext,repairPoint} from './verify-jigsaw-entry.mjs';

const level=Number(process.argv[2]??20)-1;
const routes=JSON.parse(await readFile('tests/jigsaw-campaign-routes.json'));
const out='docs/verification/jigsaw/illustrated';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-webgl']});
try{
 const page=await browser.newPage(repairContext);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await enterRepair(page,level+1);
 await repairPoint(page,'BoardInput');
 const shot=name=>page.locator('#GameCanvas').screenshot({path:out+'/level-'+(level+1)+'-'+name+'.png'});
 const points=await page.evaluate(async()=>{
  const c=await System.import('cc'),scene=c.director.getScene(),root=scene.getComponentsInChildren(c.UITransform).find(t=>t.node.name==='JigsawPage');
  const cam=scene.getComponentInChildren(c.Canvas).cameraComponent,cv=document.querySelector('#GameCanvas'),rect=cv.getBoundingClientRect();
  window.effectHistory=new Set();window.pigments={};window.wholePictures={};
  function observe(){
   if(!root.node?.isValid)return;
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
    if(n.name.startsWith('Award-')&&n.scale.x>1.04){
     const key=n.getComponent(c.Sprite).spriteFrame.name;
     if(!window.wholePictures[key])window.wholePictures[key]=cv.toDataURL('image/png').split(',')[1];
    }
   }requestAnimationFrame(observe);
  }observe();
  window.jigsawLabels=()=>root.getComponentsInChildren(c.Label).map(l=>l.string);
  window.shelfPictures=()=>root.node.children.filter(n=>n.name.startsWith('Shelf-')).map(n=>n.getComponent(c.Sprite).spriteFrame.name);
  return Array.from({length:64},(_,i)=>{
   const w=cam.worldToScreen(root.convertToWorldSpaceAR(new c.Vec3(-294+i%8*84,300-(i>>3)*84)));
   return [rect.x+w.x*rect.width/cv.width,rect.y+(cv.height-w.y)*rect.height/cv.height];
  });
 });
 await shot('start');
 let state=first(level);
 for(const [id,d] of routes[level-5]){
  const [dx,dy]=[[1,0],[-1,0],[0,1],[0,-1]][d],cell=state.cells[id],ids=linked(state,id);
  const before=state;
  const end=settle(state,slide(state,ids,dx,dy).landing,ids);state=end.state;
  const opened=levels[level].barriers.some(b=>b.kind==='gate'&&!before.won[b.family]&&state.won[b.family]);
  const effect=opened?'gate':state.broken.length>before.broken.length?'cookie':null;
  await page.mouse.move(...points[cell]);await page.mouse.down();
  await page.mouse.move(...points[cell+dx+8*dy]);await page.mouse.up();
  await page.waitForFunction(n=>window.jigsawLabels().includes(String(n)),state.moves,{timeout:6500});
  if(effect){
   await page.waitForFunction(e=>window.effectHistory.has(e),effect,{timeout:3000});
   await shot(effect);
  }
  await page.waitForTimeout(320);
 }
 await page.waitForFunction(()=>window.jigsawLabels().includes('旧物修好啦！'),null,{timeout:20000});
 await shot('complete');
 const sampled=await page.evaluate(()=>Object.fromEntries(Object.entries(window.pigments).map(([k,v])=>[k,[...v]])));
 const pigments=JSON.parse(await readFile(out+'/pieces.json'));
 const badges=await page.evaluate(()=>window.shelfPictures()),complete=await page.evaluate(()=>window.wholePictures);
 const puzzles=levels[level].puzzles;
 assert.deepEqual(badges,puzzles.map(p=>p.key+'-guide'));
 for(const {key} of puzzles){
  const rgb=pigments[key].pigment.slice(1).match(/../g).map(s=>parseInt(s,16)).join(',');
  assert.deepEqual(sampled[key],[rgb]);assert.ok(complete[key+'-guide'],key+' full assembled picture');
  await writeFile(out+'/award-'+key+'.png',Buffer.from(complete[key+'-guide'],'base64'));
 }
 const effects=await page.evaluate(()=>[...window.effectHistory]);
 await clickRepair(page,'Action-回到集市');await repairPoint(page,'Station-jigsaw');
 assert.deepEqual(errors,[]);
 const record={level:level+1,board:levels[level].grid,swipes:levels[level].moves-state.moves,subjects:puzzles.map(p=>[p.key,p.cols*p.rows]),badges,effects,returned:'集市旧物修补',errors};
 await writeFile(out+'/level-'+(level+1)+'.json',JSON.stringify(record,null,2)+'\n');
 console.log('Preview won level',level+1,'with',record.swipes,'swipes and returned to market');
}finally{await browser.close();}
