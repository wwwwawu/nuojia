/* Orthographic cutaway with a small CPU z-buffer. No network or GPU required. */
const Spatial=(()=>{
 let mesh=[],tag=null
 const shells=new WeakMap(),furnishings=new WeakMap()
 const emit=(...faces)=>{for(const face of faces){face[4]=tag;mesh.push(face)}}
 const add=(a,b)=>a.map((n,i)=>n+b[i])
 const mul=(a,b)=>a.map((n,i)=>n*b[i])
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const unit=a=>{const len=Math.hypot(...a);return a.map(x=>x/len)}
 function rot(p,a,i=0,j=1){
   if(!a)return p
   const v=p.slice(),c=Math.cos(a),s=Math.sin(a)
   v[i]=p[i]*c-p[j]*s;v[j]=p[j]*c+p[i]*s
   return v
 }
 function box(part,origin=[0,0,0],size=[1,1,1],turn=0){
   const [x,y,z,w,d,h,r,color,mat,az,ax,ay]=part
   const rgb=[0,2,4].map(i=>parseInt(color.slice(i,i+2),16))
   const radius=[w/2,d/2,h/2]
   const round=Math.min(r,...radius)
   const inv=size.map(v=>1/v)
   const tr=v=>rot(rot(rot(v,Plan.rad(ax),1,2),Plan.rad(ay),2,0),Plan.rad(az))
   const pos=v=>add(origin,rot(mul(add([x,y,z],tr(v)),size),turn))
   const vertex=(p,normal)=>{
     const q=pos(p),n=unit(rot(mul(tr(normal),inv),turn))
     const intensity=.76+dot(n,[-.175,.085,.29])
     return [...q,Math.max(.52,intensity)]
   }
   const face=(a,b,c,d)=>{emit([a,b,c,rgb],[b,c,d,rgb])}
   if(r<0){
     let prev
     for(let k=0;k<=8;k++){
       const row=[]
       for(let j=0;j<=14;j++){
         const n=rot(rot([1,0,0],(k/8-.5)*Math.PI,0,2),j/7*Math.PI)
         row.push(vertex(mul(n,radius),n.map((x,i)=>x/radius[i])))
         if(k&&j)face(prev[j-1],prev[j],row[j-1],row[j])
       }
       prev=row
     }
     return
   }
   for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){
     const u=(axis+1)%3,v=(axis+2)%3
     const grid=a=>round<1.6?[-a,a]:[-a,-a+round,a-round,a]
     let prev
     for(let t of grid(radius[u])){
       const row=[]
       for(let s of grid(radius[v])){
         let p=[0,0,0],n=[0,0,0]
         p[axis]=radius[axis]*sign;p[u]=t;p[v]=s;n[axis]=sign
         if(round>=1.6){
           const center=p.map((m,i)=>clamp(m,round-radius[i],radius[i]-round))
           n=unit(p.map((m,i)=>m-center[i]))
           p=add(center,n.map(m=>m*round))
         }
         const j=row.length
         row.push(vertex(p,n))
         if(prev&&j)face(prev[j-1],prev[j],row[j-1],row[j])
       }
       prev=row
     }
   }
 }
 function prism(poly,z,h,col){
   const rgb=[0,2,4].map(i=>parseInt(col.slice(i,i+2),16))
   for(const [a,b,c] of Geo.triangles(poly))emit([[...a,z+h,1.02],[...b,z+h,1.02],[...c,z+h,1.02],rgb])
   const sign=Geo.area(poly)>0?1:-1
   poly.forEach((p,i)=>{
     const q=Geo.next(poly,i),d=Geo.distance(p,q)
     const light=.78+sign*(-.16*(q[1]-p[1])-.08*(q[0]-p[0]))/(d||1)
     const a=[...p,z,light],b=[...p,z+h,light],c=[...q,z,light],e=[...q,z+h,light]
     emit([a,b,c,rgb],[b,c,e,rgb])
   })
 }
 function building(h){
   const g=h.layout
   for(const [i,y] of g.yards.entries()){tag={kind:'yard',i};prism(y.points,-16,15,'bbcf9f')}
   if(g.blocks){
     for(const [i,r] of g.blocks.entries()){tag={kind:'room',i};prism(r.points,-19,19,r.tile?'e0ded6':'e0c8a7')}
   }else{
     tag={kind:'body'}
     prism(g.outline,-19,19,'e0c8a7')
   for(const r of h.rooms)if(r.tile)prism(Geo.shape('rect',r.w,r.d).map(p=>Geo.add(p,[r.x,r.y])),0,.2,'e0ded6')
   }
   const edges=Geo.pieces(g)
   tag=null
   for(const p of Geo.joins(edges)){
     prism(p,-2,65,'e2e0d9');prism(p,63,3,'767773')
   }
   const openings=Plan.openings(h)
   for(const e of edges){
     if(!e.thick&&!openings.some(o=>o.key===e.key))continue
     const yard=e.role==='yard'
     const edgeTag=yard?{kind:'yard',i:+e.key.slice(1).split('.')[0]}:e.role==='inside'?{kind:'wall',i:+e.key.slice(1)}:e.room!=null?{kind:'room',i:e.room}:{kind:'body'}
     edgeTag.edge=e.key
     tag=edgeTag
     function strip(a,b,z,height,color,depth=e.thick){
       if(!depth||b-a<=.01)return
       const [x,y]=e.at((a+b)/2,e.role==='body'?-e.thick/2:0)
       box([x,y,z+height/2,b-a,depth,height,0,color,0,Math.atan2(e.u[1],e.u[0])*180/Math.PI,0,0])
     }
     let start=0
     function solid(end){
       if(yard){
         let runs=[[start,end]]
         for(const outer of edges.filter(f=>f.role==='body')){
           if(Math.abs(Geo.dot(e.u,outer.u))<.999999||Math.abs(Geo.dot(Geo.sub(outer.a,e.a),e.n))>.001)continue
           const offsets=[outer.a,outer.b].map(q=>Geo.dot(Geo.sub(q,e.a),e.u))
           runs=runs.flatMap(([l,r])=>[[l,Math.min(r,...offsets)],[Math.max(l,...offsets),r]]).filter(([l,r])=>r>l)
         }
         for(const [a,b] of runs)strip(a,b,-2,14,'899672')
       }
       else{strip(start,end,-2,65,'e2e0d9');strip(start,end,63,3,'767773')}
     }
     const cuts=openings.map(o=>o.key===e.key?o:Geo.sharedCut(e,o)).filter(Boolean)
     for(const o of cuts.sort((a,b)=>a.start-b.start)){
       tag=edgeTag;solid(o.start)
       if(!o.mirror)tag={kind:'opening',i:openings.indexOf(o),edge:e.key}
       start=Math.max(start,o.start+o.size)
       if(o.mirror){strip(o.start,start,-2,3,'e5cda9');continue}
       const top=Math.min(110,(o.height||(o.kind==='w'?150:210))/4.2)
       if(o.kind==='w'||o.kind==='sliding'){
         const low=o.kind==='w'?24:2,high=low+top
         // A separately placed window or sliding door survives a 0 cm wall.
         const depth=e.thick||3
         strip(o.start,start,0,low,'ece7dc');strip(o.start,start,low,high-low,'b2d1da',depth)
         strip(o.start,start,high,3,'f1f0eb',depth)
         strip(o.start+o.size/2-2,o.start+o.size/2+2,low,high-low,'fcfaf5',depth)
       }else{
         strip(o.start,start,-2,3,'e5cda9')
         for(const v of Geo.swings(o)){
           box([v.x+v.dx*v.size/2,v.y+v.dy*v.size/2,top/2,v.size,4,top,0,'c79f73',0,Math.atan2(v.dy,v.dx)*180/Math.PI,0,0])
         }
       }
     }
     tag=edgeTag;solid(e.length)
   }
 }

 function shell(h,owner){
   const key=JSON.stringify([h.id,h.layout,h.rooms])
   const old=shells.get(owner)
   if(old?.key===key)return old.mesh
   mesh=[];tag={kind:'body'}
   const slab=(x,y,w,d,z,height,col)=>box([x+w/2,y+d/2,z+height/2,w,d,height,0,col,0,0,0,0])
   if(h.layout)building(h)
   else{
   slab(-14,-14,h.w+28,h.d+28,-20,19,'b8aa96')
   slab(0,0,h.w,h.d,-1.1,1,'e4ceaf')
   for(let y=0;y<h.d;y+=19){
     for(let x=-((y/19)%4)*38;x<h.w;x+=152){
       const left=Math.max(0,x),right=Math.min(h.w,x+152)
       slab(left,y,right-left-.6,Math.min(h.d-y,18.4),-.22,.22,['dfc6a5','e8d0ae','dfc7a6','e4c8a7'][Math.abs((13*x+17*y)%7)%4])
     }
   }
   for(const r of h.rooms)if(r.tile)slab(r.x,r.y,r.w,r.d,0,.1,'e0ded6')
   const wall=(side,line,start,end,inside=false,index=0)=>{
     const hor='tb'.includes(side),t=inside?12:14
     function strip(a,b,z,height,color){
       if(b<=a)return
       if(hor)slab(a,line-t/2,b-a,t,z,height,color)
       else slab(line-t/2,a,t,b-a,z,height,color)
     }
     let a=start
     function solid(b){strip(a,b,-1,64,'e2e0d9');strip(a,b,63,3,'767773')}
     for(const o of h.openings.filter(o=>index?o.inner===index:!o.inner&&o.side===side&&(inside?o.line===line:Math.abs(o.line-line)===7)).sort((a,b)=>a.start-b.start)){
       solid(o.start);a=o.start+o.size
       if(o.kind==='w'){
         strip(o.start,a,0,24,'faf7f0');strip(o.start,a,24,35,'b4d3d7')
         strip(o.start,a,59,3,'fefcf6')
         for(let p=o.start;p<a;p+=o.size/Math.ceil(o.size/90))strip(p,p+3,24,36,'fff9f0')
       }else{
         strip(o.start,a,-1,2,'dbbd9b')
         const g=Plan.door(o)
         if(hor)slab(g.x-2,Math.min(g.y,g.y+g.dy*o.size),4,o.size,0,49,'b99268')
         else slab(Math.min(g.x,g.x+g.dx*o.size),g.y-2,o.size,4,0,49,'b99268')
       }
     }
     solid(end)
   }
   wall('l',-7,0,h.d);wall('r',h.w+7,0,h.d);wall('t',-7,-14,h.w+14);wall('b',h.d+7,-14,h.w+14)
   ;(h.dividers||[]).forEach((v,i)=>{
     if(v.dir==='h')wall('t',v.y+6,v.x,v.x+v.len,true,i+1)
     else wall('l',v.x+6,v.y,v.y+v.len,true,i+1)
   })
   if(h.demo){
     wall('r',356,0,h.d,true);wall('l',842,0,h.d,true)
     wall('t',406,0,350,true);wall('t',406,848,h.w,true);wall('t',424,478,720,true)
   }
   }
   shells.set(owner,{key,mesh});return mesh
 }
 function staircase(stair,rise,upperOnly){
   mesh=[];tag={kind:'stairs',i:stair.index}
   const runs=Stairs.runs(stair),total=runs.reduce((n,r)=>n+r.steps,0)
   let i=0
   const pad=Stairs.landing(stair,upperOnly)
   prism(Geo.footprint(pad),.3,2,stair.draft?'8996b3':'388577')
   for(const r of runs)for(let j=0;j<r.steps;j++){
     const [a,b]=r.cross(j/r.steps),[d,c]=r.cross((j+1)/r.steps)
     const k=++i/total
     if(upperOnly){
       prism([a,b,c,d],.35,1,i%2?'adb7c6':'8999ae')
     }else{
       const z=2+rise*k,t=Math.min(z,Math.max(14,rise/total+3))
       prism([a,b,c,d],z-t,t,stair.draft?(i%2?'adb7c6':'8999ae'):(i%2?'c4996d':'dcb58a'))
     }
   }
   if(!upperOnly)prism(Geo.footprint(Stairs.landing(stair,true)),rise-6,9,stair.draft?'7789a6':'418779')
   return mesh
 }
 function furniture(f){
   const key=JSON.stringify([f.type,f.x,f.y,f.w,f.d,f.height,f.a,f.color,f.shape])
   const old=furnishings.get(f)
   if(old?.key===key)return old.mesh
   mesh=[];tag={kind:'furniture',id:f.id}
     if(f.shape){
       prism(Geo.footprint(f),.72,f.height,f.color)
     }else{
     const model=models[f.type]
     if(!model.flat){
       box([f.x+3,f.y+4,.42,f.w+4,f.d+4,.28,.12,'c1ac91',0,f.a,0,0])
     }
     for(let p of model.parts)box(p,[f.x,f.y,model.flat?.2:1],[f.w/model.w,f.d/model.d,(f.height||model.height)/model.height],Plan.rad(f.a))
   }
   furnishings.set(f,{key,mesh});return mesh
 }
 const api={reset(multi=false){api.az=-.36;api.elev=multi?.48:.87},render(target,scene,zoom,dpi,pan={x:0,y:0}){
   const width=target.width,height=target.height
   const ctx=target.getContext('2d'),img=ctx.createImageData(width,height),pixels=img.data
   const depth=new Float32Array(width*height).fill(-Infinity),ids=new Uint32Array(width*height),refs=[null]
   const view=Projection.create(width/dpi,height/dpi,scene,api,zoom,pan)
   const {C,S,c,s,cx,cy,cz,ox,oy}=view,scale=view.scale*dpi
   function batch(faces,level,x0,y0,z0){
   const xbase=x0-cx,ybase=y0-cy,zbase=z0-cz
   function project(v){
     const x=v[0]+xbase,y=v[1]+ybase,z=v[2]+zbase,u=x*S+y*C
     v[4]=ox*dpi+scale*(x*C-y*S)
     v[5]=oy*dpi+scale*(u*s-z*c)
     v[6]=u*c+z*s
   }
   let prev,ref=0
   for(const [a,b,q,rgb,entity] of faces){
     if(prev!==entity){
       prev=entity;ref=refs.push({level,...(entity||{})})-1
     }
     project(a);project(b);project(q)
     const dx=b[4]-a[4],dy=b[5]-a[5],ex=q[4]-a[4],ey=q[5]-a[5]
     const det=dx*ey-dy*ex
     if(Math.abs(det)<.02)continue
     const x0=Math.max(0,Math.ceil(Math.min(a[4],b[4],q[4]))),x1=Math.min(width-1,Math.floor(Math.max(a[4],b[4],q[4])))
     const y0=Math.max(0,Math.ceil(Math.min(a[5],b[5],q[5]))),y1=Math.min(height-1,Math.floor(Math.max(a[5],b[5],q[5])))
     const du=ey/det,dv=-dy/det
     for(let y=y0;y<=y1;y++){
       let u=((x0-a[4])*ey-(y-a[5])*ex)/det,v=(dx*(y-a[5])-dy*(x0-a[4]))/det
       for(let x=x0;x<=x1;x++,u+=du,v+=dv){
         if(u<-.00001||v<-.00001||u+v>1.00001)continue
         const off=y*width+x,z=a[6]+(b[6]-a[6])*u+(q[6]-a[6])*v
         if(z<=depth[off])continue
         depth[off]=z;ids[off]=ref
         const light=a[3]+(b[3]-a[3])*u+(q[3]-a[3])*v
         const j=off*4
         pixels[j]=light*rgb[0];pixels[j+1]=light*rgb[1];pixels[j+2]=light*rgb[2];pixels[j+3]=255
       }
     }
   }
   }
   for(const {i,h,owner,origin,items} of scene.levels){
     const [x,y]=origin,z=i*scene.gap
     batch(shell(h,owner||h),i,x,y,z)
     for(const f of items)batch(furniture(f),i,x,y,z)
   }
   for(const stair of scene.links){
     const low=stair.lower,high=Stairs.top(stair),showLow=view.origins.has(low),showHigh=view.origins.has(high)
     if(!showLow&&!showHigh)continue
     const rise=!stair.draft&&showHigh&&showLow?(high-low)*scene.gap:140
     const base=showLow?low:high
     batch(staircase(stair,rise,!showLow),stair.owner??base,0,0,base*scene.gap)
   }
   ctx.putImageData(img,0,0)
   const sample=p=>Math.floor(p.y*dpi)*width+Math.floor(p.x*dpi)
   view.hit=p=>refs[ids[sample(p)]]||null
   // Reconstruct the actual hit on a wall, including vertical faces.
   view.surface=(p,i)=>{
     const z=((p.y-oy)/view.scale*-c+depth[sample(p)]*s)+cz-i*scene.gap
     return view.unproject(p,i,z)
   }
   return view
 }}
 api.reset();return api
})()
