/* Interior room polygons. Thickness is measured outwards from each wall. */
const Rooms=(G=>{
 const templates={
   rect:['矩形','房间',350,300],square:['正方形','房间',300,300],
   L:['L 形','房间',400,360],U:['凹形','房间',480,360],
   angle:['斜角','房间',380,320],trapezoid:['梯形','房间',360,300],
   hall:['走廊','走廊',120,400],bath:['卫生间','卫生间',220,180]
 }
 const copy=x=>JSON.parse(JSON.stringify(x))
 function make(key='rect',thick=12,name,at=[0,0]){
   const [,label,w,d]=templates[key]
   return {name:name||label,points:G.shape(key,w,d).map(p=>G.add(p,at)),sides:[thick,thick,thick,thick],tile:key==='bath'}
 }
 function create(w=420,d=360){
   const room=make('rect',12,'客厅')
   room.points=G.shape('rect',w,d)
   return {blocks:[room],defaultWall:12,walls:[],yards:[],openings:[]}
 }
 function convert(g,title='室内'){
   if(g.blocks)return copy(g)
   const out=copy(g)
   out.blocks=[{name:title,points:out.outline,sides:[14,14,14,14],tile:false}]
   for(const key of ['allowOverlap','layer','stack'])if(key in out){
     out.blocks[0][key]=out[key];delete out[key]
   }
   delete out.outline
   for(const o of out.openings)if(o.key.startsWith('b'))o.key='r0.'+o.key.slice(1)
   out.defaultWall??=12
   return out
 }
 function shift(r,x,y){
   r.points=r.points.map(([a,b])=>[a+x,b+y])
 }
 function box(r){return G.bounds(r.points)}
 // Resize the entire shape in its bounding rectangle. Corner count is invariant.
 function resize(room,[sx,sy],dx,dy){
   const b=box(room)
   const w=Math.max(20,b.w+dx*sx),d=Math.max(20,b.d+dy*sy)
   room.points=room.points.map(([x,y])=>[
     (sx<0?b.r-w:b.l)+(x-b.l)*w/b.w,(sy<0?b.b-d:b.t)+(y-b.t)*d/b.d
   ])
 }
 function add(g,index,key,duplicate=false){
   const base=g.blocks[index],b=box(base)
   const r=duplicate?copy(base):make(key,g.defaultWall??12)
   delete r.layer
   if(duplicate)r.name=(r.name.slice(0,20)+' 副本')
   else if(g.blocks.some(o=>o.name===r.name))r.name+=String(g.blocks.filter(o=>o.name.startsWith(r.name)).length+1)
   const rb=box(r)
   const free=(x,y)=>{
     const test=copy(r);shift(test,x-rb.l,y-rb.t)
     const tmp={...g,blocks:[...g.blocks,test]}
     if(!G.blockError(tmp)&&!g.yards.some(yard=>!G.canOverlap(yard,test)&&G.overlap(yard.points,test.points)))return test
   }
   const options=[[b.r+Math.max(r.sides[3],base.sides[1]),b.t],
     [b.l,b.b+Math.max(r.sides[0],base.sides[2])],
     [b.l-rb.w-Math.max(r.sides[1],base.sides[3]),b.t],
     [b.l,b.t-rb.d-Math.max(r.sides[2],base.sides[0])]]
   for(const [x,y] of options){
     const test=free(x,y)
     if(test){g.blocks.push(test);joinSides(g,g.blocks.length-1);return g.blocks.length-1}
   }
   const total=G.bounds(G.allPoints(g))
   shift(r,total.r+Math.max(r.sides[3],...g.blocks.map(o=>o.sides[1]))-rb.l,b.t-rb.t)
   g.blocks.push(r);joinSides(g,g.blocks.length-1)
   return g.blocks.length-1
 }
 // Project each axis-aligned face separately so a room can also snap
 // inside an L or U shaped recess, not just outside the bounding box.
 function faces(r){
   const result=[[],[],[],[]],sign=G.area(r.points)<0?-1:1
   r.points.forEach((p,i)=>{
     const q=G.next(r.points,i),dx=q[0]-p[0],dy=q[1]-p[1]
     if(Math.abs(dx)>1e-6&&Math.abs(dy)>1e-6)return
     const s=Math.abs(dx)>1e-6?(dx*sign>0?0:2):(dy*sign>0?1:3)
     const k=s%2
     result[s].push({at:p[1-k],lo:Math.min(p[k],q[k]),hi:Math.max(p[k],q[k])})
   })
   return result
 }
 function contacts(a,b,s,tol,fa,fb){
   if(G.canOverlap(a,b))return []
   const offset=(s===0||s===3?-1:1)*Math.max(a.sides[s],b.sides[(s+2)%4])
   const pairs=[]
   for(const p of fa[s])for(const q of fb[(s+2)%4]){
     const delta=q.at-p.at-offset
     if(Math.abs(delta)>tol||Math.min(p.hi,q.hi)-Math.max(p.lo,q.lo)<.01)continue
     pairs.push({at:p.at,delta})
   }
   return pairs
 }
 function snap(g,idx,tolerance){
   const r=g.blocks[idx],b=box(r),nearest=[null,null],moving=faces(r)
   const trySnap=(axis,shift,guide,isWall=false)=>{
     if(Math.abs(shift)>tolerance)return
     const old=nearest[axis]
     if(!old||isWall&&!old.isWall||isWall===old.isWall&&Math.abs(shift)<Math.abs(old.shift))
       nearest[axis]={shift,guide,isWall}
   }
   g.blocks.forEach((other,j)=>{
     if(j===idx)return
     const a=box(other),fixed=faces(other)
     for(let s=0;s<4;s++){
       for(const pair of contacts(r,other,s,tolerance,moving,fixed))trySnap(1-s%2,pair.delta,pair.at+pair.delta,true)
     }
     for(const k of ['l','r','cx'])trySnap(0,a[k]-b[k],a[k])
     for(const k of ['t','b','cy'])trySnap(1,a[k]-b[k],a[k])
   })
   shift(r,nearest[0]?.shift||0,nearest[1]?.shift||0)
   joinSides(g,idx)
   return nearest
 }
 function adjacent(a,b,side){
   return !!contacts(a,b,side,.01,faces(a),faces(b)).length
 }
 // A shared wall is a single space. Keep the thicker setting when two
 // existing rooms first meet. An explicit edit on either face takes priority.
 function joinSides(g,idx){
   const a=g.blocks[idx],fa=faces(a)
   for(const b of g.blocks){
     if(a===b)continue
     const fb=faces(b)
     for(let s=0;s<4;s++){
       if(!contacts(a,b,s,.01,fa,fb).length)continue
       const opp=(s+2)%4
       a.sides[s]=b.sides[opp]=Math.max(a.sides[s],b.sides[opp])
     }
   }
 }
 function rotate(g,index){
   const r=g.blocks[index],b=box(r),old=copy(g)
   const turn=([x,y])=>[b.l+b.b-y,b.t+x-b.l]
   for(const w of g.walls)if(G.segmentInside(r.points,w.a,w.b)){
     w.a=turn(w.a);w.b=turn(w.b)
   }
   r.points=r.points.map(turn)
   r.sides.unshift(r.sides.pop())
   follow(g,old,index)
   // Translate partitions in neighbouring rooms that followed the change.
   for(const [i,wall] of old.walls.entries()){
     const j=old.blocks.findIndex(o=>G.segmentInside(o.points,wall.a,wall.b))
     if(j<0||j===index)continue
     const a=box(old.blocks[j]),b=box(g.blocks[j])
     for(const k of ['a','b'])g.walls[i][k]=G.add(wall[k],[b.l-a.l,b.t-a.t])
   }
   joinSides(g,index)
 }
 // When attached rooms change size or wall thickness, keep the shared gap.
 function follow(g,old,index,changedSide=null){
   if(!old.blocks||g.blocks.length!==old.blocks.length)return
   const dirs=[[0,-1],[1,0],[0,1],[-1,0]],baseFaces=old.blocks.map(faces)
   for(let s=0;s<4;s++){
     const start=g.blocks[index],base=old.blocks[index],k=s%2?'l':'t',dim=s%2?'w':'d'
     if(changedSide!==null&&changedSide!==s&&changedSide!==4)continue
     const sameAxis=Math.abs(box(start)[k]-box(base)[k])+Math.abs(box(start)[dim]-box(base)[dim])<1e-7
     if(sameAxis&&start.sides[s]===base.sides[s])continue
     const visited=new Set([index]),queue=[index]
     while(queue.length){
       const n=queue.shift()
       for(let j=0;j<g.blocks.length;j++){
         if(visited.has(j))continue
         const [face]=contacts(old.blocks[n],old.blocks[j],s,.01,baseFaces[n],baseFaces[j])
         if(!face)continue
         const r=g.blocks[j],prev=old.blocks[j],source=g.blocks[n],before=old.blocks[n],opp=(s+2)%4
         if(n===index&&changedSide!==null)r.sides[opp]=source.sides[s]
         const offset=Math.max(source.sides[s],r.sides[opp])-Math.max(before.sides[s],prev.sides[opp])
         const a=box(before),b=box(source)
         const move=b[k]-a[k]+(face.at-a[k])*(b[dim]/(a[dim]||1)-1)
         const amount=move+offset*(dirs[s][0]+dirs[s][1])
         shift(r,s%2?amount:0,s%2?0:amount)
         visited.add(j);queue.push(j)
       }
     }
   }
 }
 // Carry each interior partition with the room that contained it.
 function carry(g,old){
   if(!g.blocks||!old.blocks||g.blocks.length!==old.blocks.length)return
   old.walls.forEach((wall,i)=>{
     const index=old.blocks.findIndex(r=>G.segmentInside(r.points,wall.a,wall.b))
     if(index<0)return
     const a=box(old.blocks[index]),b=box(g.blocks[index])
     for(const end of ['a','b']){
       const [x,y]=wall[end]
       g.walls[i][end]=[b.l+(x-a.l)*b.w/(a.w||1),b.t+(y-a.t)*b.d/(a.d||1)]
     }
   })
   for(const o of g.openings)limitOpening(g,o)
 }
 function remove(g,index){
   if(g.blocks.length<2)return
   const gone=g.blocks.splice(index,1)[0]
   const map=[]
   let nextWall=0
   g.walls=g.walls.filter(w=>{
     const keep=!G.segmentInside(gone.points,w.a,w.b)||g.blocks.some(r=>G.segmentInside(r.points,w.a,w.b))
     map.push(keep?nextWall++:-1)
     return keep
   })
   g.openings=g.openings.filter(o=>{
     if(o.key.startsWith('i')){
       const next=map[+o.key.slice(1)]
       if(next<0)return false
       o.key='i'+next
     }
     if(!o.key.startsWith('r'))return true
     const [i,edge]=o.key.slice(1).split('.')
     if(+i===index)return false
     if(+i>index)o.key='r'+(+i-1)+'.'+edge
     return true
   })
 }
 function removeStructure(g,{kind,i}){
   if(kind==='room')remove(g,i)
   if(kind==='stairs')g.stairs.splice(i,1)
   if(kind==='opening')g.openings.splice(i,1)
   if(kind!=='wall'&&kind!=='yard')return
   const wall=kind==='wall',prefix=wall?'i':'y'
   ;(wall?g.walls:g.yards).splice(i,1)
   g.openings=g.openings.filter(o=>{
     if(!o.key.startsWith(prefix))return true
     const [index,part]=o.key.slice(1).split('.')
     if(+index===i)return false
     if(+index>i)o.key=prefix+(+index-1)+(wall?'':'.'+part)
     return true
   })
 }
 function addOpening(g,edge,at,door,width=door?90:120){
   const size=Math.min(edge.length,width)
   const start=Math.max(0,Math.min(Math.round(at-size/2),edge.length-size))
   return g.openings.push({key:edge.key,kind:door?'d':'w',start,size,height:door?210:150,flip:false,reverse:false})-1
 }
 function limitOpening(g,o,center=false){
   const e=G.pieces(g).find(e=>e.key===o.key)
   if(!e)return
   const x=o.start+o.size/2
   o.size=Math.min(o.size,e.length)
   o.start=Math.max(0,Math.min(center?x-o.size/2:o.start,e.length-o.size))
 }
 function resizeOpening(o,end,t,length){
   const right=o.start+o.size,at=Math.min(length,Math.max(0,t))
   if(end===0){o.start=Math.max(0,Math.min(at,right-5));o.size=right-o.start}
   else o.size=Math.min(length-o.start,Math.max(5,at-o.start))
 }
 function blockInfo(g){
   return g.blocks.map(r=>{
     const b=box(r)
     return {name:r.name,x:b.l,y:b.t,w:b.w,d:b.d,tile:!!r.tile,area:Math.abs(G.area(r.points))/10000}
   })
 }
 return {joinSides,rotate,carry,remove,removeStructure,addOpening,templates,make,create,convert,box,shift,resize,add,snap,adjacent,follow,limitOpening,resizeOpening,blockInfo}
})(typeof module!=='undefined'?require('./geometry.js'):Geo)
if(typeof module!=='undefined')module.exports=Rooms
