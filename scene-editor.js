/* 3D is a second view of the current project. Structural edits stay in a
   local draft until the existing plan and stair validators accept them. */
const SceneEditor=(()=>{
 let visible=new Set(),project=null,order=null,g=null,sel=null,steps=[],future=[],handles=[],gap=330,confirm='',frame=null
 let placing=null,anchor=null,nextLevel=null,locating=null,stairIssue=null
 const editing=()=>!!g
 const placementHelp=()=>locating?'点击「'+project.levels[locating.floor].levelName+'」地面设置'+(locating.upper?'上端':'下端'):placing==='wall'?(anchor?'点击隔墙终点':'点击隔墙起点'):placing?'点击墙面放置'+(placing==='door'?'门':'窗'):''
 const active=()=>project.level
 const multi=()=>visible.size>1
 const panel=()=>$('#scene-panel')
 const stair=()=>sel?.kind==='stairs'?g.stairs[sel.i]:null
 const region=()=>sel&&Marquee.space(g,sel)
 const button=(a,label,ic='',title=label)=>'<button type="button" data-act="scene-'+a+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+(ic?icon(ic):'')+label+'</button>'
 function init(){
   if(project!==Project()){
     project=Project();visible=new Set([active()]);gap=330
   }
   visible=new Set([...visible].filter(i=>project.levels[i]))
   if(!multi())visible.clear()
   visible.add(active());frame=null
   Spatial.reset(multi())
 }
 function reset(){
   frame=null;zoom=1;pan={x:0,y:0};Spatial.reset(multi());requestDraw()
 }
 function reveal(list){
   const az=Spatial.az
   visible=new Set([active(),...list]);reset();Spatial.az=az;sync()
 }
 function scene(){
   const p=project,i=active()
   const levels=(locating?[locating.floor]:[...visible]).sort((a,b)=>a-b).map(j=>{
     const owner=p.levels[j],origin=Stairs.origin(owner)
     const h=g&&j===i?{...owner,layout:{...g},rooms:g.blocks?Rooms.blockInfo(g):owner.rooms}:owner
     if(!frame&&g&&j===i)h.frameBounds=Geo.bounds([...Geo.allPoints(g),...g.stairs.flatMap(s=>Stairs.parts(s).flat())])
     const list=owner.plans[owner.active].items.filter(o=>!o.stored)
     if(ghost&&j===i)list.push(ghost)
     return {i:j,h,owner,items:list,origin}
   })
   let index=0
   let links=(g?Stairs.replace(p,i,g.stairs):p.stairs||[]).map(s=>Stairs.touches(s,i)?{...s,owner:i,index:index++}:s)
   if(locating)links=links.filter(o=>o.index!==sel.i)
   frame??=Projection.frame(levels,gap)
   return {levels,links,gap,frame}
 }
 function sync(){
   document.body.classList.toggle('in-scene',preview)
   document.body.classList.toggle('scene-draft',!!g)
   document.body.classList.toggle('scene-locating',!!locating)
   const bar=$('.scene-bar'),hint=$('.scene-hint')
   panel().hidden=!g
   bar.hidden=hint.hidden=!preview
   if(!preview)return
   const count=(g||H()).stairs?.filter(s=>s.draft).length||0
   const html=locating?button('stop','退出定位','close'):button('floors',multi()?'已显示 '+visible.size+' 层':'楼层显示','layers','选择显示楼层')+
     button('stairs','楼梯'+(count?' · '+count:''),'stairs','楼梯与连接')+
     '<i class="divider"></i>'+button('left','','undo','向左旋转 30°')+button('right','','redo','向右旋转 30°')+
     button('top','','plan','俯视当前场景')+button('fit','','cube','恢复立体视角')+
     '<i class="divider"></i>'+button('undo','','undo','撤销')+button('redo','','redo','重做')
   if(bar.dataset.content!==html){bar.dataset.content=html;bar.innerHTML=html}
   if(!locating){
     btn('scene-undo').disabled=!(g?steps:undo).length
     btn('scene-redo').disabled=!(g?future:redo).length
   }
   btn('house').innerHTML=g?icon('lock')+'完成并锁定':icon(H().locked?'lock':'edit')+(H().locked?'解锁编辑':'编辑户型')
   btn('house').title=g?'保存并锁定户型':'进入 3D 户型编辑'
   hint.textContent=locating?placementHelp()+' · Esc 退出定位':'当前 · '+(active()+1)+'F '+H().levelName+'　'+(placing?placementHelp()+' · Esc 退出':g?'拖动结构或控制点':'拖动家具')+'　空白处或右键旋转　空格拖动平移'
   three.style.cursor=space?'grab':placing?'crosshair':'default'
 }
 function floorMenu(el,focus=active()){
   const levels=project.levels,n=levels.length
   const entries=levels.map((h,i)=>{
     const name=esc(h.levelName),current=i===active(),shown=visible.has(i)
     const arrow=(dir,label,disabled)=>{
       const title='将「'+name+'」'+label+'一层'
       return '<button data-act="scene-'+dir+'" data-value="'+i+'" title="'+title+'" aria-label="'+title+'" '+(disabled?'disabled':'')+'>'+icon(dir)+'</button>'
     }
     return '<div class="scene-level'+(current?' current':'')+'">'+
       '<button data-act="scene-show" data-value="'+i+'" role="checkbox" aria-checked="'+shown+'" aria-label="显示'+name+'" title="'+(i+1)+'F · '+name+(current?'（当前层始终显示）':'')+'" '+(current?'disabled':'')+'>'+
       '<i>'+(shown?icon('check'):'')+'</i><b>'+(i+1)+'F</b><span class="ellipsis">'+name+'</span></button>'+
       (current?'<small>当前</small>':g?'<span></span>':'<button data-act="scene-active" data-value="'+i+'" title="设「'+name+'」为当前层">设为当前</button>')+
       (n>1?'<div class="floor-arrows">'+arrow('up','上移',i===n-1)+arrow('down','下移',i===0)+'</div>':'')+'</div>'
   }).reverse().join('')
   pop(el,'<div class="floor-popover"><div class="floor-head"><strong>楼层显示</strong><span>已显示 '+visible.size+' / '+n+' 层</span></div>'+
     '<div class="floor-modes"><button data-act="scene-one" aria-pressed="'+!multi()+'">仅当前层</button>'+
     '<button data-act="scene-all" aria-pressed="'+(multi()&&visible.size===n)+'">显示全部</button></div>'+
     (n>1?'<div class="floor-head"><b>楼层顺序</b><span>用箭头调整实际楼层</span></div>':'')+
     '<div class="floor-list">'+entries+'</div>'+
     '<label class="gap-control">展示间距 <output>'+gap+' cm</output><input type="range" min="240" max="900" step="10" value="'+gap+'" aria-label="楼层展示间距"></label></div>')
   if(menu.hidden)return
   menu.querySelector('[data-act=scene-show][data-value="'+focus+'"]').scrollIntoView({block:'nearest'})
   menu.querySelector('input').oninput=e=>{
     gap=+e.target.value;frame=null;menu.querySelector('output').textContent=gap+' cm';requestDraw()
   }
 }
 // Keep the saved project unchanged while editing. Each draft history
 // snapshot uses indices into that same original list of floors.
 const originalOrder=()=>Project().levels.map((_,i)=>i)
 function setOrder(next){
   const previous=order||originalOrder(),indices=next||originalOrder()
   const positions=previous.map(id=>indices.indexOf(id))
   project=next?Stairs.reorder(Project(),next):Project()
   order=next
   visible=new Set([...visible].map(i=>positions[i]))
   if(g&&nextLevel!=null)nextLevel=positions[nextLevel]
   frame=null;handles=[]
   return positions
 }
 function removeLevel(p){
   const removed=p.level
   Stairs.removeLevel(p,removed)
   if(p===project){
     visible=new Set([...visible].filter(i=>i!==removed).map(i=>i>removed?i-1:i))
     visible.add(active());frame=null
   }
 }
 function swapLevels(low,replay=false){
   const next=[...(order||originalOrder())],high=low+1
   if(!Number.isInteger(low)||low<0||high>=next.length)return
   const old=g&&state(),from=active()
   ;[next[low],next[high]]=[next[high],next[low]]
   const positions=setOrder(next)
   if(g){
     for(const s of g.stairs)if(!s.draft){
       Stairs.connect(s,active(),positions[Stairs.destination(s,from)])
     }
     record(old)
   }else{
     data.homes[data.current]=project;order=null
     if(!replay)remember({swap:low})
     save();refresh()
   }
 }
 function state(){return {g:clone(g),sel:sel&&{...sel},order}}
 function report(message=''){
   const el=panel().querySelector('.scene-message')
   if(el)el.textContent=message
 }
 function record(old,keepFields=false){
   if(order!==old.order||JSON.stringify(g)!==JSON.stringify(old.g)){
     steps.push(old);if(steps.length>60)steps.shift()
     future=[];confirm=''
   }
   inspector(keepFields);sync();requestDraw()
 }
 function update(fn,keepFields=false){const old=state();fn();record(old,keepFields)}
 function historyMove(redoing){
   if(!g){if(redoing)step(redo,undo);else step(undo,redo);return}
   const from=redoing?future:steps,to=redoing?steps:future
   if(!from.length)return
   stopLocating()
   placing=anchor=null
   to.push(state())
   const snapshot=from.pop()
   if(snapshot.order!==order)setOrder(snapshot.order)
   ;({g,sel}=snapshot);confirm=''
   seeStair();inspector();sync();requestDraw()
 }
 function seeStair(){
   const s=stair(),other=s&&Stairs.destination(s,active())
   if(other!=null&&!visible.has(other))reveal([...visible,other])
 }
 function begin(stairs=false,index){
   stopLocating()
   placing=anchor=null
   if(!g){
     g=Plan.layoutOf(H());g.stairs=clone(H().stairs||[])
     nextLevel=Stairs.suggestedTarget(project,visible)
     sel=null;steps=[];future=[];confirm='';showSelection([]);side(false)
   }
   if(stairs){
     if(!stair()&&!region()){
       const n=index??g.stairs.findIndex(s=>s.draft)
       sel=g.stairs.length?{kind:'stairs',i:Math.max(0,n)}:null
     }
     seeStair()
   }
   sync();inspector();requestDraw()
   if(stairs)panel().scrollTop=0
 }
 function end(saveIt){
   if(locating&&saveIt){report('请点选入口位置，或退出定位后保存。');return}
   stopLocating()
   if(saveIt){
     const invalid=panel().querySelector('input:invalid')
     if(invalid){invalid.reportValidity();return}
     let candidate
     try{candidate=Plan.editStructure(project,g)}catch(e){report(e.message);notify(e.message);return}
     const {floor,count,changed}=candidate
     if((changed.length||count)&&confirm!==JSON.stringify(g)){
       confirm=JSON.stringify(g)
       const msg=(changed.length?'楼梯将同步到已锁定的「'+changed.join('、')+'」。':'')+(count?count+' 件家具超界或占用入口，将暂存。':'')+'请点「确认并锁定」保存。'
       const saveButton=btn('scene-save')
       saveButton.innerHTML=icon('lock')+'确认并锁定'
       saveButton.title='确认同步楼梯和暂存受影响的家具'
       saveButton.setAttribute('aria-label','确认并锁定')
       report(msg);notify(msg);return
     }
     floor.locked=true;project=data.homes[data.current]=candidate.project
     const linked=stair()&&!stair().draft
     undo=[];redo=[];save();notify(linked?'楼梯连接已保存，户型已锁定':'户型已锁定，可以在 3D 中调整家具')
   }
   if(!saveIt&&order)setOrder(null)
   order=null;g=null;sel=null;placing=anchor=null;steps=[];future=[];handles=[];frame=null
   refresh()
 }
 function refs(){
   const rooms=Marquee.contours(g).map(ref=>({ref,name:spaceName(ref)}))
   const group=(list,kind,name)=>list.map((o,i)=>({ref:{kind,i},name:name(o)+' '+(i+1)}))
   return [...g.stairs.map((s,i)=>({ref:{kind:'stairs',i},name:s.draft?'待连接楼梯 '+(i+1):'楼梯 '+(i+1)+' · 至 '+project.levels[Stairs.destination(s,active())].levelName})),...rooms,
     ...group(g.walls,'wall',()=>'隔墙'),...group(g.openings,'opening',o=>o.kind==='w'?'窗':'门')]
 }
 const input=(k,title,v,min=-20000,max=20000)=>'<label>'+title+'<input type="number" required data-value3d="'+k+'" value="'+Geo.round(v)+'" min="'+min+'" max="'+max+'" step="any"></label>'
 const row=(...fields)=>'<div class="scene-fields">'+fields.join('')+'</div>'
 function spaceName(ref){
   const o=Marquee.space(g,ref)
   if(o===g)return '房屋轮廓'
   const spaces=ref.kind==='yard'?g.yards:g.blocks
   const name=o.name||'未命名'
   const suffix=spaces.filter(r=>r.name===o.name).length>1?' #'+(ref.i+1):''
   return (ref.kind==='yard'?'院落 · ':/楼梯|梯间/.test(name)?'房间 · ':'')+name+suffix
 }
 const destinations=()=>project.levels.map((h,i)=>[i,h.levelName]).filter(([i])=>i!==active())
 function roomChoices(){
   return Marquee.contours(g).map((ref,i)=>{
     const b=Geo.bounds(Geo.pointsOf(Marquee.space(g,ref)))
     return [i,spaceName(ref)+' · '+Geo.round(b.w)+' × '+Geo.round(b.d)]
   })
 }
 function roomIndex(){
   const i=Marquee.contours(g).findIndex(ref=>Marquee.space(g,ref)===region())
   return i>=0?i:Stairs.suggestedRoom(g)
 }
 function insertFields(){
   const levels=destinations()
   const names=levels.length?levels:[[-1,'仅本层 · 暂无其他楼层']]
   return '<div class="stair-add"><b>'+icon('stairs')+'添加楼梯</b>'+
     '<label>放入房间<select data-value3d="roomChoice">'+options(roomChoices(),roomIndex())+'</select></label>'+
     '<label>连接楼层<select data-value3d="nextLevel" '+(levels.length?'':'disabled')+'>'+options(names,nextLevel??-1)+'</select></label>'+
     '<div class="scene-actions">'+Object.entries(Stairs.templates).map(([k,[label]])=>button('new-'+k,label)).join('')+'</div>'+
     '<p>'+(levels.length?'选一种梯型即可放入房间并连接两层。':'先放入本层预览。通过楼层菜单添加其他楼层后可连接。')+'</p></div>'
 }
 function stairFields(s){
   const target=Stairs.destination(s,active()),levels=destinations()
   const other=Stairs.suggestedTarget(project,visible)
   const duplicated=Stairs.duplicates(g.stairs,sel.i)
   const pending=g.stairs.filter(o=>o.draft).length
   const text=s.draft?levels.length?'仅本层预览 · '+pending+' 部待连接':'仅本层预览 · 请先从楼层菜单添加其他楼层':
     project.levels[Math.min(active(),target)].levelName+' → '+project.levels[Math.max(active(),target)].levelName
   let html='<div class="stair-state '+(s.draft?'pending':'')+'">'+icon(s.draft?'stairs':'check')+'<span>'+esc(text)+'</span>'+button('another','另加','plus','另加一部楼梯')+'</div>'
   if(s.draft&&levels.length)html+='<div class="scene-actions"><button type="button" data-act="scene-connect" data-value="'+other+'">'+icon('stairs')+'<span class="ellipsis">连接到 '+esc(project.levels[other].levelName)+'</span></button></div>'
   if(levels.length)html+='<label>连接楼层<select data-value3d="target">'+options([[-1,'待连接 · 仅本层形状'],...levels],target??-1)+'</select></label>'
   html+='<label>移入房间<select data-value3d="relocate">'+options([[-1,'选择房间，按空间调整尺寸'],...roomChoices()],-1)+'</select></label>'
   if(duplicated.length)html+='<div class="scene-actions">'+button('dedupe','清理 '+duplicated.length+' 部重复草稿','delete')+'</div>'
   if(!s.draft)html+='<div class="scene-actions">'+button('locate-low','定位下端','pointer')+button('locate-high','定位上端','pointer')+'</div>'
   return html+'<p>拖动梯段整体移动，拖圆点单独调整两端。</p>'
 }
 function inspector(keepFields=false){
   if(!g)return
   const list=refs(),r=region(),s=stair()
   const idx=sel?list.findIndex(o=>Marquee.key(o.ref)===Marquee.key(sel)):-1
   const title=locating?(locating.upper?'定位上端':'定位下端'):'编辑户型'
   let body='<div class="scene-title"><b>'+title+'</b><span class="ellipsis">'+esc(project.levels[locating?.floor??active()].levelName)+'</span></div>'+
     '<label>选择结构<select data-value3d="object">'+options([[-1,'选择画面中的结构'],...list.map((o,i)=>[i,o.name])],idx)+'</select></label>'
   if(!placing&&!s&&(!sel||r))body+=insertFields()
   if(placing){
     body+='<div class="stair-info">'+esc(placementHelp())+'。按 Esc 退出。</div><div class="scene-actions">'+button('stop',locating?'取消定位':'退出放置')+'</div>'
   }else if(s){
     body+=stairFields(s)
     body+=row(input('width','梯宽 cm',s.width,10,2000),input('angle','方向 °',Stairs.direction(s),-36000,36000))
     body+=row(input('lowerDepth','下平台深 cm',s.lowerDepth,10,2000),input('upperDepth','上平台深 cm',s.upperDepth,10,2000))
     for(const [j,v] of s.points.entries()){
       const label=j===0?'下端':j===s.points.length-1?'上端':'转角 '+j
       const p=pointLocal(s,j)
       body+=row(input('px'+j,label+' X',p[0],-100000,100000),input('py'+j,label+' Y',p[1],-100000,100000))
     }
     body+='<div class="scene-actions">'+button('turn','转 90°','rotate')+button('reverse','调换两端')+button('remove','删除')+'</div>'
   }else if(r){
     const b=Geo.bounds(Geo.pointsOf(r))
     if(r!==g)body+='<label>名称<input maxlength="24" data-value3d="name" value="'+esc(r.name)+'"></label>'
     body+=row(input('x','左上 X',b.l),input('y','左上 Y',b.t))+row(input('w','宽度 cm',b.w,20),input('d','进深 cm',b.d,20))
     body+='<p>面积 '+(Math.abs(Geo.area(Geo.pointsOf(r)))/10000).toFixed(2)+' m²</p>'
     if(r.sides)body+='<p>四面墙厚 · cm　填 0 可去掉墙体</p>'+row(...['上','右','下','左'].map((t,i)=>input('side'+i,t,r.sides[i],0,150)))
     body+=layerControls(Geo.spaceLayers(g),[r],true)
     if(r.sides)body+='<div class="scene-actions">'+button('turn','转 90°','rotate')+(g.blocks.length>1?button('remove','删除房间'):'')+'</div>'
     if(sel.kind==='yard')body+='<div class="scene-actions">'+button('remove','删除院落')+'</div>'
     body+='<p>拖动地面移动区域，拖动白色角点改变轮廓。</p>'
   }else if(sel?.kind==='wall'){
     const w=g.walls[sel.i]
     body+=input('thick','隔墙厚度 cm',w.thick,0,150)+row(input('ax','起点 X',w.a[0]),input('ay','起点 Y',w.a[1]))+
       row(input('bx','终点 X',w.b[0]),input('by','终点 Y',w.b[1]))
     body+='<div class="scene-actions">'+button('remove','删除隔墙')+'</div>'
   }else if(sel?.kind==='opening'){
     const o=g.openings[sel.i]
     body+='<label>门窗类型<select data-value3d="kind">'+options([['d','单开门'],['double','双开门'],['sliding','推拉门'],['gap','开放门洞'],['w','窗']],o.kind)+'</select></label>'
     body+=row(input('size','宽度 cm',o.size,5),input('height','高度 cm',o.height||(o.kind==='w'?150:210),5,1000))+input('start','距墙起点 cm',o.start,0)
     body+='<div class="scene-actions">'+(o.kind==='d'?button('flip','换轴侧'):'')+(['d','double'].includes(o.kind)?button('swing','换开向'):'')+button('remove','删除')+'</div>'
   }else body+='<p>选择房间、楼梯、院落或隔墙进行调整。按住右键拖动可旋转视角。</p>'
   if(!placing&&sel&&!r&&!s)body+='<div class="scene-actions">'+button('another','添加楼梯','plus')+'</div>'
   if(!locating){
     body+='<hr><div class="scene-actions">'+button('room',g.blocks?'插入房间':'改用房间拼接','plus')+button('yard','添加院落','plus')+'</div>'
     body+='<div class="scene-actions">'+button('wall','隔墙')+button('door','门')+button('window','窗')+'</div>'
     body+=input('defaultWall','新建墙厚 cm',g.defaultWall??12,0,150)
   }
   body=body.replaceAll('data-do="','data-act="scene-')
   const el=panel(),tag=placing||sel&&Marquee.key(sel)||'none'
   const scroll=el.dataset.selection===tag?el.scrollTop:0
   el.dataset.selection=tag
   // Keep focused inputs and the next click target alive during a blur.
   if(keepFields){
     const temp=document.createElement('div')
     temp.innerHTML=body
     for(const next of temp.querySelectorAll('input')){
       const prev=el.querySelector('[data-value3d="'+next.dataset.value3d+'"]')
       if(prev)prev.value=next.value
     }
     for(const next of temp.querySelectorAll('select')){
       const prev=el.querySelector('[data-value3d="'+next.dataset.value3d+'"]')
       if(prev)prev.innerHTML=next.innerHTML
     }
     if(!confirm){
       const saveButton=btn('scene-save')
       saveButton.innerHTML=icon('lock')+'完成并锁定'
       saveButton.title='完成并锁定'
       saveButton.setAttribute('aria-label','完成并锁定')
     }
     const descriptions=temp.querySelectorAll('p')
     el.querySelectorAll('p').forEach((p,i)=>p.textContent=descriptions[i].textContent)
     report()
   }else el.innerHTML='<div class="scene-scroll">'+body+'</div><div class="scene-bottom"><div class="scene-message" role="status"></div><div class="scene-actions">'+button('cancel','取消')+button('save','完成并锁定','lock')+'</div></div>'
   el.scrollTop=scroll
   const firstError=Geo.check(g)||g.stairs.map(Stairs.check).find(Boolean)
   stairIssue=s&&!s.draft&&!firstError?Plan.stairInspector(project,g,sel.i,s.target)(s):null
   if(!locating)report(firstError||stairIssue?.message)
   const badge=el.querySelector('.stair-state')
   if(badge){
     const invalid=!!firstError||stairIssue?.rank<2
     badge.classList.toggle('invalid',invalid)
     badge.firstElementChild.outerHTML=icon(invalid?'warning':s.draft?'stairs':'check')
   }
 }
 function pointFloor(s,j){
   return !s.draft&&(s.upper&&j===0||!s.upper&&j===s.points.length-1)?Stairs.destination(s,active()):active()
 }
 function pointLocal(s,j){
   const dest=project.levels[pointFloor(s,j)]
   return Geo.add(s.points[j],Geo.sub(Stairs.origin(H()),Stairs.origin(dest)))
 }
 // Isolate just the endpoint floor while choosing a landing, then
 // restore the exact camera and the user's floor selection.
 function locate(upper){
   const s=stair(),node=upper?s.points.length-1:0
   locating={upper,node,floor:pointFloor(s,node),az:Spatial.az,elev:Spatial.elev,zoom,pan,frame}
   placing='landing';handles=[];frame=null;zoom=1;pan={x:0,y:0}
   Spatial.az=0;Spatial.elev=Math.PI/2
   inspector();sync();requestDraw()
 }
 function stopLocating(){
   if(!locating)return
   ;({zoom,pan,frame}=locating)
   Spatial.az=locating.az;Spatial.elev=locating.elev
   placing=locating=null
 }
 function connect(target){
   update(()=>{
     Stairs.connect(stair(),active(),target)
     if(target!=null){
       nextLevel=target
       reveal([target])
     }
   })
 }
 function insertStairs(key){
   const ref=Marquee.contours(g)[roomIndex()]
   const s=Plan.placeStair(project,g,Marquee.space(g,ref),nextLevel,key)
   update(()=>{
     sel={kind:'stairs',i:g.stairs.push(s)-1}
     if(!s.draft)reveal([s.target])
     else reset()
   })
 }
 function editValue(el){
   if(!g||!el.dataset.value3d)return
   if(!el.value.trim()||!el.checkValidity()){el.reportValidity();return}
   const key=el.dataset.value3d,n=+el.value,s=stair(),r=region()
   if(key==='nextLevel'){nextLevel=n;return}
   if(key==='roomChoice'){
     sel=Marquee.contours(g)[n];inspector();requestDraw();return
   }
   if(key==='relocate'){
     if(n>=0)update(()=>{
       const room=Marquee.space(g,Marquee.contours(g)[n])
       g.stairs[sel.i]=Plan.placeStair(project,g,room,Stairs.destination(s,active()),s,sel.i)
       reset()
     })
     return
   }
   if(key==='target'){connect(n<0?null:n);return}
   if(key==='object'){
     stopLocating()
     placing=anchor=null
     sel=refs()[n]?.ref||null;seeStair();inspector();sync();requestDraw();return
   }
   update(()=>{
     const old=clone(g)
     if(key==='defaultWall'){g.defaultWall=n;return}
     if(s){
       if(key==='angle')Stairs.rotate(s,n-Stairs.direction(s))
       else if(key.startsWith('p')){
         const j=+key.slice(2),axis=key[1]==='x'?0:1
         s.points[j][axis]+=n-pointLocal(s,j)[axis]
       }else s[key]=n
     }else if(r){
       const b=Geo.bounds(Geo.pointsOf(r))
       if(key==='name')r.name=el.value.trim()
       if(key==='x'||key==='y')Marquee.move(g,[sel],key==='x'?[n-b.l,0]:[0,n-b.t])
       if(key==='w'||key==='d'){
         const x=key==='w'?n/b.w:1,y=key==='d'?n/b.d:1
         const resize=([u,v])=>[b.l+(u-b.l)*x,b.t+(v-b.t)*y]
         if(r===g){
           g.outline=g.outline.map(resize)
           for(const w of g.walls){w.a=resize(w.a);w.b=resize(w.b)}
         }else r.points=r.points.map(resize)
         if(r.sides){Rooms.follow(g,old,sel.i);Rooms.carry(g,old)}
         for(const o of g.openings)Rooms.limitOpening(g,o)
       }
       if(key.startsWith('side')){
         const i=+key.at(-1)
         r.sides[i]=n;Rooms.follow(g,old,sel.i,i);Rooms.carry(g,old)
       }
     }else if(sel?.kind==='wall'){
       const w=g.walls[sel.i]
       if(key==='thick')w.thick=n
       else w[key[0]][key[1]==='x'?0:1]=n
       for(const o of g.openings)Rooms.limitOpening(g,o)
     }else if(sel?.kind==='opening'){
       const o=g.openings[sel.i];o[key]=key==='kind'?el.value:n;Rooms.limitOpening(g,o,key==='size')
     }
   },el.tagName==='INPUT')
 }
 function action(a,el,v){
   if(a==='floors'){floorMenu(el);return}
   closeMenu()
   if(a==='up'||a==='down'){
     const dest=+v+(a==='up'?1:-1)
     if(!project.levels[dest])return
     swapLevels(Math.min(+v,dest))
     floorMenu(btn('scene-floors'),dest)
     return
   }
   if(a==='one')reveal([])
   if(a==='all')reveal(project.levels.map((_,i)=>i))
   if(a==='show'&&+v!==active()){
     if(visible.has(+v))visible.delete(+v);else visible.add(+v)
     reveal(visible);floorMenu(btn('scene-floors'),+v)
   }
   if(a==='active'&&!g){
     project.level=+v;visible.add(+v);save();refresh(true)
   }
   if(a==='fit')reset()
   if(a==='left'||a==='right'){Spatial.az+=(a==='left'?1:-1)*Math.PI/6;requestDraw()}
   if(a==='top'){Spatial.az=0;Spatial.elev=Math.PI/2;requestDraw()}
   if(a==='stairs'){begin(true);return}
   if(a==='undo'||a==='redo'){historyMove(a==='redo');return}
   if(['one','all','show','fit','left','right','top'].includes(a))return
   if(!g)return
   if(a==='save'||a==='cancel'){end(a==='save');return}
   if(a==='stop'&&locating){stopLocating();inspector();sync();requestDraw();return}
   if(a==='another'){deselect();panel().scrollTop=0;return}
   if(a==='connect'){connect(+v);return}
   if(a==='locate-high'||a==='locate-low'){locate(a==='locate-high');return}
   if(a==='dedupe'){
     const drop=Stairs.duplicates(g.stairs,sel.i)
     update(()=>{
       const keep=stair()
       g.stairs=g.stairs.filter((s,i)=>!drop.includes(i))
       sel={kind:'stairs',i:g.stairs.indexOf(keep)}
     })
     notify('已移除 '+drop.length+' 部重复草稿，可撤销')
     return
   }
   if(['wall','door','window','stop'].includes(a)){
     placing=a==='stop'?null:a;anchor=null;sel=null
     inspector();sync();requestDraw();return
   }
   if(placing)deselect()
   if(a==='flip'||a==='swing')update(()=>{
     const o=g.openings[sel.i],k=a==='flip'?'flip':'reverse'
     o[k]=!o[k]
   })
   if(a.startsWith('new-')){insertStairs(a.slice(4));return}
   if(a==='turn'||a==='reverse')update(()=>{
     if(a==='reverse')Stairs.reverse(stair())
     else if(stair())Stairs.rotate(stair(),90)
     else Rooms.rotate(g,sel.i)
   })
   if(a==='remove')update(()=>{
     Rooms.removeStructure(g,sel)
     sel=null
   })
   if(a==='room'&&g.blocks){
     pop(el,'<p>插入房间</p>'+Object.entries(Rooms.templates).map(([key,[label]])=>entry('scene-insert',label,'plus',key)).join(''))
     return
   }
   if(a==='room'||a==='insert')update(()=>{
     if(!g.blocks){g=Rooms.convert(g);sel={kind:'room',i:0}}
     else if(g.blocks.length<128)sel={kind:'room',i:Rooms.add(g,sel?.kind==='room'?sel.i:0,v)}
     frame=null
   })
   if(a==='yard')update(()=>{
     const b=Geo.bounds(Geo.allPoints(g))
     g.yards.push({name:'院落 '+(g.yards.length+1),points:Geo.shape('rect',b.w,180).map(p=>Geo.add(p,[b.l,b.b]))})
     sel={kind:'yard',i:g.yards.length-1};frame=null
   })
   if(a==='overlap'||a.startsWith('layer-'))update(()=>{
     const r=region()
     if(a==='overlap')Geo.setOverlap([r],!Geo.allows(r))
     else Geo.reorder(Geo.spaceLayers(g),[r],a.slice(6))
   })
 }
 function overlay(ctx,v,dpi){
   ctx.save();ctx.setTransform(dpi,0,0,dpi,0,0)
   handles=[]
   const pos=(p,z=0)=>v.project(p,active(),z)
   const line=(points,closed=false,color='#e96327')=>{
     ctx.beginPath();for(const p of points)ctx.lineTo(p.x,p.y)
     if(closed)ctx.closePath()
     ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#ffffffcc';ctx.stroke()
     ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke()
   }
   const dot=(p,info,title='',col='#eb642b')=>{
     handles.push({...p,...info})
     ctx.beginPath();ctx.arc(p.x,p.y,title?7:5,0,Math.PI*2)
     ctx.fillStyle=title?col:'white';ctx.fill()
     ctx.strokeStyle=title?'white':col;ctx.lineWidth=2;ctx.stroke()
     if(title){
       ctx.font='600 12px "Microsoft YaHei"';ctx.textBaseline='middle';ctx.textAlign='center'
       const width=ctx.measureText(title).width+16
       ctx.beginPath();ctx.roundRect(p.x-width/2,p.y-35,width,22,6);ctx.fillStyle=col;ctx.fill()
       ctx.fillStyle='white';ctx.fillText(title,p.x,p.y-24)
     }
   }
   if(locating){
     const {floor,node,upper}=locating
     const landing=Stairs.landing(stair(),upper)
     const [x,y]=pointLocal(stair(),node)
     const xy=p=>v.project(p,floor,2)
     line(Geo.footprint({...landing,x,y}).map(xy),true,'#15796d')
     dot(xy([x,y]),{},upper?'上端':'下端',upper?'#d75e25':'#18766b')
     ctx.restore();return
   }
   if(g&&anchor)dot(pos(anchor),{},'起点')
   if(g&&sel){
     const s=stair(),r=region()
     if(s){
       const dest=Stairs.destination(s,active())
       const rise=s.draft?140:visible.has(dest)?Math.abs(dest-active())*gap:s.upper?0:140
       const total=Stairs.runs(s).map(o=>o.length),len=total.reduce((n,d)=>n+d,0)||1
       let d=0
       const path=s.points.map((p,j)=>{
         d+=total[j-1]||0
         return pos(p,4+rise*(d/len-(s.upper?1:0)))
       })
       line(path)
       for(const j of [0,path.length-1]){
         const z=4+rise*((j?1:0)-(s.upper?1:0))
         line(Geo.footprint(Stairs.landing(s,!!j)).map(p=>pos(p,z)),true,stairIssue?.upper===!!j?'#c43723':'#15796d')
       }
       path.forEach((p,j)=>{
         const label=j===0?'下端':j===path.length-1?'上端':''
         const floor=project.levels[pointFloor(s,j)]
         const title=label&&!s.draft?floor.levelName+' · '+label:label
         dot(p,{node:j},title,stairIssue?.upper===(j>0)?'#c43723':j===0?'#18766b':'#d75e25')
       })
     }else if(r){
       const path=Geo.pointsOf(r).map(p=>pos(p,2))
       line(path,true)
       path.forEach((p,j)=>dot(p,{node:j}))
     }else if(sel.kind==='wall'){
       const w=g.walls[sel.i],z=w.thick?66:2,points=[pos(w.a,z),pos(w.b,z)]
       line(points);points.forEach((p,j)=>dot(p,{node:j}))
     }else{
       const o=g.openings[sel.i],edge=Geo.pieces(g).find(e=>e.key===o.key)
       if(edge){
         const path=[0,1].map(j=>pos(edge.at(o.start+j*o.size,edge.role==='body'?-edge.thick/2:0),5))
         line(path);path.forEach((p,j)=>dot(p,{node:j}))
       }
     }
   }
   if(!g){
     const bad=new Set(issues.flatMap(e=>[e.f.id,e.p?.id]))
     for(const f of ghost?[ghost]:items()){
       const chosen=selectedIds().includes(f.id)||f===ghost
       if(!chosen&&!bad.has(f.id))continue
       const z=f.height||models[f.type].height||1
       line(Geo.footprint(f).map(p=>pos(p,z)),true,bad.has(f.id)?'#c73723':'#e96327')
       if(f===pick()&&!f.locked&&!gesture&&!ghost){
         const knobs=Floor.knobs(f,v.scale)
         for(const k of knobs){
           if(k.rotate)line([pos(Geo.world(f,0,-f.d/2),z),pos(k.p,z)])
           dot(pos(k.p,z),{knob:k,z},k.rotate?'旋转':'')
         }
       }
     }
   }
   ctx.restore()
 }
 const handleAt=p=>handles.find(k=>Math.hypot(k.x-p.x,k.y-p.y)<10)
 function place(p,v,hit){
   if(locating){
     const {floor,node,upper}=locating
     const s=stair()
     const q=v.unproject(p,floor).map(Geo.round)
     const points=s.points.slice()
     points[node]=Geo.add(s.points[node],Geo.sub(q,pointLocal(s,node)))
     const candidate={...s,points}
     const error=Stairs.check(candidate)
     if(error){report(error);return}
     const status=Plan.stairInspector(project,g,sel.i,s.target)(candidate)
     if(status.upper===upper){report(status.message);return}
     stopLocating()
     update(()=>s.points=points)
     return
   }
   const here=hit?.level===active()
   const onWall=here&&hit.edge
   const xy=onWall?v.surface(p,active()):v.unproject(p,active())
   const edges=Geo.pieces(g)
   const near=edges.filter(e=>!onWall||e.key===hit.edge)
     .map(edge=>({edge,...Geo.nearest(edge.a,edge.b,xy)})).sort((a,b)=>a.dist-b.dist)[0]
   if(placing==='wall'){
     const q=onWall||near.dist*v.scale<7?near.p:xy.map(Geo.round)
     if(!anchor){anchor=q;inspector();sync();requestDraw();return}
     if(Geo.distance(q,anchor)<1){report('请拉开隔墙的两个端点。');return}
     update(()=>{
       sel={kind:'wall',i:g.walls.push({a:anchor,b:q,thick:g.defaultWall??12})-1}
       placing=anchor=null
     })
   }else{
     if(!onWall&&near.dist*v.scale>18||near.edge.length<5){report('请点击当前层的墙面或墙边。');return}
     update(()=>{
       sel={kind:'opening',i:Rooms.addOpening(g,near.edge,near.at,placing==='door')}
       placing=null
     })
   }
 }
 function deselect(){
   if(!g)return
   if(locating){stopLocating();inspector();sync();requestDraw();return}
   handles=[];sel=placing=anchor=null;inspector();sync();requestDraw()
 }
 function down(e,p,v){
   const orbit={kind:'orbit',p,az:Spatial.az,elev:Spatial.elev}
   if(e.button!==0)return orbit
   const handle=handleAt(p),hit=v.hit(p)
   if(g){
     if(placing){place(p,v,hit);return null}
     if(handle&&sel)return {kind:'structure',p,node:handle.node,old:state()}
     let next=hit?.level===active()&&hit.kind?{kind:hit.kind,i:hit.i}:null
     if(next?.kind==='furniture'||next?.kind==='body'&&g.blocks){
       const xy=v.unproject(p,active()),o=Geo.spaceLayers(g).reverse().find(r=>Geo.inside(Geo.pointsOf(r),xy))
       next=Marquee.contours(g).find(r=>Marquee.space(g,r)===o)
     }
     if(next?.kind==='stairs'&&next.i==null)next=null
     sel=next||null;inspector()
     if(!sel)return orbit
     return {kind:'structure',p,old:state()}
   }
   const f=handle?pick():hit?.level===active()&&hit.kind==='furniture'?items().find(o=>o.id===hit.id):null
   if(!f)return orbit
   if(extendKey(e)){
     showSelection(Marquee.extend(selectedIds(),[f.id],true));return null
   }
   if(groupIds.includes(f.id)){
     const batch=groupItems()
     return {kind:'batch',p,batch,single:f.id,base:clone(batch),before:clone(allItems())}
   }
   showSelection([f.id])
   if(f.locked)return null
   const k=handle?.knob
   return {kind:k?k.rotate?'rotate':'size':'move',p,f,grip:k?.grip,z:handle?.z||0,origin:{...f},before:clone(allItems())}
 }
 function move(d,delta,free){
   g=clone(d.old.g)
   const by=delta.map(Geo.round),node=d.node,r=region()
   if(node==null){
     if(sel.kind==='room'){
       Rooms.shift(r,...by)
       if(!free)Rooms.snap(g,sel.i,Math.min(36,8/view.scale))
       Rooms.carry(g,d.old.g)
     }else Marquee.move(g,[sel],by)
   }
   else if(stair())stair().points[node]=Geo.add(stair().points[node],by)
   else if(r){
     const points=Geo.pointsOf(r)
     points[node]=Geo.add(points[node],by);Geo.followPerimeter(d.old.g,g)
   }else if(sel.kind==='wall'){
     const key=node?'b':'a',wall=g.walls[sel.i]
     wall[key]=Geo.add(wall[key],by)
   }else if(sel.kind==='opening'){
     const o=g.openings[sel.i],edge=Geo.pieces(g).find(e=>e.key===o.key)
     Rooms.resizeOpening(o,node,o.start+node*o.size+Geo.dot(by,edge.u),edge.length)
   }
   if(node!=null&&!stair())for(const o of g.openings)Rooms.limitOpening(g,o)
 }
 function release(d,cancel){
   if(d.kind==='structure'){
     if(cancel){g=d.old.g;inspector()}
     else record(d.old)
     seeStair()
   }
   if(d.kind==='orbit'&&!d.moved&&!cancel&&!g)showSelection([])
 }
 return {active,swapLevels,removeLevel,editing,deselect,placing:()=>!!placing,begin,end,init,reset,scene,release,multi,move,overlay,action,down,sync,historyMove,editValue,handleAt}
})()
