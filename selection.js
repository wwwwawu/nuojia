/* Multi-selection uses draft-local structure references or stable furniture IDs.
   A wall or opening travelling with a parent is translated only once. */
const Marquee=((G,S)=>{
 const key=ref=>ref.kind+':'+(ref.i??'')
 const spaces=g=>[...(g.blocks||[g]),...g.yards]
 const space=(g,r)=>r.kind==='room'?g.blocks[r.i]:r.kind==='body'?g:r.kind==='yard'?g.yards[r.i]:null
 const refs=sel=>sel.kind==='multi'?sel.refs:sel.kind==='none'?[]:[{kind:sel.kind,i:sel.i}]
 function select(list){
   if(list.length===0)return {kind:'none'}
   if(list.length===1)return {...list[0]}
   return {kind:'multi',refs:list}
 }
 function extend(base,extra,toggle=false,id=x=>x){
   const unique=new Map(base.map(a=>[id(a),a]))
   for(const ref of extra){
     const k=id(ref)
     if(toggle&&unique.has(k))unique.delete(k)
     else unique.set(k,ref)
   }
   return [...unique.values()]
 }
 function contours(g){
   const result=g.blocks?g.blocks.map((r,i)=>({kind:'room',i})):[{kind:'body'}]
   return result.concat(g.yards.map((y,i)=>({kind:'yard',i})))
 }
 function structure(g){
   const edges=new Map(G.pieces(g).map(e=>[e.key,e]))
   const entries=contours(g).map(ref=>{
     const o=space(g,ref)
     return {ref,name:o.name||'房屋轮廓',points:o.points||o.outline}
   })
   for(const [i,s] of (g.stairs||[]).entries())entries.push({ref:{kind:'stairs',i},name:'楼梯 '+(i+1),points:S.parts(s).flat()})
   g.walls.forEach((w,i)=>entries.push({ref:{kind:'wall',i},name:'隔墙 '+(i+1),points:[w.a,w.b]}))
   g.openings.forEach((o,i)=>{
     const e=edges.get(o.key),off=e.role==='body'?-e.thick/2:0
     entries.push({ref:{kind:'opening',i},name:(o.kind==='w'?'窗户 ':'门洞 ')+(i+1),points:[e.at(o.start,off),e.at(o.start+o.size,off)]})
   })
   return entries
 }
 function attached(g,list){
   const polygons=list.map(r=>space(g,r)).filter(Boolean).map(o=>o.points||o.outline)
   const carried=new Set()
   for(const [i,w] of g.walls.entries()){
     if(polygons.some(p=>G.segmentInside(p,w.a,w.b)))carried.add('wall:'+i)
   }
   const moving=new Set([...list.map(key),...carried])
   for(const [i,o] of g.openings.entries()){
     const type={b:'body',y:'yard',r:'room',i:'wall'}[o.key[0]]
     const parent=type+':'+(type==='body'?'':o.key.slice(1).split('.')[0])
     if(moving.has(parent))carried.add('opening:'+i)
   }
   return carried
 }
 function framed(g,a,b,entries=structure(g)){
   const hits=entries.filter(o=>G.inBox(a,b,o.points)).map(o=>o.ref)
   const carried=attached(g,hits)
   return hits.filter(r=>!carried.has(key(r)))
 }
 function move(g,list,delta){
   const carried=attached(g,list),moving=new Set([...list.map(key),...carried])
   const shift=p=>G.add(p,delta)
   const edges=G.pieces(g)
   for(const {kind,i} of list){
     if(kind==='body')g.outline=g.outline.map(shift)
     if(kind==='room')g.blocks[i].points=g.blocks[i].points.map(shift)
     if(kind==='yard')g.yards[i].points=g.yards[i].points.map(shift)
     if(kind==='stairs')g.stairs[i].points=g.stairs[i].points.map(shift)
     if(kind==='opening'&&!carried.has('opening:'+i)){
       const o=g.openings[i],e=edges.find(e=>e.key===o.key)
       o.start=Math.max(0,Math.min(e.length-o.size,o.start+G.dot(delta,e.u)))
     }
   }
   g.walls.forEach((w,i)=>{
     if(moving.has('wall:'+i)){w.a=shift(w.a);w.b=shift(w.b)}
   })
 }
 function outline(c,points){
   c.save()
   c.beginPath()
   for(const p of points)c.lineTo(...p)
   c.closePath()
   if(points.length>2){c.fillStyle='#ff8c321e';c.fill()}
   c.lineJoin='round';c.lineWidth=points.length>2?4:6;c.strokeStyle='#fff9';c.stroke()
   c.lineWidth=points.length>2?2:4;c.strokeStyle='#e66320';c.stroke()
   c.restore()
 }
 function paint(c,a,b,count,width,height){
   const r=G.bounds([a,b])
   c.save()
   c.fillStyle='#0b847a19';c.fillRect(r.l,r.t,r.w,r.d)
   c.strokeStyle='#fff9';c.lineWidth=3;c.strokeRect(r.l,r.t,r.w,r.d)
   c.setLineDash([6,3]);c.strokeStyle='#12796e';c.lineWidth=1.5;c.strokeRect(r.l,r.t,r.w,r.d)
   c.font='600 12px "Microsoft YaHei", sans-serif';c.textBaseline='middle'
   const text='已选 '+count,w=c.measureText(text).width+18
   const x=Math.min(width-w-4,Math.max(4,b[0]+10)),y=Math.min(height-28,Math.max(4,b[1]+10))
   c.fillStyle='#166c62';c.beginPath();c.roundRect(x,y,w,24,6);c.fill()
   c.fillStyle='white';c.fillText(text,x+9,y+12);c.restore()
 }
 return {key,refs,select,extend,spaces,space,contours,structure,framed,move,outline,paint}
})(typeof module!=='undefined'?require('./geometry.js'):Geo,typeof module!=='undefined'?require('./stairs.js'):Stairs)
if(typeof module!=='undefined')module.exports=Marquee
