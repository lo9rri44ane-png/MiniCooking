import test from 'node:test';
import assert from 'node:assert/strict';
import {Harvest, BAG_SIZE} from '../assets/scripts/features/harvest/Harvest.ts';

test('full unmatched bag loses only after current jars have drained',()=>{
    const g=new Harvest();
    const blue=g.plants.map((p,i)=>p.color===2?i:-1).filter(i=>i>=0);
    for(const i of blue.slice(0,BAG_SIZE-1))g.pick(i);
    assert.equal(g.status,'playing');
    g.pick(blue[BAG_SIZE-1]);
    assert.equal(g.status,'lost');
    assert.equal(g.load,BAG_SIZE);
    g.pick(0);
    assert.equal(g.collected,BAG_SIZE);
});
test('replacement jar drains buffered berries and every harvest fits the fixed queue',()=>{
    const g=new Harvest();
    function pick(color){const i=g.plants.findIndex(p=>!p.picked&&p.color===color);assert.ok(i>=0);g.pick(i);}
    for(let n=0;n<7;n++)pick(2);
    for(let n=0;n<9;n++)pick(0);
    assert.equal(g.load,0);
    assert.equal(g.jars[0].fill,7);
    while(g.status==='playing')pick(g.jars.find(j=>j.color>=0).color);
    assert.equal(g.status,'won');
    assert.equal(g.collected,108);
    assert.equal(g.load,0);
});

test('butterfly shipping field replays every swept segment without a blocked jar',async()=>{
    const {readFile}=await import('node:fs/promises');
    const {contactAt}=await import('../assets/scripts/features/harvest/Harvest.ts');
    const load=async path=>JSON.parse(await readFile(new URL(path,import.meta.url)));
    const design=await load('../docs/harvest/levels/05.json');
    const level=await load('../assets/resources/art/latest/harvest/butterfly/level.json');
    assert.deepEqual(level.plants,design.plants);
    assert.deepEqual(level.queue,design.queue);
    const g=new Harvest(level);
    let [ax,ay]=design.start;
    for(const [bx,by] of design.proof.polyline){
        const hits=g.plants.flatMap((p,i)=>{
            const t=contactAt(ax-308,398-ay,bx-308,398-by,p.x,p.y,level.pickupRadius);
            return !p.picked&&Number.isFinite(t)?[{i,t}]:[];
        }).sort((a,b)=>a.t-b.t);
        for(const {i} of hits)g.pick(i);
        assert.equal(g.load,0);
        ax=bx;ay=by;
    }
    assert.equal(g.collected,120);assert.equal(g.status,'won');
});

test('five dense maps: per-slot preview identity, reachable lanes and exact jar totals',async()=>{
    const {readFile}=await import('node:fs/promises');
    const {prepareField}=await import('../assets/scripts/features/harvest/HarvestCampaign.ts');
    const patterns=JSON.parse(await readFile(new URL('../assets/resources/art/latest/harvest/butterfly/campaign.json',import.meta.url)));
    for(const pattern of patterns){
        const l=prepareField(pattern),game=new Harvest(l);
        assert.ok(l.pickupRadius<l.pitch/2);assert.ok(l.plants.length>=84);
        assert.ok(l.queue.every(j=>j.size<=pattern.capacity));
        const keys=new Set(l.plants.map(p=>p.x+','+p.y));assert.equal(keys.size,l.plants.length);
        while(game.status==='playing'){
            const s=game.jars.findIndex(j=>j.color>=0),color=game.jars[s].color;
            const i=game.plants.findIndex(p=>!p.picked&&p.color===color);
            assert.ok(i>=0);const prior=[0,1,2].map(k=>game.preview(k));
            const drops=game.pick(i);assert.equal(game.load,0);
            for(const d of drops)if(d.full)assert.equal(d.after.color,prior[d.slot]??-1);
            for(let k=0;k<3;k++)if(k!==s)assert.equal(game.preview(k),prior[k]);
        }
        assert.equal(game.status,'won');

    }
});
