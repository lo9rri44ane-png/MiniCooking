import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';import{BOARD_CALIBRATION}from'../assets/scripts/features/kitchen/BoardCalibration.ts';import{CAMPAIGN_LEVELS}from'../assets/scripts/features/kitchen/CampaignData.ts';import{initialState,move}from'../assets/scripts/features/kitchen/Rules.ts';import{guideFor}from'../assets/scripts/features/kitchen/TutorialFlow.ts';
test('v17 originals remain archived and current artwork retains dimensions, sprite UUIDs and exact board calibration',async()=>{
 const m=JSON.parse(await readFile('art/breakfast/v17/manifests/assets.json','utf8'));
 const [scenes,objects]=await Promise.all(['restaurant-harvest-assets','restaurant-components'].map(async name=>JSON.parse(await readFile('art/illustrated-ui/verification/'+name+'.json'))));
 const replacements=new Map([...scenes,...objects].map(row=>[row.target,row]));
 const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
 assert.equal(m.assets.length,24);assert.equal(new Set(m.assets.map(a=>a.key)).size,24);
 for(const a of m.assets){
  assert.ok(a.runtime.startsWith('assets/resources/art/latest/'));assert.equal(a.visualReview,'complete-contact-review');
  const [archived,b,metadata]=await Promise.all([readFile(a.backup),readFile(a.runtime),readFile(a.runtime+'.meta','utf8')]);
  const current=replacements.get(a.runtime),meta=JSON.parse(metadata);
  assert.equal(hash(archived),a.sha256);assert.equal(hash(b),current?.sha256??a.sha256);
  if(current?.previousSha256)assert.equal(current.previousSha256,a.sha256);
  if(current?.uuid)assert.equal(meta.uuid,current.uuid);
  assert.equal(b.readUInt32BE(16),a.width);assert.equal(b.readUInt32BE(20),a.height);
  assert.ok(Object.values(meta.subMetas).some(s=>s.importer==='sprite-frame'));
  if(a.key.startsWith('board/street_board_')){assert.equal(a.width,620);assert.equal(a.height,600);}
  else if(!a.fullBleed)assert.ok(a.safeMargin>=3,a.key);
 }
 assert.deepEqual(JSON.parse(await readFile('art/breakfast/v17/manifests/board-calibration.json','utf8')),BOARD_CALIBRATION);
 const edges=JSON.parse(await readFile('art/breakfast/v17/manifests/board-alpha-audit.json','utf8'));
 assert.deepEqual(edges.map(x=>[x.size,x.sameAlpha,x.changedAlphaPixels]),[[4,true,0],[5,true,0],[6,true,0]]);
});
test('new mechanism tutorials click the actual tile and teach a real solution prefix through first activation',()=>{for(const[id,key,kind]of[[41,'stop-pad','stop-pad'],[81,'switch-door','door-toggle'],[121,'conveyor','conveyor']]){const l=CAMPAIGN_LEVELS.find(l=>l.id===id),g=guideFor(key,l);assert.equal(g.mandatory,true);assert.equal(g.steps[0].kind,'click');assert.equal(g.steps[0].target,'mechanic:'+key);const moves=g.steps.filter(s=>s.kind==='swipe');assert.ok(moves.length>0&&moves.length<=3);assert.deepEqual(moves.map(s=>s.direction),l.solution.slice(0,moves.length));let state=initialState(l),seen=false;for(const step of moves){const result=move(l,state,step.direction);state=result.state;if(result.events.some(e=>e.kind===kind))seen=true;}assert.ok(seen,key+' lesson must activate its real mechanic');}});
