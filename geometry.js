/* Shared 2D primitives. Coordinates and offsets use cm. A positive signed area
   follows the clockwise direction on screen, with +y pointing down. */
const Geo=(()=>{
 const EPS=1e-7
 const add=([x,y],[u,v])=>[x+u,y+v], sub=([x,y],[u,v])=>[x-u,y-v]
 const mul=([x,y],k)=>[x*k,y*k], dot=([x,y],[u,v])=>x*u+y*v
 const cross=(a,b,c)=> (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
 const turn=([x,y],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]
 const next=(p,i)=>p[(i+1)%p.length]
 const area=p=>p.reduce((s,a,i)=>s+cross([0,0],a,next(p,i)),0)/2
 const round=x=>Math.round(x*100)/100
 function bounds(p){
   const x=p.map(a=>a[0]),y=p.map(a=>a[1])
   const l=Math.min(...x),t=Math.min(...y),r=Math.max(...x),b=Math.max(...y)
   return {l,t,r,b,w:r-l,d:b-t,cx:(r+l)/2,cy:(t+b)/2}
 }
 function nearest(a,b,p){
   const v=sub(b,a),l=distance(a,b)
   const k=Math.max(0,Math.min(1,dot(sub(p,a),v)/(l*l||1)))
   const q=add(a,mul(v,k))
   return {p:q,dist:distance(p,q),at:k*l}
 }
 function on(a,b,p){
   return Math.abs(cross(a,b,p))<EPS && p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS
 }
 function intersects(a,b,c,d){
   return (cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)
 }
 function valid(p,min=0.001){
   if(!Array.isArray(p)||p.length<3||p.length>128||p.some(a=>!Array.isArray(a)||a.length!==2||!a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e5)))return false
   if(Math.abs(area(p))<EPS)return false
   for(let i=0;i<p.length;i++){
     const a=p[i],b=next(p,i),c=next(p,i+1)
     if(distance(a,b)<min||on(a,b,c)||on(b,c,a))return false
     for(let j=i+2;j<p.length;j++){
       if(i===0&&j===p.length-1)continue
       if(intersects(a,b,p[j],next(p,j)))return false
     }
   }
   return true
 }
 function inside(poly,p){
   let hit=false
   for(let i=0;i<poly.length;i++){
     const a=poly[i],b=next(poly,i)
     if(on(a,b,p))return true
     if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))hit=!hit
   }
   return hit
 }
 // Check every part of an edge, even when the edge passes through the
 // vertices of a concave notch without crossing the interior of a side.
 function segmentInside(poly,a,b){
   if(!inside(poly,a)||!inside(poly,b))return false
   const v=sub(b,a),ts=[0,1]
   poly.forEach((c,i)=>{
     const d=next(poly,i),q=sub(d,c),k=cross([0,0],v,q)
     if(Math.abs(k)<EPS){
       if(on(a,b,c))ts.push(dot(sub(c,a),v)/(dot(v,v)||1))
       return
     }
     const t=cross(a,c,d)/k,u=cross(a,c,b)/k
     if(t>EPS&&t<1-EPS&&u>=-EPS&&u<=1+EPS)ts.push(t)
   })
   if(ts.length===2)return inside(poly,add(a,mul(v,.5)))
   ts.sort((a,b)=>a-b)
   return ts.every((t,i)=>!i||inside(poly,add(a,mul(v,(ts[i-1]+t)/2))))
 }
 const encloses=(poly,shape)=>shape.every((p,i)=>segmentInside(poly,p,next(shape,i)))
 function triangles(points){
   const poly=area(points)>0?points.slice():points.slice().reverse(),out=[]
   while(poly.length>3){
     const index=poly.findIndex((b,i)=>{
       const a=poly[(i+poly.length-1)%poly.length],c=next(poly,i)
       if(cross(a,b,c)<EPS)return false
       return !poly.some(p=>p!==a&&p!==b&&p!==c&&cross(a,b,p)>=-EPS&&cross(b,c,p)>=-EPS&&cross(c,a,p)>=-EPS)
     })
     if(index<0)break
     out.push([poly[(index+poly.length-1)%poly.length],poly[index],next(poly,index)])
     poly.splice(index,1)
   }
   if(poly.length===3)out.push(poly)
   return out
 }
 function separated(a,b){
   return a.some((p,i)=>b.every(q=>cross(p,next(a,i),q)<=EPS))
 }
 function overlap(a,b){
   const x=bounds(a),y=bounds(b)
   if(x.r<=y.l+EPS||y.r<=x.l+EPS||x.b<=y.t+EPS||y.b<=x.t+EPS)return false
   const bts=triangles(b)
   return triangles(a).some(p=>bts.some(q=>!separated(p,q)&&!separated(q,p)))
 }
 // The property belongs to one object. Old grouped settings are accepted
 // while loading a backup and then converted to individual switches.
 const allows=o=>o.allowOverlap===true||(o.allowOverlap===undefined&&!!o.stack?.length)
 const canOverlap=(a,b)=>a!==b&&(allows(a)||allows(b))
 function validStacks(list){
   return list.every(o=>(o.allowOverlap===undefined||typeof o.allowOverlap==='boolean')&&
     (o.layer===undefined||Number.isSafeInteger(o.layer)&&o.layer>=0)&&
     (o.stack===undefined||Array.isArray(o.stack)&&o.stack.length<=1500&&
       o.stack.every(k=>typeof k==='string'&&/^[a-z0-9]{1,40}$/.test(k))))
 }
 function setOverlap(list,enabled){
   for(const o of list){
     o.allowOverlap=enabled
     delete o.stack
   }
 }
 // Back to front. Structural array indices are also wall and opening IDs.
 // Store ranks separately so changing display order never changes those IDs.
 function layers(list,below=()=>false){
   const rank=o=>o.layer??(below(o)?-1:Number.MAX_SAFE_INTEGER)
   return list.slice().sort((a,b)=>rank(a)-rank(b))
 }
 const spaceLayers=g=>layers([...g.yards,...(g.blocks||[g])])
 const pointsOf=o=>o.points||o.outline
 function reorder(order,list,action){
   const chosen=new Set(list),up=action==='raise'||action==='front'
   const next=order.slice()
   if(up)next.reverse()
   if(action==='front'||action==='back'){
     next.sort((a,b)=>Number(chosen.has(b))-Number(chosen.has(a)))
   }else{
     for(let i=1;i<next.length;i++){
       if(chosen.has(next[i])&&!chosen.has(next[i-1]))[next[i-1],next[i]]=[next[i],next[i-1]]
     }
   }
   if(up)next.reverse()
   if(next.some((o,i)=>o!==order[i]))next.forEach((o,i)=>o.layer=i)
 }
 function inBox(a,b,points){
   const {l,t,r,b:bottom}=bounds([a,b])
   return points.every(([x,y])=>x>=l-EPS&&x<=r+EPS&&y>=t-EPS&&y<=bottom+EPS)
 }
 // Between consecutive vertices and edge intersections the union of the
 // vertical sections has linear length. Its midpoint gives the exact area.
 function indoorArea(rooms){
   const sum=list=>list.reduce((total,r)=>total+Math.abs(area(r.points)),0)
   if(rooms.length<2||!rooms.some(allows))return sum(rooms)
   // Unmarked neighbours may intersect any marked room, too.
   const frames=rooms.map(r=>bounds(r.points)),allowed=frames.filter((b,i)=>allows(rooms[i]))
   const intersecting=rooms.filter((r,i)=>{
     const b=frames[i]
     return allowed.some(a=>a.r>b.l&&a.l<b.r&&a.b>b.t&&a.t<b.b)
   })
   let total=sum(rooms.filter(r=>!intersecting.includes(r)))
   const cuts=new Set(),edges=[]
   for(const r of intersecting)r.points.forEach((p,i)=>{
     const q=next(r.points,i)
     cuts.add(p[0])
     if(p[0]===q[0])return
     const m=(p[1]-q[1])/(p[0]-q[0]),c=p[1]-m*p[0],l=Math.min(p[0],q[0]),h=Math.max(p[0],q[0])
     for(const e of edges){
       if(e.r===r||e.h<=l||h<=e.l||e.m===m)continue
       const x=(c-e.c)/(e.m-m)
       if(x>Math.max(l,e.l)&&x<Math.min(h,e.h))cuts.add(x)
     }
     edges.push({l,h,r,m,c})
   })
   const xs=[...cuts].sort((a,b)=>a-b)
   for(let i=1;i<xs.length;i++){
     const x=(xs[i]+xs[i-1])/2,sections=new Map(),intervals=[]
     for(const e of edges)if(e.l<x&&x<e.h){
       if(!sections.has(e.r))sections.set(e.r,[])
       sections.get(e.r).push(e.m*x+e.c)
     }
     for(const ys of sections.values()){
       ys.sort((a,b)=>a-b)
       for(let j=1;j<ys.length;j+=2)intervals.push([ys[j-1],ys[j]])
     }
     let end=-Infinity
     for(const [lo,hi] of intervals.sort((a,b)=>a[0]-b[0])){
       total+=Math.max(0,hi-Math.max(lo,end))*(xs[i]-xs[i-1])
       end=Math.max(end,hi)
     }
   }
   return total
 }
 function normalize(p){
   const b=bounds(p)
   return p.map(([x,y])=>[(x-b.l)/(b.w||1),(y-b.t)/(b.d||1)])
 }
 function shape(name,w=1,d=1){
   let p=[[0,0],[1,0],[1,1],[0,1]]
   if(name==='L')p=[[0,0],[1,0],[1,.47],[.45,.47],[.45,1],[0,1]]
   if(name==='U')p=[[0,0],[.3,0],[.3,.48],[.7,.48],[.7,0],[1,0],[1,1],[0,1]]
   if(name==='angle')p=[[0,0],[.72,0],[1,.27],[1,1],[0,1]]
   if(name==='trapezoid')p=[[.18,0],[.82,0],[1,1],[0,1]]
   if(name==='oval')p=Array.from({length:48},(_,i)=>add([.5,.5],turn([.5,0],i*Math.PI/24)))
   return p.map(([x,y])=>[x*w,y*d])
 }
 const world=(f,x,y)=>add([f.x,f.y],turn([x,y],f.a*Math.PI/180))
 const footprint=f=>(f.shape||shape('rect')).map(([x,y])=>world(f,(x-.5)*f.w,(y-.5)*f.d))
 function resize(f,grip,delta,ratio=false){
   const [sx,sy]=grip,[dx,dy]=turn(delta,-f.a*Math.PI/180)
   let w=Math.max(1,Math.min(5000,f.w+sx*dx)),d=Math.max(1,Math.min(5000,f.d+sy*dy))
   if(ratio&&sx&&sy){
     const k=Math.max(1/f.w,1/f.d,Math.min(5000/f.w,5000/f.d,Math.abs(w/f.w-1)>Math.abs(d/f.d-1)?w/f.w:d/f.d))
     w=f.w*k;d=f.d*k
   }
   w=round(w);d=round(d)
   const [x,y]=world(f,sx*(w-f.w)/2,sy*(d-f.d)/2)
   return {x,y,w,d}
 }
 function pieces(layout){
   const edges=[]
   function edge(key,a,b,thick,sign,role){
     const length=distance(a,b),u=mul(sub(b,a),1/(length||1)),n=[-u[1]*sign,u[0]*sign]
     const at=(s,offset=0)=>add(add(a,mul(u,s)),mul(n,offset))
     edges.push({key,a,b,thick,role,length,u,n,at})
   }
   function ring(points,prefix,role,thick){
     points.forEach((p,i)=>edge(prefix+i,p,next(points,i),thick,area(points)<0?-1:1,role))
   }
   if(layout.blocks){
     layout.blocks.forEach((r,j)=>{
       ring(r.points,'r'+j+'.','body',12)
       for(const e of edges.slice(-r.points.length)){
         const side=Math.abs(e.n[0])>Math.abs(e.n[1])?(e.n[0]<0?1:3):(e.n[1]>0?0:2)
         e.room=j;e.side=side;e.thick=r.sides[side]
       }
     })
   }else ring(layout.outline,'b','body',14)
   layout.yards.forEach((y,i)=>ring(y.points,'y'+i+'.','yard',4))
   layout.walls.forEach((w,i)=>edge('i'+i,w.a,w.b,w.thick,1,'inside'))
   return edges
 }
 function aperture(o,e){
   const sign=o.reverse?-1:1
   const n=mul(e.n,sign),off=e.role==='body'?-e.thick/2:0
   return {...o,edge:e,base:e.at(o.start,off),n,u:e.u}
 }
 function swings(o){
   if(!['d','double'].includes(o.kind))return []
   const size=o.size/(o.kind==='double'?2:1)
   return (o.kind==='double'?[false,true]:[o.flip]).map(flip=>{
     const [x,y]=o.edge.at(o.start+(flip?o.size:0)),[dx,dy]=o.n,[ux,uy]=mul(o.u,flip?-1:1)
     return {x,y,dx,dy,ux,uy,size}
   })
 }
 const allPoints=g=>[...(g.blocks?g.blocks.flatMap(r=>r.points):g.outline),...g.yards.flatMap(y=>y.points)]
 function translate(g,x,y){
   for(const p of [...allPoints(g),...g.walls.flatMap(w=>[w.a,w.b])]){p[0]+=x;p[1]+=y}
 }
 // Keep a partition attached when its supporting perimeter edge moves.
 function followPerimeter(old,g){
   const contours=plan=>[...(plan.blocks?plan.blocks.map(r=>r.points):[plan.outline]),...plan.yards.map(y=>y.points)]
   const before=contours(old),after=contours(g)
   old.walls.forEach((wall,i)=>{
     for(const end of ['a','b']){
       const v=wall[end]
       for(let k=0;k<before.length;k++){
         const p=before[k],q=after[k]
         if(!q||p.length!==q.length)continue
         const b=bounds(p)
         if(v[0]<b.l-EPS||v[0]>b.r+EPS||v[1]<b.t-EPS||v[1]>b.b+EPS)continue
         let applied=false
         for(let j=0;j<p.length;j++){
           const a=p[j],b=next(p,j),u=q[j],w=next(q,j)
           if(!on(a,b,v)||(!distance(a,u)&&!distance(b,w)))continue
           const snap=nearest(u,w,v)
           if(snap.dist<EPS)continue
           g.walls[i][end]=on(a,a,v)?u.slice():on(b,b,v)?w.slice():snap.p
           applied=true;break
         }
         if(applied)break
       }
     }
   })
 }
 function band(e,from=0,to=e.length){
   return [e.at(from),e.at(to),e.at(to,-e.thick),e.at(from,-e.thick)]
 }
 // Fill the exterior join at a convex corner, including unequal side widths.
 function joins(edges){
   const result=[],rooms=edges.filter(e=>e.room!=null)
   for(let i=0;i<rooms.length;i++){
     const a=rooms[i],b=rooms[i+1]?.room===a.room?rooms[i+1]:rooms.find(e=>e.room===a.room)
     if(!a.thick||!b.thick||dot(a.n,b.u)<EPS)continue
     const v=a.b,p=a.at(a.length,-a.thick),q=b.at(0,-b.thick)
     const k=-dot(sub(p,q),b.n)/dot(a.u,b.n)
     const m=add(p,mul(a.u,k))
     result.push(distance(v,m)>3*Math.max(a.thick,b.thick)?[v,p,q]:[v,p,m,q])
   }
   return result
 }
 // Project a doorway onto the room facing the same section of wall.
 function sharedCut(e,o){
   const a=o.edge
   if(e.room==null||a.room==null||a.room===e.room||dot(e.n,a.n)>-.9999999)return
   const gap=dot(sub(a.a,e.a),e.n)
   if(Math.abs(gap+Math.max(a.thick,e.thick))>.01)return
   const ts=[o.start,o.start+o.size].map(t=>dot(sub(a.at(t),e.a),e.u))
   const start=Math.max(0,Math.min(...ts)),end=Math.min(e.length,Math.max(...ts))
   if(end>start+.001)return {start,size:end-start,mirror:true}
 }
 const wallSize=v=>Number.isFinite(v)&&v>=0&&v<=150
 function blockError(g){
   if(g.defaultWall!=null&&!wallSize(g.defaultWall))return '默认墙厚应为 0 至 150 cm。'
   if(!Array.isArray(g.blocks)||!g.blocks.length||g.blocks.length>128)return '户型至少需要一个房间，最多支持 128 个。'
   for(const r of g.blocks){
     if(!r||typeof r.name!=='string'||!r.name.trim()||r.name.length>60||!valid(r.points,.1))return '请检查区域名称和形状，边线不能交叉或折返。'
     const b=bounds(r.points)
     if(Math.min(b.w,b.d)<19.999||Math.max(b.w,b.d)>20000.001)return '每个区域的长宽应在 20 至 20000 cm 之间。'
     if(!Array.isArray(r.sides)||r.sides.length!==4||!r.sides.every(wallSize))return '请为上、右、下、左四面墙填写 0 至 150 cm 的墙厚。'
   }
   if(!validStacks(g.blocks))return '房间的重叠设置无效。'
   const edges=pieces({blocks:g.blocks,walls:[],yards:[]})
   for(let i=0;i<g.blocks.length;i++){
     const r=g.blocks[i]
     for(let j=0;j<i;j++){
       const o=g.blocks[j]
       if(canOverlap(r,o))continue
       const a=bounds(r.points),b=bounds(o.points),sep=Math.max(...r.sides,...o.sides)
       if(a.l>=b.r+sep||a.r<=b.l-sep||a.t>=b.b+sep||a.b<=b.t-sep)continue
       if(overlap(r.points,o.points))return '「'+r.name+'」与「'+o.name+'」重叠，请分开或为其中一个区域开启「允许重叠」。'
       if(edges.some(e=>e.thick>0&&(e.room===i?overlap(band(e),o.points):e.room===j&&overlap(band(e),r.points))))
         return '「'+r.name+'」与「'+o.name+'」之间墙厚不足，请将它们分开或调整墙厚。'
     }
   }
   return ''
 }
 function check(g){
   const name=s=>typeof s==='string'&&s.trim().length&&s.length<=60
   if(g.blocks){const err=blockError(g);if(err)return err}
   else if(!valid(g.outline,1))return '外轮廓需要至少三个角点，边线不可交叉或折返。'
   else if(g.defaultWall!=null&&!wallSize(g.defaultWall))return '默认墙厚应为 0 至 150 cm。'
   if(!Array.isArray(g.yards)||g.yards.length>32||!Array.isArray(g.walls)||g.walls.length>300||!Array.isArray(g.openings)||g.openings.length>400)return '请检查院落、墙体和门窗数据。'
   const spaces=g.blocks?[...g.blocks]:[g]
   if(!validStacks([...spaces,...g.yards]))return '区域的重叠设置无效。'
   const zones=g.blocks?g.blocks.map(r=>r.points):[g.outline]
   for(const yard of g.yards){
     if(!name(yard.name)||!valid(yard.points,1))return '请检查院落名称和轮廓，边线不能交叉。'
     if(zones.some((zone,i)=>!canOverlap(spaces[i],yard)&&overlap(zone,yard.points)))return '院落与其他区域重叠，请分开或为其中一个区域开启「允许重叠」。'
     spaces.push(yard)
     zones.push(yard.points)
   }
   const b=bounds(allPoints(g))
   if(b.w>20000||b.d>20000||b.w<20||b.d<20)return '总宽度和进深须在 20 至 20000 cm 之间。'
   for(const wall of g.walls){
     if(![wall.a,wall.b].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!wallSize(wall.thick)||distance(wall.a,wall.b)<1)return '请检查墙体的端点和厚度。'
     if(!zones.some(poly=>segmentInside(poly,wall.a,wall.b)))return '隔墙的两个端点和墙线需位于同一区域内。'
   }
   const edges=pieces(g)
   for(const [i,o] of g.openings.entries()){
     const e=edges.find(e=>e.key===o.key)
     if(!e||!['w','d','double','sliding','gap'].includes(o.kind)||!Number.isFinite(o.start)||!Number.isFinite(o.size)||o.start<0||o.size<5||o.start+o.size>e.length+.001)return '第 '+(i+1)+' 个门窗超出墙段，请移动位置或缩小宽度。'
     if(o.height!=null&&(!Number.isFinite(o.height)||o.height<5||o.height>1000))return '门窗高度应为 5 至 1000 cm。'
     if(g.openings.slice(0,i).some(p=>{
       const other=p.key===e.key?p:sharedCut(e,aperture(p,edges.find(f=>f.key===p.key)))
       return other&&other.start+other.size>o.start+.001&&o.start+o.size>other.start+.001
     }))return '同一段墙上的门窗不能重叠。'
   }
   return ''
 }
 return {allows,canOverlap,validStacks,layers,spaceLayers,pointsOf,reorder,setOverlap,inBox,indoorArea,band,joins,sharedCut,blockError,add,sub,mul,dot,distance,turn,round,next,area,bounds,nearest,valid,inside,segmentInside,encloses,triangles,overlap,normalize,shape,world,footprint,resize,pieces,aperture,swings,allPoints,translate,followPerimeter,check}
})()
if(typeof module!=='undefined')module.exports=Geo
