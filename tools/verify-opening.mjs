export async function finishOpening(page,find){
 const click=async name=>page.mouse.click(...await find(name));
 await find('HomeModal-Story');
 for(let i=0;i<12;i++){
  const choice=await page.evaluate(async()=>{
   const c=await System.import('cc');
   return c.director.getScene().getComponentsInChildren(c.UITransform).some(t=>t.node.name==='StoryChoice0'&&t.node.activeInHierarchy);
  });
  if(choice)break;
  await click('StorySpeech');await page.waitForTimeout(110);
 }
 await click('StoryChoice0');
 // The post-choice narrator can replace the conversation between two pointer events.
 for(let i=0;i<35;i++){
  const action=await page.evaluate(async()=>{
   const c=await System.import('cc'),nodes=c.director.getScene().getComponentsInChildren(c.UITransform).map(t=>t.node);
   return ['ReceiptDone','StorySpeech','SkipDialogue'].find(name=>nodes.some(n=>n.name===name&&n.activeInHierarchy));
  });
  if(action==='ReceiptDone'){await click(action);return;}
  if(action)await click(action);
  await page.waitForTimeout(160);
 }
 await click('ReceiptDone');
}
