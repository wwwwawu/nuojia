/* All measurements and model centres are expressed in centimetres. */
const Plan = (typeof module!=='undefined' ? (f)=>f(require('./models.js')) : (f)=>f(models))(lib=>{
 const G=typeof module!=='undefined'?require('./geometry.js'):Geo
 const R=typeof module!=='undefined'?require('./rooms.js'):Rooms
 const S=typeof module!=='undefined'?require('./stairs.js'):Stairs
 const uid=()=>Math.random().toString(36).slice(2,11)+Date.now().toString(36).slice(-4)
 const clone=v=>JSON.parse(JSON.stringify(v))
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
 const angle=a=>(a%360+360)%360
 const rad=a=>a*Math.PI/180
 const area=home=>home.layout?.blocks?G.indoorArea(home.layout.blocks)/10000:home.layout?Math.abs(G.area(home.layout.outline))/10000:home.rooms.reduce((a,r)=>a+r.w*r.d,0)/10000
 const item=(type,x,y,a=0,w=lib[type].w,d=lib[type].d,locked=false)=>({id:uid(),type,name:lib[type].name,x,y,a,w,d,locked,allowOverlap:!!lib[type].flat})
 const furnitureLayers=list=>G.layers(list,f=>lib[f.type].flat)
 function migrateLayers(h){
   const spaces=h.layout?[...(h.layout.blocks||[h.layout]),...h.layout.yards]:[]
   const furniture=[...h.baseline,...h.plans.flatMap(p=>p.items)]
   for(const o of spaces.concat(furniture)){
     if(o.stack!==undefined){
       o.allowOverlap??=G.allows(o)
       delete o.stack
     }
     if(lib[o.type]?.flat)o.allowOverlap??=true
   }
 }
 function home(name,w,d,rooms,openings,items=[]){
   return {id:uid(),name,w,d,rooms,openings,plans:[{name:'方案一',items}],active:0,baseline:clone(items)}
 }
 function demo(){
   const w=1180,d=730
   const rooms=[
    {x:0,y:0,w:350,d:400,name:'主卧',label:[158,279]},
    {x:848,y:0,w:332,d:400,name:'次卧',label:[1034,277]},
    {x:362,y:0,w:474,d:418,name:'客厅',label:[602,303]},
    {x:362,y:430,w:474,d:300,name:'餐厅',label:[668,587]},
    {x:0,y:412,w:350,d:318,name:'厨房',tile:true,label:[190,540]},
    {x:848,y:412,w:332,d:318,name:'卫生间',tile:true,label:[997,551]}
   ]
   const openings=[
    ['w','t',0,78,190],['w','t',0,432,332],['w','t',0,934,167],
    ['w','l',0,479,134],['w','b',d,99,150],['w','b',d,409,200],['w','r',w,91,132],['w','r',w,497,145],
    ['d','r',356,295,92,true],['d','l',842,295,92,true],
    ['d','r',356,442,88,false],['d','l',842,442,88,false],['d','b',d,715,102,true]
   ].map(([kind,side,line,start,size,flip=false])=>({kind,side,line,start,size,flip}))
   const items=[
    item('rug',162,139,0,250,188),item('bed',161,109),item('night',41,29),item('night',281,29),
    item('plant',311,196,0,66,66),item('closet',112,369,180,222,60),
    item('rug',576,168,0,307,195),item('sofa',567,54,0,237,94),item('coffee',566,185),
    item('arm',760,194,68,88,90),item('lamp',737,46),
    item('plant',405,45), item('tv',599,396,180,202,42),
    item('single',1100,110,0,141,211),item('night',1000,28),
    item('desk',883,92,270,142,65),item('office',954,98,270),
    item('plant',894,235,0,62,62),item('closet',1076,369,180,204,60),
    item('fridge',40,455,270),item('counter',30,569,270,115,60,true),
    item('sink',93,700,180,186,60,true),item('stove',268,700,180,164,60,true),
    item('table',516,586),item('chair',475,518),item('chair',557,518),
    item('chair',475,654,180),item('chair',557,654,180),
    item('plant',402,688,0,65,65),item('side',815,540,90,147,40),
    item('wc',1026,452,0,42,70,true),item('basin',957,700,180,122,57,true),
    item('bath',1138,626,90,197,82,true),item('plant',1137,456,0,69,69)
   ]
   const h=home('我的两居室',w,d,rooms,openings,items)
   h.demo=true
   const alt=clone(items)
   function place(n,x,y,a=0){Object.assign(alt[n],{x,y,a})}
   place(6,588,186,90);place(7,421,182,270);place(8,576,182,90)
   place(9,569,358,192);place(10,727,353);place(11,638,44);place(12,810,170,90)
   place(23,536,589,90);place(24,442,546,270);place(25,442,630,270)
   place(26,631,546,90);place(27,631,630,90)
   h.plans.push({name:'方案二',items:alt})
   return h
 }
 function custom(name,w,d,openings,dividers=[]){
   const h=home(name,w,d,[{x:0,y:0,w,d,name}],openings.map(o=>({...o,line:o.inner?o.line:o.side==='b'?d:o.side==='r'?w:0})))
   h.dividers=dividers
   return h
 }
 function structureError(w,d,openings,dividers=[]){
   if(![w,d].every(n=>Number.isInteger(n)&&n>=100&&n<=3000))return '房间宽度与进深应在 100 到 3000 cm 之间。'
   if(!Array.isArray(dividers)||dividers.length>100||openings.length>200)return '墙体或门窗数量过多。'
   for(const v of dividers){
     if(!['h','v'].includes(v.dir)||![v.x,v.y,v.len].every(Number.isInteger)||v.x<0||v.y<0||v.len<10||
        v.x+(v.dir==='h'?v.len:12)>w||v.y+(v.dir==='v'?v.len:12)>d)return '隔墙超出房间，请检查起点和长度。'
   }
   for(let i=0;i<openings.length;i++){
     const o=openings[i],hor=horizontal(o)
     if(!['t','b','l','r'].includes(o.side)||!['w','d'].includes(o.kind)||![o.start,o.size,o.line].every(Number.isInteger)||
        o.start<0||o.size<20||o.start+o.size>(hor?w:d))return '门窗超出范围，请检查起点与宽度。'
     if(o.inner){
       const v=dividers[o.inner-1]
       if(!v||hor!==(v.dir==='h')||o.line!==(hor?v.y:v.x)+6||o.start<(hor?v.x:v.y)||
          o.start+o.size>(hor?v.x:v.y)+v.len)return '门窗超出隔墙范围。'
     }else if(o.line!==(o.side==='b'?d:o.side==='r'?w:0))return '请选择门窗所在的墙面。'
     if(o.kind==='d'&&o.size>('tl'.includes(o.side)?(hor?d:w)-o.line:o.line))return '门扇打开后超出房间。'
     if(openings.slice(0,i).some(p=>horizontal(p)===hor&&p.line===o.line&&p.start<o.start+o.size&&p.start+p.size>o.start))return '同一面墙的门窗不能重叠。'
   }
   return ''
 }
 const rect=(x,y,w,d)=>({x:x+w/2,y:y+d/2,w,d,a:0})
 const horizontal=o=>o.side==='t'||o.side==='b'
 function door(o){
   const hor=horizontal(o),sign='tl'.includes(o.side)?1:-1
   const s=o.start+(o.flip?o.size:0),k=o.flip?-1:1
   return {x:hor?s:o.line,y:hor?o.line:s,dx:hor?0:sign,dy:hor?sign:0,ux:hor?k:0,uy:hor?0:k}
 }
 function layoutOf(h){
   if(h.layout)return clone(h.layout)
   const g={outline:G.shape('rect',h.w,h.d),yards:[],walls:[],openings:[]}
   g.walls=walls(h).map(w=>w.w>w.d?{a:[w.x-w.w/2,w.y],b:[w.x+w.w/2,w.y],thick:w.d}:{a:[w.x,w.y-w.d/2],b:[w.x,w.y+w.d/2],thick:w.w})
   const edges=G.pieces(g)
   for(const o of h.openings){
     const p=horizontal(o)?[o.start+o.size/2,o.line]:[o.line,o.start+o.size/2]
     const e=edges.find(e=>G.nearest(e.a,e.b,p).dist<.001&&Math.abs(e.u[horizontal(o)?0:1])>.99)
     if(!e)continue
     const {dx,dy,ux,uy}=door(o)
     g.openings.push({key:e.key,start:G.nearest(e.a,e.b,p).at-o.size/2,size:o.size,kind:o.kind,flip:G.dot([ux,uy],e.u)<0,reverse:G.dot([dx,dy],e.n)<0})
   }
   return g
 }
 const layoutCache=new WeakMap()
 function cache(h){
   const g=h.layout
   if(layoutCache.has(g))return layoutCache.get(g)
   const edges=G.pieces(g),walls=[],exterior=[]
   for(const e of edges){
     if(e.role==='yard'||!e.thick)continue
     const [x,y]=e.at(e.length/2,e.role==='body'?-e.thick/2:0)
     const f={x,y,w:e.length,d:e.thick,a:Math.atan2(e.u[1],e.u[0])*180/Math.PI}
     ;(e.role==='body'?exterior:walls).push(f)
   }
   const ops=g.openings.map(o=>G.aperture(o,edges.find(e=>e.key===o.key)))
   const entry={walls,exterior,ops,sweeps:ops.flatMap(G.swings),zones:[...(g.blocks?g.blocks.map(r=>r.points):[g.outline]),...g.yards.map(y=>y.points)]}
   if(entry.zones.length>1&&edges.some(e=>e.role==='body'&&!e.thick)){
     entry.regions=entry.zones.map(points=>({points,box:G.bounds(points),allowOverlap:true}))
   }
   layoutCache.set(g,entry);return entry
 }
 function openings(h){return h.layout?cache(h).ops:h.openings}
 function sweeps(h){return h.layout?cache(h).sweeps:h.openings.filter(o=>o.kind==='d')}
 function applyLayout(source,geometry){
   const error=G.check(geometry)
   if(error)throw new Error(error)
   const h=clone(source),g=clone(geometry),b=G.bounds(G.allPoints(g))
   const old=layoutOf(source),same=JSON.stringify([old.outline,old.walls])===JSON.stringify([g.outline,g.walls])
   G.translate(g,-b.l,-b.t)
   h.w=b.w;h.d=b.d;h.layout=g
   h.openings=[];delete h.demo;delete h.dividers
   if(!same||!source.demo&&!source.layout||h.rooms.length===1)h.rooms=[]
   for(const r of h.rooms){
     r.x-=b.l;r.y-=b.t
     if(r.label)r.label=[r.label[0]-b.l,r.label[1]-b.t]
   }
   if(g.blocks)h.rooms=R.blockInfo(g)
   let count=0
   for(const list of [h.baseline,...h.plans.map(p=>p.items)]){
     for(const f of list){
       f.x-=b.l;f.y-=b.t
       if(!f.stored&&!safe(h,f)){f.stored=true;if(list!==h.baseline)count++}
     }
   }
   h.id=uid()
   return {floor:h,count}
 }
 function houseProject(h){
   for(const floor of h.levels||[h])migrateLayers(floor)
   if(h.levels)return S.bind(h)
   h.levelName=h.levelName||'1 层'
   h.locked=h.locked!==false
   return S.bind({name:h.name,levels:[h],level:0,version:3})
 }
 const trashLifetime=3*24*60*60*1000
 const expiresAt=entry=>entry.deletedAt+trashLifetime
 function liveTrash(list,now=Date.now()){
   if(!Array.isArray(list.trash))return []
   return list.trash.filter(entry=>entry?.project&&Number.isFinite(entry.deletedAt)&&now<expiresAt(entry))
 }
 // No saved list means first use. An intentionally empty list stays empty.
 function projectList(saved,now=Date.now()){
   if(!Array.isArray(saved?.homes))saved={homes:[demo()]}
   const homes=saved.homes.map(houseProject)
   const current=Number.isInteger(saved.current)&&homes[saved.current]?saved.current:0
   return {...saved,homes,current,trash:liveTrash(saved,now)}
 }
 function removeProject(list,index,now=Date.now()){
   if(!Number.isInteger(index)||!list.homes[index])throw Error('项目不存在。')
   const homes=list.homes.slice()
   homes.splice(index,1)
   // Keep the open home, or pick the next one and fall back to the previous.
   const current=list.current>index?list.current-1:Math.min(list.current,Math.max(0,homes.length-1))
   const entry={id:uid(),deletedAt:now,index,project:list.homes[index]}
   return {...list,homes,current,trash:[entry,...liveTrash(list,now)]}
 }
 // Delete only the exact set reviewed by the user. Newly trashed items,
 // including other projects with the same name, never join that selection.
 function purgeProjects(list,ids,now=Date.now()){
   const selected=new Set(ids)
   if(!selected.size)throw Error('请先选择要永久删除的项目。')
   const live=liveTrash(list,now),trash=live.filter(item=>!selected.has(item.id))
   if(live.length-trash.length!==selected.size)throw Error('回收站内容已变化，请重新选择。')
   return {...list,trash}
 }
 function restoreProject(list,id,now=Date.now()){
   const trash=liveTrash(list,now),entry=trash.find(item=>item.id===id)
   if(!entry)throw Error('项目已过期或已恢复。')
   const homes=list.homes.slice(),index=clamp(entry.index,0,homes.length)
   // Rebuild each floor's non-serialized stair connections after a reload.
   homes.splice(index,0,houseProject(entry.project))
   const current=!list.homes.length?0:list.current+(index<=list.current?1:0)
   return {...list,homes,current,trash:trash.filter(item=>item!==entry)}
 }
 function readProject(p){
   if(!p.levels)return houseProject(validate(p))
   if(!Array.isArray(p.levels)||!Number.isInteger(p.level)||!p.levels[p.level]||p.levels.length>100||typeof p.name!=='string'||!p.name.trim()||p.name.length>60)throw Error('project')
   S.bind(p)
   p.levels.forEach(h=>{
     if(typeof h.levelName!=='string'||!h.levelName.trim()||h.levelName.length>60)throw Error('floor')
     validate(h)
   })
   validateLandings(p)
   return p
 }
 function validateLandings(p){
   p.levels.forEach(h=>{
     const pads=[]
     for(const s of h.stairs||[]){
       if(s.draft)continue
       const f=S.landing(s),label='「'+h.levelName+'」的'+(s.upper?'下楼':'上楼')+'入口'
       if(!safeFloor(h,f))throw Error(label+'超出可用区域或碰到墙体，请调整对应端点或平台尺寸。')
       if(pads.some(o=>overlap(o,f)))throw Error(label+'与其他楼梯入口重叠。')
       pads.push(f)
     }
   })
 }
 // Evaluate the two landings in their own floor coordinates. While a
 // structure is being edited its origin still refers to the saved floor.
 function stairInspector(p,g,index,target){
   const i=p.level,here=p.levels[i],there=p.levels[target]
   const offset=there?G.sub(S.origin(here),S.origin(there)):[0,0]
   const local={layout:{...g}}
   const others=g.stairs.filter((s,j)=>j!==index&&!s.draft)
   const localPads=others.map(s=>S.landing(s))
   const remotePads=there?(there.stairs||[]).filter(s=>!s.draft&&S.destination(s,target)!==i).map(s=>S.landing(s)):[]
   const spans=[]
   for(const s of others)if(S.destination(s,i)===target){
     const pad=S.landing(s,!s.upper)
     remotePads.push({...pad,x:pad.x+offset[0],y:pad.y+offset[1]})
     spans.push(S.parts(s))
   }
   const busy=(h,f)=>h.plans[h.active].items.some(o=>!o.stored&&overlap(o,f))
   return s=>{
     const a=S.landing(s),b=S.landing(s,!s.upper)
     b.x+=offset[0];b.y+=offset[1]
     const label=(h,upper)=>'「'+h.levelName+'」'+(upper?'上端':'下端')
     const bad=(h,upper,text)=>({rank:h===here?0:1,upper,message:label(h,upper)+text})
     if(!safeFloor(local,a))return bad(here,s.upper,'超界或碰墙，请重新定位。')
     if(localPads.some(o=>overlap(o,a)))return bad(here,s.upper,'与其他楼梯入口重叠。')
     if(there){
       if(!safeFloor(there,b))return bad(there,!s.upper,'超界或碰墙，请重新定位。')
       if(remotePads.some(o=>overlap(o,b)))return bad(there,!s.upper,'与其他楼梯入口重叠。')
       if(spans.length){
         const path=S.parts(s)
         if(spans.some(span=>span.some(poly=>path.some(part=>G.overlap(poly,part)))))return {rank:1,message:'同两层间已有楼梯占用此处，请移动梯段。'}
       }
       if(busy(here,a)||busy(there,b))return {rank:2,message:'入口处有家具，保存时会提示暂存。'}
     }
     return {rank:3,message:''}
   }
 }
 // Try the centre first and then nearby translations and the opposite
 // direction. Never switch rooms or add floors to resolve a collision.
 function placeStair(p,g,room,target,source,index=-1){
   const points=G.pointsOf(room),box=G.bounds(points)
   const fresh=typeof source==='string'
   const s=fresh?S.fitPreset(source,box):S.fitPath(source,box)
   S.connect(s,p.level,target)
   const inspect=stairInspector(p,g,index,target)
   let best=null,rank=-1
   const shapes=[s]
   if(fresh){
     const opposite=clone(s)
     opposite.points=s.points.map(([x,y])=>[2*box.cx-x,2*box.cy-y])
     shapes.push(opposite)
   }
   const extent=G.bounds(S.parts(s).flat())
   const dx=Math.max(0,(box.w-extent.w)/2),dy=Math.max(0,(box.d-extent.d)/2)
   const offsets=[]
   for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++)offsets.push([x*dx/4,y*dy/4])
   offsets.sort((a,b)=>G.dot(a,a)-G.dot(b,b))
   for(const by of offsets)for(const shape of shapes){
     const candidate={...shape,points:S.move(shape.points,by)}
     if(!G.encloses(points,G.footprint(S.landing(candidate))))continue
     const score=inspect(candidate).rank
     if(score===3)return candidate
     if(score>rank){best=candidate;rank=score}
   }
   return best||s
 }
 function blankCopy(h,name){
   const floor=clone(h)
   floor.levelName=name;floor.id=uid();floor.locked=false
   floor.plans=[{name:'方案一',items:[]}];floor.active=0;floor.baseline=[]
   return floor
 }
 // Build a candidate first so cancel, warnings and invalid stairs never
 // partially update a linked floor or its furniture.
 function editStructure(project,draft){
   const p=clone(project),i=p.level,source=p.levels[i]
   const {stairs=project.levels[i].stairs||[],...geometry}=draft
   const base=S.origin(source),b=G.bounds(G.allPoints(geometry))
   const result=applyLayout(source,geometry),h=result.floor
   h.origin=G.add(base,[b.l,b.t])
   p.levels[i]=h
   const previous=p.stairs||[],changed=[]
   p.stairs=S.replace(project,i,stairs)
   for(const [j,neighbor] of p.levels.entries()){
     if(i===j||!neighbor.locked)continue
     const relevant=s=>!s.draft&&S.touches(s,j)&&S.touches(s,i)
     if(JSON.stringify(previous.filter(relevant))!==JSON.stringify(p.stairs.filter(relevant)))changed.push(neighbor.levelName)
   }
   p.version=3;S.bind(p);validateLandings(p)
   let count=result.count
   for(const level of p.levels){
     if(!level.stairs.length)continue
     for(const list of [level.baseline,...level.plans.map(a=>a.items)])for(const f of list){
       if(!f.stored&&onLanding(level,f)){f.stored=true;if(list!==level.baseline)count++}
     }
   }
   return {project:p,floor:h,count,changed}
 }
 function villa(){
   const name='小楼与庭院'
   const g={outline:[[0,0],[825,0],[970,145],[970,680],[615,680],[615,570],[0,570]],
     yards:[{name:'后院',points:[[0,-230],[825,-230],[825,0],[0,0]]},{name:'前院',points:[[0,570],[615,570],[615,680],[970,680],[970,950],[0,950]]}],
     walls:[{a:[545,0],b:[545,570],thick:12},{a:[545,345],b:[970,345],thick:12}],
     openings:[
       {key:'b0',start:80,size:215,kind:'w'},{key:'b0',start:620,size:135,kind:'sliding'},
       {key:'b2',start:260,size:145,kind:'w'},{key:'b5',start:65,size:150,kind:'double'},
       {key:'b6',start:160,size:230,kind:'w'},{key:'i0',start:165,size:92,kind:'d'},
       {key:'i0',start:370,size:88,kind:'d',flip:true},{key:'y1.4',start:430,size:150,kind:'gap'}]}
   const a=applyLayout(custom(name,970,1180,[]),g).floor
   a.plans[0].items=[item('sofa',218,300),item('rug',231,419),item('coffee',222,439),item('plant',58,286),item('arm',402,475,45),item('tv',225,762,180),
    item('table',765,422),item('chair',715,350),item('chair',820,350),item('chair',715,496,180),item('chair',820,496,180),
    item('desk',853,634),item('office',850,709),item('plant',913,844),
    item('plant',71,103),item('plant',181,94),item('loveseat',390,117),item('plant',83,1097),item('plant',917,1102),item('plant',829,1102),item('arm',219,962,324),item('arm',690,1050,32)]
   a.baseline=clone(a.plans[0].items)
   const p=houseProject(a)
   const second={outline:clone(g.outline),yards:[],walls:clone(g.walls),openings:g.openings.filter(o=>!o.key.startsWith('y')).map(o=>({...o,kind:o.key.startsWith('b')?'w':o.kind}))}
   const b=applyLayout(custom(name,970,680,[]),second).floor
   b.levelName='2 层';b.locked=true
   b.plans[0].items=[item('rug',219,140),item('bed',219,113),item('night',94,36),item('night',344,36),item('plant',482,66),item('closet',174,531,180),item('single',786,134),item('night',689,42),item('desk',866,420),item('office',863,494)]
   b.baseline=clone(b.plans[0].items)
   p.levels.push(b)
   p.stairs=[{lower:0,points:[[90,406],[397,406]],width:80,upperDepth:80,lowerDepth:80}]
   return S.bind(p)
 }

 function walls(h){
   if(h.layout)return cache(h).walls
   const list=(h.dividers||[]).map(v=>rect(v.x,v.y,v.dir==='h'?v.len:12,v.dir==='v'?v.len:12))
   if(h.demo) list.push(rect(350,0,12,h.d),rect(836,0,12,h.d),rect(0,400,350,12),rect(848,400,332,12),rect(478,418,242,12))
   return list
 }
 function bounds(f){
   const c=Math.abs(Math.cos(rad(f.a))),s=Math.abs(Math.sin(rad(f.a)))
   return {x:(c*f.w+s*f.d)/2,y:(s*f.w+c*f.d)/2}
 }
 function corners(f){
   const c=Math.cos(rad(f.a)),s=Math.sin(rad(f.a))
   return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[f.x+(x*c*f.w-y*s*f.d)/2,f.y+(x*s*f.w+y*c*f.d)/2])
 }
 function overlap(a,b){
   if(a.shape||b.shape)return G.overlap(G.footprint(a),G.footprint(b))
   const vx=b.x-a.x,vy=b.y-a.y
   const c=Math.abs(Math.cos(rad(a.a-b.a))),s=Math.abs(Math.sin(rad(a.a-b.a)))
   for(const [u,v] of [[a,b],[b,a]]){
     const r=rad(u.a),x=Math.cos(r),y=Math.sin(r)
     if(Math.abs(vx*x+vy*y)*2>=u.w+c*v.w+s*v.d-.01||Math.abs(vy*x-vx*y)*2>=u.d+s*v.w+c*v.d-.01)return false
   }
   return true
 }
 function contains(f,x,y){
   if(f.shape)return G.inside(G.footprint(f),[x,y])
   const a=rad(f.a),c=Math.cos(a),s=Math.sin(a),dx=x-f.x,dy=y-f.y
   return Math.abs(c*dx+s*dy)<=f.w/2+.01&&Math.abs(c*dy-s*dx)<=f.d/2+.01
 }
 function onLanding(h,f){
   return !!h.stairs?.some(s=>!s.draft&&overlap(f,S.landing(s)))
 }
 function safe(h,f){return safeFloor(h,f)&&!onLanding(h,f)}
 function safeFloor(h,f){
   if(h.layout){
     const data=cache(h),points=G.footprint(f)
     const zone=data.zones.find(z=>G.encloses(z,points))
     if(!zone){
       if(!data.regions||data.exterior.some(w=>overlap(w,f)))return false
       // A footprint may straddle a flush, zero-width join. Check the
       // entire union so an uncovered notch or a gap still blocks it.
       const b=G.bounds(points)
       const regions=data.regions.filter(({box:a})=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t)
       if(regions.length<2||!points.every(p=>regions.some(r=>G.inside(r.points,p))))return false
       if(G.indoorArea([...regions,{points,allowOverlap:true}])-G.indoorArea(regions)>1e-4)return false
     }
     if(h.layout.yards.some(y=>zone===y.points)&&data.exterior.some(w=>overlap(w,f)))return false
     return !data.walls.some(w=>overlap(w,f))
   }
   if(f.shape)return G.footprint(f).every(([x,y])=>x>=-1e-5&&y>=-1e-5&&x<=h.w+1e-5&&y<=h.d+1e-5)&&!walls(h).some(r=>overlap(f,r))
   const b=bounds(f)
   return f.x-b.x>=-.01&&f.y-b.y>=-.01&&f.x+b.x<=h.w+.01&&f.y+b.y<=h.d+.01&&!walls(h).some(r=>overlap(f,r))
 }
 function inSwing(o,f){
   return f.shape?G.triangles(G.footprint(f)).some(p=>intersectsSweep(o,p)):intersectsSweep(o,corners(f))
 }
 function intersectsSweep(o,points){
   // Clip the footprint to the door quadrant, then test its distance from the hinge.
   const {x,y,dx,dy,ux,uy}=o.dx===undefined?door(o):o
   let poly=points.map(([px,py])=>[(px-x)*dx+(py-y)*dy,(px-x)*ux+(py-y)*uy])
   for(let k=0;k<2;k++){
     const out=[]
     poly.forEach((p,i)=>{
       const q=poly[(i+1)%poly.length]
       if(p[k]>0)out.push(p)
       if((p[k]>0)!==(q[k]>0)){
         const t=p[k]/(p[k]-q[k])
         out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
       }
     })
     poly=out
   }
   return poly.some(([a,b],i)=>{
     const [c,d]=poly[(i+1)%poly.length],u=c-a,v=d-b
     const t=clamp(-(a*u+b*v)/(u*u+v*v||1),0,1)
     return Math.hypot(a+u*t,b+v*t)<o.size-.01
   })
 }
 function problems(h,items){
   let result=[]
   items.forEach((f,i)=>{
     if(!safe(h,f))result.push({f,text:onLanding(h,f)?'占用楼梯出入口':'超出房间或碰到墙体'})
     if(!lib[f.type].flat&&sweeps(h).some(o=>inSwing(o,f)))result.push({f,text:'影响开门'})
     for(let j=0;j<i;j++){
       const p=items[j]
       if(!G.canOverlap(p,f)&&overlap(p,f))result.push({f,p,text:'家具重叠'})
     }
   })
   return result
 }
 function roomOf(h,f){
   if(h.layout){
     const p=G.footprint(f)[0],top=G.spaceLayers(h.layout).reverse().find(r=>G.inside(G.pointsOf(r),p))
     if(top&&top!==h.layout)return top.name
     if(h.layout.blocks)return '室内'
     if(!h.rooms.length)return '室内'
   }
   return h.rooms.find(r=>f.x>=r.x&&f.x<=r.x+r.w&&f.y>=r.y&&f.y<=r.y+r.d)?.name||'过道'}
 function emptySpot(h,items,f,point){
   const r=G.bounds(G.footprint({...f,x:0,y:0}))
   if(r.w>h.w+.01||r.d>h.d+.01)return false
   const ok=()=>safe(h,f)&&(lib[f.type].flat||!sweeps(h).some(o=>inSwing(o,f)))&&
     !items.some(o=>!G.canOverlap(o,f)&&overlap(o,f))
   if(ok())return true
   let best=null,min=Infinity
   const focus={...point}
   const step=Math.max(5,Math.floor(Math.sqrt(h.w*h.d/18000)))
   for(let x=-r.l;x<=h.w-r.r+.01;x+=step)for(let y=-r.t;y<=h.d-r.b+.01;y+=step){
     let r=(x-focus.x)**2+(y-focus.y)**2
     if(r>=min)continue
     f.x=x;f.y=y
     if(ok()){min=r;best={x,y}}
   }
   if(best)Object.assign(f,best)
   return !!best
 }
function validate(h){
 const number=(v,n=1,m=3000)=>Number.isFinite(v)&&v>=n&&v<=m
 const label=n=>typeof n==='string'&&n.trim()&&n.length<=60
 const check=ok=>{if(!ok)throw Error('invalid')}
 check(label(h.name)&&number(h.w,20,20000)&&number(h.d,20,20000)&&Array.isArray(h.openings)&&Array.isArray(h.rooms)&&Array.isArray(h.plans)&&h.plans.length>0)
 if(h.layout){
   check(!G.check(h.layout))
   if(h.layout.blocks)h.rooms=R.blockInfo(h.layout)
   const b=G.bounds(G.allPoints(h.layout))
   check(Math.abs(b.w-h.w)<.01&&Math.abs(b.d-h.d)<.01&&Math.abs(b.l)<.01&&Math.abs(b.t)<.01)
   check(h.rooms.length<=128&&h.rooms.every(r=>label(r.name)&&number(r.w,1,20000)&&number(r.d,1,20000)&&number(r.x,0,20000)&&number(r.y,0,20000)&&(!r.label||Array.isArray(r.label)&&r.label.length===2&&r.label.every(Number.isFinite))))
 }else if(h.demo){
   const sample=demo()
   check(!h.dividers)
   check(['w','d','rooms','openings'].every(k=>JSON.stringify(h[k])===JSON.stringify(sample[k])))
 }else{
   check(h.rooms.length===1&&h.rooms[0].w===h.w&&h.rooms[0].d===h.d)
   for(const o of h.openings)check(['t','b','l','r'].includes(o.side)&&['w','d'].includes(o.kind)&&number(o.start,0)&&number(o.size,20)&&o.start+o.size<=(horizontal(o)?h.w:h.d))
   check(!structureError(h.w,h.d,h.openings,h.dividers))
   h=Object.assign(h,custom(h.name,h.w,h.d,h.openings,h.dividers),{plans:h.plans,baseline:h.baseline,active:h.active})
 }
 check(Number.isInteger(h.active)&&h.plans[h.active]&&h.plans.length<=200)
 for(const p of [...h.plans,{items:h.baseline,name:'初始'}]){
   check(label(p.name)&&Array.isArray(p.items)&&p.items.length<=1500&&G.validStacks(p.items))
   const ids=new Set()
   for(const f of p.items){
     if(f.height!==undefined)check(number(f.height,1,1000))
     if(f.shape)check(G.valid(f.shape,1e-7)&&f.shape.every(p=>p.every(v=>v>=0&&v<=1))&&/^[0-9a-f]{6}$/i.test(f.color)&&number(f.height,1,1000))
     check(typeof f.type==="string"&&Object.hasOwn(lib,f.type)&&label(f.name)&&typeof f.id==='string'&&/^[a-z0-9]+$/.test(f.id)&&!ids.has(f.id)&&number(f.x,-25000,25000)&&number(f.y,-25000,25000)&&number(f.w,1,5000)&&number(f.d,1,5000)&&number(f.a,0,360)&&(f.stored||safe(h,f)))

     ids.add(f.id)
   }
 }
 migrateLayers(h)
 h.id=uid();return h
}
 return {furnitureLayers,editStructure,stairInspector,placeStair,blankCopy,onLanding,safeFloor,layoutOf,applyLayout,openings,sweeps,houseProject,projectList,removeProject,restoreProject,purgeProjects,liveTrash,expiresAt,readProject,villa,validate,angle,uid,clone,clamp,rad,area,item,demo,custom,structureError,rect,horizontal,door,walls,bounds,corners,overlap,contains,safe,inSwing,problems,roomOf,emptySpot}
})
if(typeof module!=='undefined')module.exports=Plan
