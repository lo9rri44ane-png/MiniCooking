// Every repair preview uses its own copy of the home-to-opening-night playthrough.
export const repairContext={viewport:{width:540,height:960},storageState:process.env.FIRST_WEEK_STORAGE??'docs/verification/first-week/career-save.json'};

export async function repairPoint(page,id){
 for(let attempt=0;attempt<225;attempt++){
 const point=await page.evaluate(async id=>{
  if(!window.System)return false;
  const c=await System.import('cc'),scene=c.director?.getScene();
  const node=scene?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===id&&t.node.activeInHierarchy)?.node;
  if(!node)return false;
  const canvas=document.querySelector('#GameCanvas'),box=canvas.getBoundingClientRect();
  const camera=scene.getComponentInChildren(c.Canvas).cameraComponent,p=camera.worldToScreen(node.worldPosition);
  return [box.left+p.x*box.width/canvas.width,box.top+(canvas.height-p.y)*box.height/canvas.height];
 },id);
 if(Array.isArray(point))return point;
 await page.waitForTimeout(180);
 }
 throw Error('未找到修补摊交互点 '+id);
}

export async function clickRepair(page,id){await page.mouse.click(...await repairPoint(page,id));}
export async function enterRepair(page,number,beforeLevel){
 await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
 await repairPoint(page,'HomeOuting');
 await page.evaluate(async()=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(390,844);});
 await page.waitForTimeout(220);
 for(const id of ['HomeOuting','TownSign-market','Station-jigsaw',...(number>12?['NextPage']:[])])await clickRepair(page,id);
 await repairPoint(page,'Level-'+number);
 if(beforeLevel)await beforeLevel();
 await clickRepair(page,'Level-'+number);
}
