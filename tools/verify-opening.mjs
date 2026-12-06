export async function finishOpening(page,find){
 const click=async name=>page.mouse.click(...await find(name));
 await find('HomeModal-Story');
 for(let i=0;i<2;i++){
  // Each new line starts typing. Tap the speech first to reveal it.
  await click('StorySpeech');await click('StoryNext');
 }
 await click('StoryChoice0');await click('SkipDialogue');await click('ReceiptDone');
}
