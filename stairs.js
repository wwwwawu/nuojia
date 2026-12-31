/* A stair belongs to the storey gap above 'lower'. Its first and last points
   are the centres of the lower and upper landings in building coordinates.
   Only the landing on the current level occupies that level's floor. */
const Stairs=(G=>{
 const templates={
   straight:['直梯',[[-125,0],[125,0]]],
   elbow:['L 形梯',[[-100,-85],[100,-85],[100,85]]],
   return:['U 形梯',[[-100,-60],[100,-60],[100,60],[-100,60]]]
 }
 const move=(points,v)=>points.map(p=>G.add(p,v))
 const preset=(key,center,upper=false)=>({
   draft:true,upper,points:move(templates[key][1],center),width:90,lowerDepth:80,upperDepth:80
 })
 // Use the same initial orientation, scale and centre in either editor.
 const fitPreset=(key,b)=>fitPath(preset(key,[0,0]),b)
 function fitPath(source,b){
   const s={...source,points:move(source.points,[0,0])}
   const fit=frame=>Math.min(1,.94*b.w/frame.w,.94*b.d/frame.d)
   let frame=G.bounds(parts(s).flat())
   if(fit({w:frame.d,d:frame.w})>fit(frame)){
     rotate(s,90)
     frame=G.bounds(parts(s).flat())
   }
   const k=Math.max(10/Math.min(s.width,s.lowerDepth,s.upperDepth),fit(frame))
   s.points=s.points.map(([x,y])=>[b.cx+(x-frame.cx)*k,b.cy+(y-frame.cy)*k])
   if(k<1)for(const key of ['width','lowerDepth','upperDepth'])s[key]=G.round(s[key]*k)
   return s
 }
 const direction=s=>{
   const [x,y]=G.sub(s.points[1],s.points[0])
   return (Math.atan2(y,x)*180/Math.PI+360)%360
 }
 function rotate(s,angle){
   const center=G.mul(s.points.reduce((v,p)=>G.add(v,p),[0,0]),1/s.points.length)
   s.points=s.points.map(p=>G.add(center,G.turn(G.sub(p,center),angle*Math.PI/180)))
 }
 function reverse(s){
   s.points.reverse()
   ;[s.lowerDepth,s.upperDepth]=[s.upperDepth,s.lowerDepth]
 }
 function segment(a,b){
   const length=G.distance(a,b),u=length?G.mul(G.sub(b,a),1/length):[1,0]
   const n=[-u[1],u[0]]
   const at=(x,y=0)=>G.add(a,G.add(G.mul(u,x),G.mul(n,y)))
   return {a,b,u,n,length,at}
 }
 function landing(s,upper=s.upper){
   const p=s.points,n=p.length
   const [x,y]=upper?p[n-1]:p[0],v=upper?G.sub(p[n-1],p[n-2]):G.sub(p[1],p[0])
   return {x,y,w:upper?s.upperDepth:s.lowerDepth,d:s.width,a:Math.atan2(v[1],v[0])*180/Math.PI,type:'box'}
 }
 function runs(s){
   const a=s.points.slice(1).map((b,i)=>segment(s.points[i],b)),half=s.width/2
   // Bisect each bend for a continuous strip without duplicate inner corners.
   const cuts=a.map((e,i)=>{
     if(!i)return G.mul(e.n,half)
     const prev=a[i-1],v=G.add(prev.n,e.n)
     const d=G.dot(v,e.n)
     return d<.1?G.mul(e.n,half):G.mul(v,half/d)
   })
   cuts.push(G.mul(a.at(-1).n,half))
   return a.map((e,i)=>{
     const l=i===0?s.lowerDepth/2:0,r=e.length-(i===a.length-1?s.upperDepth/2:0)
     const p=e.at(l),q=e.at(r)
     const poly=[G.add(p,cuts[i]),G.add(q,cuts[i+1]),G.sub(q,cuts[i+1]),G.sub(p,cuts[i])]
     const cross=t=>[G.add(poly[0],G.mul(G.sub(poly[1],poly[0]),t)),G.add(poly[3],G.mul(G.sub(poly[2],poly[3]),t))]
     return {...e,p,q,poly,cross,steps:Math.max(1,Math.min(80,Math.round((r-l)/24)))}
   })
 }
 function parts(s){return [G.footprint(landing(s,false)),...runs(s).map(r=>r.poly),G.footprint(landing(s,true))]}
 const hit=(s,p)=>parts(s).some(poly=>G.inside(poly,p))
 const pointOk=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=100000)
 function check(s){
   if(!s||!Array.isArray(s.points)||s.points.length<2||s.points.length>32||!s.points.every(pointOk))return '请为楼梯绘制 2 至 32 个有效路径点。'
   if(![s.width,s.lowerDepth,s.upperDepth].every(x=>Number.isFinite(x)&&x>=10&&x<=2000))return '梯宽和平台深度需在 10 至 2000 cm 之间。'
   const sections=runs(s)
   if(sections.some((r,i)=>i&&G.dot(r.u,sections[i-1].u)<-.9))return '楼梯转角过急，请拉开转角或增加一个路径点。'
   for(const r of sections){
     if(G.dot(G.sub(r.q,r.p),r.u)<1||!G.valid(r.poly,.001))return '梯段太短或拐角过急，请拉开路径点或缩小梯宽、平台深度。'
   }
   const polys=parts(s)
   for(let i=0;i<polys.length;i++)for(let j=0;j<i-1;j++){
     if(G.overlap(polys[i],polys[j]))return '楼梯路径折返重叠，请调整转角或梯宽。'
   }
   return ''
 }
 function origin(h){
   if(h.origin)return h.origin
   if(!h.layout)return [0,0]
   const b=G.bounds(h.layout.blocks?h.layout.blocks.flatMap(r=>r.points):h.layout.outline)
   return [-b.l,-b.t]
 }
 // A draft lives on its owner floor. Older projects have no top field
 // and use the floor directly above the lower landing.
 const top=s=>s.draft?s.lower:s.top??s.lower+1
 const touches=(s,i)=>s.lower===i||top(s)===i
 const destination=(s,i)=>s.draft?null:s.target??i+(s.upper?-1:1)
 function connect(s,i,target){
   if(target!=null&&(!Number.isInteger(target)||target<0||target===i))throw Error('请选择不同的目标楼层。')
   const upper=target!=null&&target<i
   if(upper!==s.upper)reverse(s)
   s.upper=upper
   s.draft=target==null
   if(s.draft)delete s.target
   else s.target=target
 }
 const local=(s,h,i)=>({
   upper:!s.draft&&i===top(s),...(s.draft?{draft:true}:{target:i===s.lower?top(s):s.lower}),
   points:move(s.points,G.mul(origin(h),-1)),
   width:s.width,lowerDepth:s.lowerDepth,upperDepth:s.upperDepth
 })
 function shared(s,base,index){
   const dest=destination(s,index)
   const lower=dest==null?index:Math.min(index,dest),upper=Math.max(index,dest??index)
   return {lower,...(s.draft?{draft:true}:upper===lower+1?{}:{top:upper}),points:move(s.points,base),
     width:s.width,lowerDepth:s.lowerDepth,upperDepth:s.upperDepth}
 }
 function replace(p,i,stairs){
   return (p.stairs||[]).filter(s=>!touches(s,i)).concat(stairs.map(s=>shared(s,origin(p.levels[i]),i)))
 }
 function bind(p){
   // Local projections are derived. JSON holds exactly one staircase per link.
   p.levels.forEach((h,i)=>{
     if(h.origin!==undefined&&!pointOk(h.origin))throw Error('楼层基准点无效。')
     Object.defineProperty(h,'stairs',{value:[],configurable:true,enumerable:false})
   })
   if(p.stairs===undefined)return p
   if(!Array.isArray(p.stairs)||p.stairs.length>300)throw Error('楼梯数据无效。')
   const bySpan=new Map()
   for(const s of p.stairs){
     if(!Number.isInteger(s?.lower)||s.lower<0||s.lower>=p.levels.length||
       (s.draft!==undefined&&typeof s.draft!=='boolean')||
       (s.draft?s.top!==undefined:!Number.isInteger(top(s))||top(s)<=s.lower||top(s)>=p.levels.length))throw Error('楼梯只能连接项目中已有的不同楼层。')
     const err=check(s)
     if(err)throw Error(err)
     if(s.draft){p.levels[s.lower].stairs.push(local(s,p.levels[s.lower],s.lower));continue}
     const span=s.lower+'-'+top(s)
     const group=bySpan.get(span)||[]
     const polys=parts(s)
     if(group.some(prev=>prev.some(a=>polys.some(b=>G.overlap(a,b)))))throw Error('连接同两层的楼梯在层间重叠，请调整位置。')
     group.push(polys);bySpan.set(span,group)
     for(const i of [s.lower,top(s)])p.levels[i].stairs.push(local(s,p.levels[i],i))
   }
   return p
 }
 // A focused room always wins. Prefer an explicitly named stairwell on
 // unselected plans, and show the proposed room before insertion.
 function suggestedRoom(g){
   const rooms=g.blocks||[g]
   const named=rooms.findIndex(r=>/楼梯|梯间/.test(r.name||''))
   if(named!==-1)return named
   const sizes=rooms.map(r=>Math.abs(G.area(G.pointsOf(r))))
   return sizes.indexOf(Math.max(...sizes))
 }
 function suggestedTarget(p,visible=[]){
   const others=[...visible].filter(i=>i!==p.level&&p.levels[i])
   if(others.length===1)return others[0]
   return p.levels[p.level+1]?p.level+1:p.level>0?p.level-1:null
 }
 // Exact duplicates only. Connected stairs never get removed by cleanup.
 function duplicates(stairs,keep){
   const key=s=>JSON.stringify([s.points,s.width,s.lowerDepth,s.upperDepth])
   const seen=new Set(),indices=[]
   if(stairs[keep])seen.add(key(stairs[keep]))
   stairs.forEach((s,i)=>{
     if(!s.draft||i===keep)return
     const k=key(s)
     if(seen.has(k))indices.push(i)
     else seen.add(k)
   })
   return indices
 }
 // order[newIndex] is the original floor. Rebuild the derived local
 // landings on fresh floor objects, leaving saved floors intact for cancel.
 function reorder(p,order){
   const positions=p.levels.map((_,i)=>order.indexOf(i))
   if(order.length!==p.levels.length||positions.includes(-1))throw Error('楼层顺序无效。')
   const result={...p,level:positions[p.level],levels:order.map(i=>({...p.levels[i]}))}
   if(p.stairs)result.stairs=p.stairs.map(s=>{
     const a=positions[s.lower],b=positions[top(s)]
     const link={...s,lower:Math.min(a,b),points:s.points.slice()}
     if(a>b)reverse(link)
     if(Math.abs(a-b)>1)link.top=Math.max(a,b)
     else delete link.top
     return link
   })
   return bind(result)
 }
 function removeLevel(p,i){
   if(p.stairs)p.stairs=p.stairs.filter(s=>!touches(s,i)).map(s=>{
     const shift=n=>n>i?n-1:n
     return {...s,lower:shift(s.lower),...(s.top!=null?{top:shift(s.top)}:{})}
   })
   p.levels.splice(i,1);p.level=Math.min(p.level,p.levels.length-1)
   bind(p)
 }
 return {top,touches,destination,connect,replace,templates,preset,fitPreset,fitPath,suggestedRoom,suggestedTarget,duplicates,move,direction,rotate,reverse,landing,parts,runs,hit,check,origin,local,shared,bind,reorder,removeLevel}
})(typeof module!=='undefined'?require('./geometry.js'):Geo)
if(typeof module!=='undefined')module.exports=Stairs
