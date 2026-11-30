export type Target = {color:string;size:number};
export interface Pattern {name:string;rows:string[];fineRows?:string[];variantRows?:string[];capacity:number;}
export function prepareField(pattern:Pattern){
    // Subdivide each painted tile into four separately harvestable plants.
    const rows=pattern.rows.length,cols=pattern.rows[0].length;
    const pitch=584/(2*Math.max(rows,cols));
    const plants:{x:number;y:number;color:string}[]=[];
    pattern.rows.forEach((line,r)=>[...line].forEach((color,c)=>{
        if(color==='.')return;
        for(let v=0;v<2;v++)for(let u=0;u<2;u++)plants.push({
            x:308+(2*c+u+.5-cols)*pitch,y:308+(2*r+v+.5-rows)*pitch,color});
    }));
    plants.sort((a,b)=>a.y-b.y||a.x-b.x);
    const amounts=['Y','R','B'].map(k=>plants.filter(p=>p.color===k).length);
    const queue:Target[]=[], cycle=[0,1,0,2,1,2];
    // Balance tail jars so no one-grain tail replaces a large target.
    const byColor=amounts.map((n,c)=>{
        const count=Math.ceil(n/pattern.capacity);
        return Array.from({length:count},(_,i)=>({color:'YRB'[c],size:Math.floor(n/count)+(i<n%count?1:0)}));
    });
    while(byColor.some(a=>a.length))for(const c of cycle){const j=byColor[c].shift();if(j)queue.push(j);}
    const lanes=[0,1,2].map(i=>queue.filter((_,k)=>k%3===i));
    return {name:pattern.name,pitch,pickupRadius:pitch*.33,plants,queue,lanes};
}
