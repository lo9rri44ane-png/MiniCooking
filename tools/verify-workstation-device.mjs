import assert from 'node:assert/strict';

/** Set the local engine canvas without changing the editor or other preview tabs. */
export async function phoneViewport(page,size=process.env.WORKSTATION_PHONE?[390,844]:[720,1280]){
 const canvas=page.locator('#GameCanvas');
 await page.waitForFunction(async()=>window.System&&(await System.import('cc')).director?.getScene()?.name);
 await page.evaluate(async([w,h])=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(w,h);},size);
 await page.waitForFunction(([w,h])=>{const c=document.querySelector('#GameCanvas');return Math.abs(c.width/c.height-w/h)<.002;},size);
 assert.ok(Math.abs(await canvas.evaluate(c=>c.width/c.height)-size[0]/size[1])<.002);
}
