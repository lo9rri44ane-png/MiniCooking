import assert from 'node:assert/strict';

export const careerSave='docs/verification/first-week/career-save.json';
export const beforeServiceSave='docs/verification/first-week/legacy-week-v1.json';
export const stations={
 harvest:{place:'garden',title:'谷仓清点',selector:'HarvestSelect',board:'HarvestPage'},
 restaurant:{place:'night',title:'早餐档帮厨',selector:'CampaignSelect',board:'KitchenGame'},
 bubble:{place:'fishing',title:'河面打捞',selector:'BubbleSelect',board:'BubblePlay'},
 packing:{place:'market',title:'餐盒分装',selector:'Demo2SelectPage',board:'Demo2PlayPage'},
 jigsaw:{place:'market',title:'旧物修补',selector:'JigsawSelect',board:'JigsawPage'},
};

export function townJourney(page){
 const pos=name=>page.evaluate(async name=>{
  if(!window.System)return null;
  const c=await System.import('cc'),scene=c.director?.getScene();
  const t=scene?.getComponentsInChildren(c.UITransform).find(t=>t.node.activeInHierarchy&&t.node.name===name);
  if(!t)return null;
  const cv=document.querySelector('#GameCanvas'),r=cv.getBoundingClientRect(),cam=scene.getComponentInChildren(c.Canvas).cameraComponent;
  const at=(x,y)=>{const p=cam.worldToScreen(t.convertToWorldSpaceAR(new c.Vec3(x,y)));return {x:r.x+p.x*r.width/cv.width,y:r.y+(cv.height-p.y)*r.height/cv.height};};
  const a=at(0,0),b=at(t.width/2,t.height/2);return {...a,w:2*Math.abs(a.x-b.x),h:2*Math.abs(a.y-b.y)};
 },name);
 async function find(name){
  for(let i=0;i<280;i++){const p=await pos(name);if(p)return [p.x,p.y];await page.waitForTimeout(120);}
  const visible=await page.evaluate(async()=>{const c=await System.import('cc');return c.director?.getScene()?.getComponentsInChildren(c.Label).filter(l=>l.enabledInHierarchy&&l.node.activeInHierarchy).slice(0,36).map(l=>l.string);});
  throw Error('无法进入 '+name+'，当前画面 '+JSON.stringify(visible));
 }
 const tap=async name=>page.mouse.click(...await find(name));
 const captions=id=>page.evaluate(async id=>{const c=await System.import('cc'),n=c.director.getScene()?.getComponentsInChildren(c.UITransform).find(t=>t.node.name===id&&t.node.activeInHierarchy)?.node;return n?.getComponentsInChildren(c.Label).filter(l=>l.enabledInHierarchy&&l.node.activeInHierarchy).map(l=>l.string)??[];},id);
 async function frame(w,h){await page.evaluate(async([w,h])=>{const c=await System.import('cc');c.screen.windowSize=new c.Size(w,h);},[w,h]);await page.waitForTimeout(230);}
 async function boot(w=720,h=1280){
  await page.goto('http://127.0.0.1:7456/?autoReload=false',{waitUntil:'domcontentloaded'});
  await find('HomeOuting');await frame(w,h);
  const week=await page.evaluate(()=>JSON.parse(localStorage.getItem('minicooking.merge.v1')).week);
  assert.equal(week.choices.length,7);assert.equal(week.life.career,'cook');assert.ok(week.bag['夜厨房门牌']);assert.equal(await pos('HomeCollection'),null);
 }
 async function bulletin(){
  if(!await pos('TownBulletin'))await tap('HomeOuting');
  await tap('TownBulletin');await find('BannerViewport');assert.deepEqual(await captions('CollectionTitle'),['街坊差事']);
 }
 async function reveal(key){
  const id='Banner-'+key;
  for(let i=0;i<14;i++){
   const q=await pos(id),v=await pos('BannerViewport');
   if(!q||!v){await page.waitForTimeout(100);continue;}
   if(q.y>v.y-v.h*.47&&q.y<v.y+v.h*.47)return q;
   const dir=q.y>v.y?1:-1;
   await page.mouse.move(v.x+45,v.y+dir*v.h*.24);await page.mouse.down();
   await page.mouse.move(v.x+45,v.y-dir*v.h*.24,{steps:12});await page.mouse.up();await page.waitForTimeout(320);
  }
  throw Error('差事牌未显示 '+id);
 }
 async function venue(key){
  const {place,selector,title}=stations[key],q=await reveal(key);
  assert.ok((await captions('Banner-'+key)).includes(title));
  await page.mouse.click(q.x,q.y);await find('TownVisit-'+place);await find('Station-'+key);
  assert.equal(await pos(selector),null,'差事牌先到对应地点');
 }
 async function select(key){await tap('Station-'+key);await find(stations[key].selector);await find('Level-1');}
 async function returned(key){
  const {place,selector}=stations[key];await find('TownVisit-'+place);await find('Station-'+key);
  assert.equal(await pos(selector),null);assert.equal(await pos('BannerViewport'),null);
 }
 async function leavePlace(){await tap('LeavePlace');await find('TownBulletin');}
 async function completeBreakfast(){
  await tap('GuideTarget');
  for(const [focus,dx,dy] of [['leaf',.21,0],['tomato',0,-.21]]){
   await find('GuideFocus-ingredient:'+focus);const board=await pos('Board');
   await page.mouse.move(board.x,board.y);await page.mouse.down();await page.mouse.move(board.x+dx*board.w,board.y+dy*board.w,{steps:9});await page.mouse.up();
  }
  await find('Dialog-返回');
 }
 return {pos,find,tap,captions,frame,boot,bulletin,reveal,venue,select,returned,leavePlace,completeBreakfast};
}
