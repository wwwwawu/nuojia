/* Canvas renderer shared by the editor, comparisons and image exports. */
const Floor=(()=>{
 const tops={}
 const ready=Promise.all(Object.keys(models).map(id=>new Promise((resolve,reject)=>{
  const im=tops[id]=new Image()
  im.onload=resolve;im.onerror=reject;im.src=images[id+'-top']
 })))
 function texture(tile){
   const canvas=document.createElement('canvas')
   const s=tile?480:1120
   canvas.width=canvas.height=s
   const c=canvas.getContext('2d')
   let seed=133
   const rand=()=>((seed=seed*16807%2147483647)/2147483647)
   const row=tile?120:32
   for(let y=0;y<s;y+=row){
     const offset=tile?0:(y/row%4)*70
     for(let x=-offset;x<s;x+=tile?120:280){
       const v=rand()*(tile?6:12)
       c.fillStyle=tile?'rgb('+(222+v)+','+(219+v)+','+(211+v)+')':'rgb('+(226+v)+','+(203+v)+','+(172+v)+')'
       c.fillRect(x,y,tile?120:280,row)
       c.fillStyle=tile?'#968b741c':'#a3775026'
       c.fillRect(x,y,1.5,row);c.fillRect(x,y,tile?120:280,1.4)
       c.fillStyle='#fff8ee75'
       c.fillRect(x+1.5,y+1.5,tile?118:278,1)
       if(tile)continue
       for(let i=0;i<10;i++){
         c.strokeStyle=rand()>.5?'#9b60370d':'#ffffff28'
         c.lineWidth=rand()*2
         const t=x+rand()*110,h=y+rand()*row
         c.beginPath();c.moveTo(t,h);c.bezierCurveTo(t+50,h+rand()*5-2,t+80,h+rand()*4-2,t+rand()*170,h);c.stroke()
       }
     }
   }
   const pix=c.getImageData(0,0,s,s)
   for(let i=0;i<pix.data.length;i+=4){
     const n=(rand()-.5)*11
     for(let j=0;j<3;j++)pix.data[i+j]+=n
   }
   c.putImageData(pix,0,0)
   return canvas
 }
 const oak=texture(false),stone=texture(true)
 const ink='#494b48',font=' "Segoe UI","Microsoft YaHei",sans-serif'
 const wall=14
 const margin=h=>h.layout?.blocks?Math.max(14,...h.layout.blocks.flatMap(r=>r.sides)):wall
 function fit(w,h,house,dim=true,padTop=0,padBottom=0){
   const side=dim?38:12,top=dim?30:9,wall=margin(house)
   const scale=Math.max(.002,Math.min((w-2*side)/(house.w+2*wall+20),(h-top-14-padTop-padBottom)/(house.d+2*wall+14)))
   return {scale,x:(w-house.w*scale)/2+(dim?10:0),y:(h-house.d*scale+padTop-padBottom+top-12)/2}
 }
 function draw(c,h,items,view,opt={}){
   const {scale:s,x,y}=view
   const px=1/s, k=c.getTransform().a*s
   const {w,d}=h,wall=margin(h)
   c.save();c.translate(x,y);c.scale(s,s)
   const line=(x1,y1,x2,y2,width,color)=>{
     c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()
   }
   const rect=(x,y,w,d,col)=>{c.fillStyle=col;c.fillRect(x,y,w,d)}
   const disk=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
   const shadow=(blur,alpha,dx=0,dy=0)=>{
     c.shadowColor='rgba(55,40,21,'+alpha+')';c.shadowBlur=blur*k;c.shadowOffsetX=dx*k;c.shadowOffsetY=dy*k
   }
   const clear=()=>{c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=c.shadowOffsetX=0}
   c.imageSmoothingQuality='high'
   const stairs=h.stairs||[],occupied=withStairs(items,stairs)
   if(h.layout)shell(c,h.layout,s,opt.labels!==false,h.rooms,occupied)
   else{
   shadow(19,.19,2,9);rect(-wall,-wall,w+2*wall,d+2*wall,ink);clear()
   const pattern=src=>{
     const p=c.createPattern(src,'repeat')
     p.setTransform(new DOMMatrix().scale(.5))
     return p
   }
   rect(0,0,w,d,pattern(oak))
   for(const r of h.rooms)if(r.tile)rect(r.x,r.y,r.w,r.d,pattern(stone))
   c.save()
   c.beginPath();c.rect(0,0,w,d);c.clip()
   shadow(17,.23,3,6)
   c.strokeStyle=ink;c.lineWidth=wall*2;c.strokeRect(-wall,-wall,w+2*wall,d+2*wall)
   for(const f of Plan.walls(h))rect(f.x-f.w/2,f.y-f.d/2,f.w,f.d,ink)
   clear()
   if(h.demo){
    // Remove the wall at each interior door, preserving the floor finish.
    for(const o of h.openings.filter(o=>o.kind==='d'&&o.line>0&&o.line<w&&o.side!=='b')){
      rect(o.line-6.2,o.start,12.4,o.size,pattern(o.start>410?stone:oak))
    }
   }
   c.restore()
   for(const o of h.openings){
     const hor=Plan.horizontal(o)
     let edge=o.line,outer=edge===0||edge===(hor?d:w)
     if(outer)edge+=edge===0?-wall/2:wall/2
     c.save()
     if(hor)c.translate(o.start,edge)
     else {c.translate(edge,o.start);c.transform(0,1,1,0,0,0)}
     const n=o.size,m=outer?wall/2:6
     rect(0,-m-.1,n,2*m+.2,o.kind==='w'?'#e5f3f6':'#efddc3')
     if(o.kind==='w'){
       for(const q of [-1,1]){
         line(0,q*(m-1),n,q*(m-1),1.9,'#606f71')
         line(0,q*2.3,n,q*2.3,1.1,'#7b9fa9')
       }
       for(let a=0;a<=n;a+=n/Math.ceil(n/103))line(a,-m,a,m,3,'#637476')
     }
     c.restore()
     if(o.kind!=='d')continue
     const {x,y,dx,dy,ux,uy}=Plan.door(o)
     c.save()
     c.transform(ux,uy,dx,dy,x,y)
     c.beginPath();c.moveTo(0,0);c.arc(0,0,n,0,Math.PI/2);c.closePath()
     c.fillStyle='#fffbef33';c.fill()
     c.beginPath();c.arc(0,0,n,0,Math.PI/2)
     c.lineWidth=1.6;c.strokeStyle='#8d8373';c.stroke()
     rect(-2,0,5,n,'#8b7963');rect(-1,1,2.5,n-2,'#f9f0e2')
     line(3,n-10,8,n-10,2.5,'#776148')
     c.restore()
   }
   }
   for(const stair of stairs)drawStair(c,stair,s)
   const issues=opt.issues||[],bad=new Set(issues.flatMap(p=>[p.f.id,p.p?.id]))
   const ordered=Plan.furnitureLayers(items)
   for(const f of ordered){
     const flat=models[f.type].flat
     c.save();c.translate(f.x,f.y);c.rotate(Plan.rad(f.a))
     const x=-f.w/2,y=-f.d/2
     const pic=tops[f.type]
     const shape=f.shape?.map(([a,b])=>[(a-.5)*f.w,(b-.5)*f.d])
     if(shape){
       path(c,shape)
       const g=c.createLinearGradient(0,y,0,-y)
       g.addColorStop(0,'#'+f.color);g.addColorStop(1,'#'+f.color+'ee')
       c.fillStyle=g;shadow(8,.36,3,6);c.fill();clear()
       c.lineWidth=1.5*px;c.strokeStyle='#53371855';c.stroke()
       c.save();c.clip();c.lineWidth=5*px;c.strokeStyle='#ffffff54';c.stroke();c.restore()
       let b=Geo.bounds(shape),cx=0,cy=0,width=f.w
       if(!Geo.inside(shape,[0,0])||!Geo.inside(shape,[0,f.d*.08])){
         const r=Geo.triangles(shape).sort((a,b)=>Math.abs(Geo.area(b))-Math.abs(Geo.area(a)))[0]
         if(r){cx=(r[0][0]+r[1][0]+r[2][0])/3;cy=(r[0][1]+r[1][1]+r[2][1])/3;width=Geo.bounds(r).w*.7}
       }
       c.textAlign='center';c.textBaseline='middle';c.fillStyle='#302c24'
       c.font='600 '+Math.min(16,f.d*.18)+'px'+font;c.fillText(f.name,cx,cy,width*.9)
     }else if(pic.complete&&pic.naturalWidth){
       shadow(flat?4:10,flat?.16:.36,flat?1:3,flat?2:6)
       c.drawImage(pic,x,y,f.w,f.d);clear()
     }
     if(!shape&&f.type==='box'){
       c.fillStyle='#68452e';c.textAlign='center';c.textBaseline='middle';c.font='600 '+Math.min(17,f.d*.55)+'px'+font
       c.fillText(f.name,0,0,f.w*.9)
     }
     if(bad.has(f.id)){
       path(c,shape||[[x,y],[-x,y],[-x,-y],[x,-y]]);c.fillStyle='#ed492836';c.fill()
       c.strokeStyle='#d3492c';c.lineWidth=2*px;c.stroke()
     }
     if(f.id===opt.hover&&f.id!==opt.selected){
       c.strokeStyle=bad.has(f.id)?'#d3492c':'#f28b53'
       c.lineWidth=1.5*px
       c.strokeRect(x-3*px,y-3*px,f.w+6*px,f.d+6*px)

     }
     c.restore()
   }
   c.textAlign='center';c.textBaseline='middle'
   if(opt.labels!==false&&!h.layout?.blocks&&!h.dividers?.length){
     const scale=Plan.clamp(px,1.1,2)
     const order=h.layout?Geo.spaceLayers(h.layout):[]
     const above=order.slice(order.indexOf(h.layout)+1)
     for(const r of h.rooms){
       let [cx,cy]=r.label||[r.w/2,r.d/2]
       const valid=(x,y)=>{
         const box={x,y,w:Math.max(r.name.length*14,53)*scale,d:39*scale,a:0}
         return !above.some(o=>Geo.overlap(o.points,Plan.corners(box)))&&!occupied.some(f=>!models[f.type].flat&&Plan.overlap(f,box))
       }
       if(!valid(cx,cy)){
         let best=Infinity,p
         for(let i=r.x+58;i<r.x+r.w-50;i+=16)for(let j=r.y+40;j<r.y+r.d-30;j+=15){
           let dis=(i-cx)**2+(j-cy)**2
           if(dis<best&&valid(i,j)){best=dis;p=[i,j]}
         }
         if(!p)continue
         ;[cx,cy]=p
       }
       c.shadowColor='#fffaed';c.shadowBlur=k*4
       c.fillStyle='#403b34';c.font='600 '+15*scale+'px'+font
       c.fillText(r.name,cx,cy-8*scale,r.w*.8)
       c.fillStyle='#625a4f';c.font='500 '+12*scale+'px'+font
       c.fillText((r.w*r.d/10000).toFixed(1)+' m²',cx,cy+10.6*scale,r.w*.75);clear()
     }
   }
   if(opt.dim!==false){
     const col='#9a9f99'
     function dim(list){
       const y=-wall-21*px
       line(0,y,list.at(-1),y,px,col)
       list.forEach((x,i)=>{
         line(x,y-5*px,x,-wall-4*px,.9*px,col)
         line(x-3*px,y+3*px,x+3*px,y-3*px,1.2*px,'#818780')
         if(i){
           c.font='500 '+12*px+'px'+font
           const label=Math.round(x-list[i-1])+' cm'
           rect((x+list[i-1])/2-32*px,y-8*px,64*px,16*px,opt.paper||'#f8f9f7')
           c.fillStyle='#686e68';c.fillText(label,(x+list[i-1])/2,y+.4*px)
         }
       })
     }
     dim(h.demo?[0,356,842,w]:[0,w])
     c.save();c.transform(0,-1,1,0,0,d);dim(h.demo?[0,d-406,d]:[0,d]);c.restore()
   }
   const chosen=items.find(f=>f.id===opt.selected)
   if(chosen){
     // Keep the editing outline visible even when selected from behind.
     c.save();c.translate(chosen.x,chosen.y);c.rotate(Plan.rad(chosen.a))
     c.strokeStyle=bad.has(chosen.id)?'#d3492c':'#f36829';c.lineWidth=2*px
     c.strokeRect(-chosen.w/2-3*px,-chosen.d/2-3*px,chosen.w+6*px,chosen.d+6*px)
     c.restore()
     if(!chosen.locked)handles(c,chosen,s)
   }
   if(opt.measure){
     const [a,b]=opt.measure,col='#dc571b'
     line(a.x,a.y,b.x,b.y,2*px,col)
     for(const p of [a,b]){
       disk(p.x,p.y,5*px,col);disk(p.x,p.y,2.5*px,'white')
     }
     const text=Math.round(Math.hypot(a.x-b.x,a.y-b.y)*10)/10+' cm'
     const x=(a.x+b.x)/2,y=(a.y+b.y)/2-21*px
     c.font='600 '+13*px+'px'+font
     const tw=c.measureText(text).width+20*px
     c.fillStyle=col;c.beginPath();c.roundRect(x-tw/2,y-13*px,tw,26*px,7*px);c.fill()
     c.fillStyle='white';c.fillText(text,x,y)
   }
   c.restore()
 }
 function path(c,poly){
   c.beginPath()
   for(const p of poly)c.lineTo(...p)
   c.closePath()
 }
 function roomLabel(c,r,s,items,above){
   const b=Rooms.box(r),title=r.name,area=(Math.abs(Geo.area(r.points))/10000).toFixed(2)+' m²'
   const dim=Geo.round(b.w)+' × '+Geo.round(b.d)+' cm'
   const scale=Math.min(1/s,3.5,b.w/78,b.d/66)
   if(scale*s<.47)return
   const options=[[title,dim,area],[title,area],[title]]
   c.save()
   c.textAlign='center';c.textBaseline='middle'
   for(const lines of options){
     const width=Math.min(Math.max(76,...lines.map((l,i)=>l.length*(i?6.4:13)))*scale,b.w*.85)
     const depth=(lines.length*16+4)*scale
     for(let k=0;k<=5;k++){
       for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++){
         if(Math.max(Math.abs(i),Math.abs(j))!==k)continue
         const x=b.cx+b.w*i/12,y=b.cy+b.d*j/12
         const f={x,y,w:width,d:depth,a:0}
         if(x-width/2<b.l||x+width/2>b.r||y-depth/2<b.t||y+depth/2>b.b)continue
         if(!Geo.encloses(r.points,Plan.corners(f))||above.some(p=>Geo.overlap(p,Plan.corners(f)))||items.some(p=>!models[p.type].flat&&Plan.overlap(p,f)))continue
         c.shadowColor='#fff9ef';c.shadowBlur=3
         lines.forEach((line,t)=>{
           c.font=(t?'500 '+11*scale:'600 '+14*scale)+'px'+font
           c.fillStyle=t?'#665947':'#403b34'
           c.fillText(line,x,y+(t-(lines.length-1)*.5)*16*scale,width)
         })
         items.push({...f,type:'box'})
         c.restore();return
       }
     }
   }
   c.restore()
 }
 function withStairs(items,stairs){
   if(!stairs?.length)return items
   return items.concat(stairs.flatMap(s=>[
     Stairs.landing(s,true),Stairs.landing(s,false),
     ...Stairs.runs(s).map(r=>({type:'box',x:(r.a[0]+r.b[0])/2,y:(r.a[1]+r.b[1])/2,
       w:r.length,d:s.width,a:Math.atan2(r.u[1],r.u[0])*180/Math.PI}))
   ]))
 }
 function drawStair(c,stair,s,selected=false){
   c.save()
   const px=1/s,col=selected?'#da5f23':stair.draft?'#6d7692':'#206b68'
   const segment=(a,b,color,width)=>{
     c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
   }
   for(const r of Stairs.runs(stair)){
     path(c,r.poly);c.fillStyle=selected?'#fff3e4d9':'#e4f0e9ae';c.fill()
     c.lineWidth=1.4*px;c.strokeStyle=col;c.setLineDash([5*px,3*px]);c.stroke();c.setLineDash([])
     for(let i=1;i<r.steps;i++){
       const [a,b]=r.cross(i/r.steps)
       segment(a,b,'#36676788',px)
     }
     const a=stair.upper?r.q:r.p,b=stair.upper?r.p:r.q
     const v=Geo.sub(b,a),d=Geo.distance(a,b)
     if(d*s<7)continue
     const tip=Geo.add(a,Geo.mul(v,.69)),u=Geo.mul(v,1/d),n=[-u[1],u[0]]
     const len=Math.min(9*px,d*.24,stair.width*.22)
     segment(a,b,'#ffffffdd',4*px);segment(a,b,col,1.65*px)
     const back=Geo.sub(tip,Geo.mul(u,len))
     path(c,[tip,Geo.add(back,Geo.mul(n,len*.62)),Geo.sub(back,Geo.mul(n,len*.62))]);c.fillStyle=col;c.fill()
   }
   for(const upper of [false,true]){
     const own=!stair.draft&&upper===stair.upper,pad=Stairs.landing(stair,upper)
     path(c,Geo.footprint(pad))
     c.fillStyle=own?col:'#edf6f1ab';c.fill()
     c.lineWidth=1.5*px;c.strokeStyle=col
     if(!own)c.setLineDash([4*px,3*px])
     c.stroke();c.setLineDash([])
     const label=stair.draft?(upper?'待连接':'起点'):own?(upper?'下楼':'上楼'):(upper?'上层':'下层')
     c.textAlign='center';c.textBaseline='middle'
     c.fillStyle=own?'white':'#255b57'
     const size=Math.min(13*px,Math.min(pad.w,pad.d)*.23)
     if(size*s>6){
       c.font='600 '+size+'px'+font
       c.fillText(label,pad.x,pad.y+(selected?Math.min(16*px,.28*Math.min(pad.w,pad.d)):0))
     }
   }
   c.restore()
 }
 function shell(c,g,s,labels=true,rooms=[],items=[]){
   if(g.stairs)items=withStairs(items,g.stairs)
   const fill=(points,color)=>{
     path(c,points);c.fillStyle=color;c.fill()
   }
   const wood=c.createPattern(oak,'repeat')
   wood.setTransform(new DOMMatrix().scale(.5))
   const stroke=(a,b,color,width)=>{
     c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
   }
   c.save()
   function yard(y,above,visible){
     fill(y.points,'#c9d8b8')
     c.save();c.clip()
     const b=Geo.bounds(y.points)
     for(let x=b.l;x<b.r;x+=66)c.fillStyle='#779b5e12',c.fillRect(x,b.t,33,b.d)
     c.restore()
     if(labels&&visible){
       c.fillStyle='#476040';c.font='600 '+Plan.clamp(14/s,12,45)+'px'+font;c.textAlign='center';c.textBaseline='middle'
       const caption=y.name+'  '+(Math.abs(Geo.area(y.points))/10000).toFixed(1)+' m²'
       const fontSize=Plan.clamp(14/s,12,45)
       const yardPoints=y.points
       function position(text){
         const w=Math.min(c.measureText(text).width+14,b.w*.88),d=fontSize*1.5
         const step=Math.max(12,Math.min(b.w,b.d)/10)
         for(let pass=0;pass<=6;pass++){
           for(const dx of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8]){
             for(const sign of pass?[-1,1]:[1]){
               const x=b.cx+dx*Math.max(step,b.w/18),y=b.cy+pass*step*sign
               const frame={x,y,w,d,a:0}
               if(x-w/2<b.l||x+w/2>b.r||y-d/2<b.t||y+d/2>b.b)continue
               if(!Geo.encloses(yardPoints,Plan.corners(frame))||above.some(p=>Geo.overlap(p,Plan.corners(frame)))||items.some(f=>Plan.overlap(f,frame)))continue
               c.fillText(text,x,y,w-8);return true
             }
           }
         }
       }
       if(!position(caption))position(y.name)
     }
     path(c,y.points);c.lineWidth=4;c.strokeStyle='#7a8967';c.stroke()
   }
   c.lineJoin='round'
   const edges=Geo.pieces(g)
   const tile=c.createPattern(stone,'repeat')
   tile.setTransform(new DOMMatrix().scale(.5))
   const obstacles=items.slice(),order=Geo.spaceLayers(g)
   if(labels)for(const o of g.openings){
     const e=edges.find(e=>e.key===o.key)
     if(!e)continue
     for(const v of Geo.swings(Geo.aperture(o,e))){
       const x=v.x+v.size*(v.dx+v.ux)/2,y=v.y+v.size*(v.dy+v.uy)/2
       obstacles.push({type:'box',x,y,w:v.size,d:v.size,a:Math.atan2(v.uy,v.ux)*180/Math.PI})
     }
   }
   let wallsDrawn=false
   for(const [i,r] of order.entries()){
     const poly=Geo.pointsOf(r)
     const overlaps=order.filter(o=>Geo.canOverlap(o,r)&&Geo.overlap(poly,Geo.pointsOf(o)))
     const above=overlaps.filter(o=>order.indexOf(o)>i).map(Geo.pointsOf)
     const visible=labels&&!above.some(p=>Geo.encloses(p,poly))
     if(g.yards.includes(r)){yard(r,above,visible);continue}
     if(r===g){
       c.save()
       c.shadowBlur=12*s;c.shadowColor='#3f30223a';c.shadowOffsetY=6*s
       path(c,g.outline);c.strokeStyle=ink;c.lineWidth=28;c.stroke()
       c.restore()
       fill(g.outline,wood)
       for(const region of rooms)if(region.tile){
         c.fillStyle=tile;c.fillRect(region.x,region.y,region.w,region.d)
       }
       continue
     }
     if(!wallsDrawn){
       for(const e of edges)if(e.room!=null&&e.thick)fill(Geo.band(e),ink)
       for(const join of Geo.joins(edges))fill(join,ink)
       wallsDrawn=true
     }
     fill(poly,r.tile?tile:wood)
     if(overlaps.length){
       c.save();path(c,poly);c.setLineDash([5/s,4/s]);c.strokeStyle='#846441a3';c.lineWidth=1.2/s;c.stroke();c.restore()
     }
     if(visible)roomLabel(c,r,s,obstacles,above)
   }
   for(const w of g.walls)if(w.thick)stroke(w.a,w.b,ink,w.thick)
   for(const op of g.openings){
     const e=edges.find(e=>e.key===op.key)
     if(!e||e.length<.001)continue
     const o=Geo.aperture(op,e),m=e.thick/2,n=o.size
     if(e.room!=null)for(const other of edges){
       const cut=Geo.sharedCut(other,o)
       if(cut)fill(Geo.band(other,cut.start,cut.start+cut.size),'#edddc4')
     }
     c.save()
     c.transform(...e.u,...e.n,...o.base)
     c.fillStyle=e.role==='yard'?'#f5e7cc':'#edddc4'
     c.fillRect(0,-m-.2,n,2*m+.4)
     if(o.kind==='w'||o.kind==='sliding'){
       c.fillStyle='#d9eef0';c.fillRect(0,-m,n,2*m)
       for(const k of [-1,1])stroke([0,k*(m-1)],[n,k*(m-1)],'#638086',1.8)
       if(o.kind==='w'){
         stroke([0,0],[n,0],'#86acb7',1.4)
         for(let a=0;a<n+.01;a+=n/Math.ceil(n/100))stroke([a,-m],[a,m],'#658188',2.6)
       }else{
         stroke([0,-2],[n*.55,-2],'#726354',3.5);stroke([n*.45,2],[n,2],'#726354',3.5)
       }
     }
     c.restore()
     for(const v of Geo.swings(o)){
       c.save()
       c.transform(v.ux,v.uy,v.dx,v.dy,v.x,v.y)
       c.beginPath();c.moveTo(0,0);c.arc(0,0,v.size,0,Math.PI/2);c.closePath();c.fillStyle='#fffaf251';c.fill()
       c.beginPath();c.arc(0,0,v.size,0,Math.PI/2);c.strokeStyle='#887d6d';c.lineWidth=Math.max(1.6,.8/s);c.stroke()
       stroke([0,0],[0,v.size],'#886d50',5);stroke([0,1],[0,v.size-1],'#f6ecd6',2.4)
       stroke([2,v.size-8],[9,v.size-8],'#82694b',2.5)
       c.restore()
     }
   }
   c.restore()
 }
 function knobs(f,s){
   const points=[]
   for(const i of [-1,0,1])for(const j of [-1,0,1]){
     if(!i&&!j||i===0&&f.w*s<32||j===0&&f.d*s<32)continue
     const p=Geo.world(f,i*(f.w/2+3/s),j*(f.d/2+3/s))
     points.push({grip:[i,j],p})
   }
   points.push({rotate:true,p:Geo.world(f,0,-f.d/2-33/s)})
   return points
 }
 function handles(c,f,s){
   const start=Geo.world(f,0,-f.d/2-3/s)
   c.save();c.lineWidth=1.6/s;c.strokeStyle='#eb6024';c.lineCap='round'
   for(const k of knobs(f,s)){
     const [x,y]=k.p
     if(k.rotate){
       c.beginPath();c.moveTo(...start);c.lineTo(x,y);c.stroke()
     }
     c.fillStyle=k.rotate?'#ee672c':'#fff'
     c.beginPath();c.arc(x,y,(k.rotate?11:4)/s,0,Math.PI*2);c.fill();c.stroke()
     if(k.rotate){
       c.save();c.translate(x,y);c.scale(1/s,1/s);c.strokeStyle='white';c.lineWidth=1.6
       c.beginPath();c.arc(0,0,5,.7,5.99);c.lineTo(5,-5);c.moveTo(5,-1.4);c.lineTo(1.5,-1.5);c.stroke()
       c.restore()
     }
   }
   c.restore()
 }

 return {draw,fit,ready,path,shell,knobs,drawStair}
})()
