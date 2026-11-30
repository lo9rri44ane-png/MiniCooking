export const CROPS = ['corn', 'strawberry', 'blueberry','pea','pumpkin','rice'] as const;
export const JAR_SIZE = 9;
export const BAG_SIZE = 8;
const QUEUE = [0, 1, 0, 2, 1, 2, 0, 2, 1, 0, 1, 2];

export function makeField() {
    return Array.from({length: 108}, (_, i) => {
        const col = i % 9, row = Math.floor(i / 9);
        return {x: (col - 4) * 66 + Math.sin(i * 19) * 5,
            y: 403 - row * 57 + Math.sin(i * 37) * 4,
            color: (Math.floor(row / 3) + Math.floor(col / 3)) % 3, picked: false};
    });
}

export class Harvest {
    readonly plants: ReturnType<typeof makeField>;
    private readonly queue: {color:number;size:number}[];
    readonly jars: {color:number;size:number;fill:number}[];
    private lanes?: {color:number;size:number}[][];
    preview(slot:number){return this.lanes?.[slot][0]?.color;}
    /** Reserve one newly spawned ingredient; used only by the bubble mode. */
    reserveSupply(color:number){
        if(!this.lanes)throw Error('动态供给需要独立瓶队列');
        const slot=this.jars.findIndex(j=>j.color===color);
        if(slot<0)throw Error('该颜色没有剩余容器');
        const lane=this.lanes[slot],tail=lane[lane.length-1];
        if(tail)tail.size++;else this.jars[slot].size++;
    }
    constructor(level?: {plants:{color:string;x:number;y:number}[];queue:{color:string;size:number}[];lanes?:{color:string;size:number}[][]}) {
        const index=(key:string)=>'YRBGOW'.indexOf(key);
        this.plants=level ? level.plants.map(p=>({x:p.x-308,y:398-p.y,color:index(p.color),picked:false})) : makeField();
        this.queue=level ? level.queue.map(j=>({color:index(j.color),size:j.size})) : QUEUE.map(color=>({color,size:JAR_SIZE}));
        this.lanes=level?.lanes?.map(l=>l.map(j=>({color:index(j.color),size:j.size})));
        this.jars=(this.lanes?this.lanes.map(l=>l.shift()??{color:-1,size:0}):this.queue.slice(0,3)).map(j=>({...j,fill:0}));
    }
    readonly bag = CROPS.map(()=>0);

    next = 3;
    collected = 0;
    status: 'playing' | 'won' | 'lost' = 'playing';
    get load() { return this.bag.reduce((a, b) => a + b, 0); }
    get upcoming() { return this.queue.slice(this.next, this.next + 2).map(j=>j.color); }
    fillOne(slot:number){
            const jar = this.jars[slot], color = jar.color;

            const full = ++jar.fill === jar.size;

            if (full) this.jars[slot] = {...((this.lanes?this.lanes[slot].shift():this.queue[this.next++]) ?? {color:-1,size:0}), fill:0};
            return {slot,color,full,capacity:jar.size,after:{...this.jars[slot]}};
    }
    pick(i: number) {
        const plant = this.plants[i];
        const drops: {slot: number; color: number; full: boolean; capacity:number; after:{color:number;size:number;fill:number}}[] = [];
        if (this.status !== 'playing' || !plant || plant.picked) return drops;
        plant.picked = true;
        this.collected++;
        this.bag[plant.color]++;
        for (;;) {
            const slot = this.jars.findIndex(j => j.color >= 0 && this.bag[j.color] > 0);
            if (slot < 0) break;
            this.bag[this.jars[slot].color]--;drops.push(this.fillOne(slot));
        }
        if (this.load >= BAG_SIZE) this.status = 'lost';
        else if (this.collected === this.plants.length && !this.load) this.status = 'won';
        return drops;
    }
}

// Return first contact along the whole movement segment, including tangencies.
export function contactAt(ax:number,ay:number,bx:number,by:number,x:number,y:number,r:number){
    const dx=bx-ax,dy=by-ay,ox=ax-x,oy=ay-y;
    const c=ox*ox+oy*oy-r*r;if(c<=0)return 0;
    const a=dx*dx+dy*dy;if(!a)return Infinity;
    const b=ox*dx+oy*dy,d=b*b-a*c;if(d<0)return Infinity;
    const t=(-b-Math.sqrt(d))/a;return t>=0&&t<=1?t:Infinity;
}
