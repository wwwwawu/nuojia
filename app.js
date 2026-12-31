'use strict'
const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const {clone,clamp,angle}=Plan
const storageKey='nuojia.local.v1'
const stage=$('#workspace'),canvas=$('#canvas'),ctx=canvas.getContext('2d'),three=$('#view3d'),modal=$('dialog'),menu=$('.menu'),inventory=$('#inventory')
const btn=a=>$('[data-act="'+a+'"]')
let data
try{data=JSON.parse(localStorage.getItem(storageKey))}catch{}
data=Plan.projectList(data)
const Project=()=>data.homes[data.current]
const H=()=>Project().levels[Project().level],scheme=()=>H().plans[H().active],allItems=()=>scheme().items,visible=f=>!f.stored,items=()=>allItems().filter(visible)
let groupIds=[]
const selectedIds=()=>selected?[selected]:groupIds
const groupItems=()=>items().filter(o=>groupIds.includes(o.id))
function selectIds(ids){
 selected=ids.length===1?ids[0]:null
 groupIds=ids.length>1?ids:[]
}
function showSelection(ids){
 selectIds(ids)
 if(tab==='placed')renderList()
 requestDraw()
}
const extendKey=e=>e.shiftKey||e.ctrlKey||e.metaKey
let selected=null,hover=null,tool='select',preview=false,zoom=1,pan={x:0,y:0},snap=false,measure=null,gesture=null,space=false
let opt={labels:true,dim:true,dots:true,guides:true},tab='library',cat='全部',search='',issues=[],undo=[],redo=[],view,notifyTimer,menuAnchor,raf,ghost=null
const pick=()=>items().find(f=>f.id===selected)
const mobile=()=>innerWidth<=820
function overlapField(f){
 return '<label class="overlap-field"><input type="checkbox" name="allowOverlap" '+(Geo.allows(f)?'checked':'')+'>允许重叠</label>'
}
function layerControls(order,list,draft=false){
 if(!list.length)return ''
 const attr=draft?'data-do':'data-act',chosen=new Set(list)
 const state=list.every(Geo.allows)?'true':list.some(Geo.allows)?'mixed':'false'
 const up=order.some((o,i)=>i>0&&!chosen.has(o)&&chosen.has(order[i-1]))
 const down=order.some((o,i)=>i>0&&chosen.has(o)&&!chosen.has(order[i-1]))
 const button=(action,name,ic,enabled)=>'<button type="button" '+attr+'="layer-'+action+'" title="'+name+'" aria-label="'+name+'" '+(enabled?'':'disabled')+'>'+(ic?icon(ic):name)+'</button>'
 const rank=list.length===1?'图层 '+(order.indexOf(list[0])+1)+'/'+order.length:'已选 '+list.length
 const title=list.length===1?'开启后，其他形状可以和这个形状重叠':'批量切换每个所选形状的允许重叠属性'
 return '<div class="layer-tools"><button type="button" '+attr+'="overlap" class="overlap-toggle" role="checkbox" aria-checked="'+state+'" title="'+title+'"><i></i>允许重叠</button>'+
   '<span class="layer-rank" title="平面图的叠放顺序，数字越大越靠上">'+rank+'</span>'+
   '<div class="layer-steps">'+button('front','置于顶层','toFront',up)+button('raise','上移一层','',up)+
   button('lower','下移一层','',down)+button('back','置于底层','toBack',down)+'</div></div>'
}
function notify(text){
 const t=$('#toast')
 t.textContent=text;t.hidden=false;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>t.hidden=true,2600)
}
function save(next=data){
 let ok=true
 try{localStorage.setItem(storageKey,JSON.stringify(next))}catch{ok=false}
 $('#save').innerHTML=icon(ok?'cloud':'warning')+(ok?'已保存':'未保存')
 $('#save').title=ok?'已自动保存在此浏览器':'浏览器存储不可用，请导出方案文件'
 if(!ok)notify('本地存储不可用，请导出方案文件以免丢失')
 return ok
}
function side(open){document.body.classList.toggle('open-side',!!open&&mobile())}
function renderList(scroll=false){
 const filter=f=>f.name.includes(search)||models[f.type||f.id].name.includes(search)
 const placed=tab==='placed'
 const categories=placed?['全部',...new Set(items().map(f=>Plan.roomOf(H(),f)))]:['全部','客厅','卧室','餐厅','书房','装饰','厨卫']
 if(!categories.includes(cat))cat='全部'
 const more=categories.slice(4)
 $('#categories').innerHTML=categories.slice(0,4).map(t=>'<button data-act="cat" data-value="'+esc(t)+'" class="'+(cat===t?'on':'')+'">'+esc(t.length>4?t.slice(0,3)+'…':t)+'</button>').join('')+
  (more.length?'<button data-act="more" class="'+(more.includes(cat)?'on':'')+'">'+(more.includes(cat)?esc(cat):'更多')+icon('down')+'</button>':'')
 inventory.className=tab
 const size=f=>'<small>'+f.w+' × '+f.d+' cm</small>'
 let html=''
 if(placed){
   const stored=allItems().filter(f=>f.stored&&filter(f))
   if(stored.length&&cat==='全部')html='<div class="group">暂存 · '+stored.length+' 件</div>'+stored.map(f=>
    '<button data-act="restore" class="item-row restore" data-value="'+f.id+'">'+thumbnail(f)+'<span><strong class="ellipsis">'+esc(f.name)+'</strong>'+size(f)+'</span><small>放回</small></button>').join('')
   for(const t of categories.slice(1)){
     if(cat!=='全部'&&cat!==t)continue
     const list=items().filter(f=>filter(f)&&Plan.roomOf(H(),f)===t)
     if(list.length)html+='<div class="group">'+esc(t)+' · '+list.length+'</div>'+list.map(f=>
       '<button class="item-row '+(selectedIds().includes(f.id)?'on':'')+'" data-act="find" data-value="'+f.id+'">'+thumbnail(f)+'<span><strong class="ellipsis">'+esc(f.name)+'</strong>'+size(f)+'</span>'+(f.locked?icon('lock'):'')+'</button>').join('')
   }
 }else{
   html=Object.values(models).filter(f=>f.id!=='box'&&(cat==='全部'||cat===f.cat)&&filter(f)).map(f=>
     '<button class="card" data-kind="'+f.id+'" title="单击加入或拖到户型中" aria-label="添加'+f.name+'"><img draggable="false" src="'+images[f.id+'-icon']+'" alt="">'+icon('plus')+'<strong>'+f.name+'</strong>'+size(f)+'</button>').join('')
 }
 inventory.innerHTML=html||'<div class="empty">'+(placed&&!items().length?'还没有家具<br>从家具库添加第一件吧':'没有找到匹配的家具')+'</div>'
 if(scroll)inventory.scrollTop=0
 $('#count').textContent=items().length
 for(let t of ['library','placed'])btn(t).classList.toggle('on',t===tab)
}
function toolState(){
 for(let name of ['select','box','measure'])btn(name).classList.toggle('on',tool===name)
 btn('snap').classList.toggle('active',snap)
 btn('snap').title='智能吸附已'+(snap?'开启':'关闭')+' (S)'
 btn('undo').disabled=!undo.length;btn('redo').disabled=!redo.length
 btn('plan').classList.toggle('on',!preview);btn('three').classList.toggle('on',preview)
 canvas.hidden=preview;three.hidden=!preview;$('.toolbar').hidden=preview
 SceneEditor.sync()
 canvas.style.cursor=space?'grab':tool==='measure'||tool==='box'?'crosshair':hover?'move':'default'
 const hint=$('.hint')
 hint.hidden=preview||tool!=='measure'&&tool!=='box'
 hint.textContent=tool==='box'&&!preview?'拖框完整圈住家具 · Shift 加选 · Esc 退出':preview?'拖动旋转视角 · 滚轮缩放':measure&&measure.length===2&&!measure.pending?'点击重新测量 · Esc 退出':'依次点击两个位置测距 · Esc 退出'
}
function updateIssues(list=items()){
 issues=Plan.problems(H(),list)
 $('#checks').classList.toggle('warn',!!issues.length)
 $('#checks').innerHTML=issues.length?icon('warning')+issues.length+' 处摆放冲突':icon('ok')+'无摆放冲突'
}
function refresh(reset=false){
 const empty=!Project()
 $('main').hidden=empty
 $('#empty-projects').hidden=!empty
 document.body.classList.toggle('no-project',empty)
 $('#project-name').textContent=Project()?.name||''
 if(reset){
   groupIds=[];selected=hover=measure=ghost=null;gesture=null;tool='select';zoom=1;pan={x:0,y:0};undo=[];redo=[]
   cat='全部';search=$('#search').value='';if(preview)SceneEditor.init();else Spatial.reset()
 }
 if(empty){toolState();return}
 $('#level-name').textContent=H().levelName
 btn('house').innerHTML=icon(H().locked?'lock':'edit')+'<span>'+(H().locked?'户型已锁定':'编辑户型')+'</span>'+icon('down')
 btn('house').title=H().locked?'解锁并编辑户型':'编辑户型与锁定'
 btn('house').classList.toggle('unlocked',!H().locked)
 $('#scheme-name').textContent=scheme().name
 renderList(reset);updateIssues();toolState();requestDraw()
}
function remember(before){
 undo.push(before);if(undo.length>80)undo.shift();redo=[]
}
function history(before){
 if(JSON.stringify(before)===JSON.stringify(allItems())){requestDraw();return}
 remember(before);save();refresh()
}
function change(fn){const before=clone(allItems());fn();history(before)}
function step(from,to){
 if(!from.length)return
 $('#toast').hidden=true
 const previous=from.pop()
 // An adjacent floor swap is its own inverse. Keep furniture history on
 // the same physical floor, even if the user goes back to the plan view.
 if(previous.swap!=null){to.push(previous);SceneEditor.swapLevels(previous.swap,true);return}
 to.push(clone(allItems()));scheme().items=previous;groupIds=[];selected=hover=null;save();refresh()
}
function requestDraw(){
 if(raf)return
 raf=requestAnimationFrame(()=>{raf=null;paint()})
}
function paint(){
 if(!Project())return
 const w=stage.clientWidth,h=stage.clientHeight
 if(!w||!h)return
 $('#zoom').textContent=Math.round(zoom*100)+'%'
 const target=preview?three:canvas
 const dpi=Math.min(devicePixelRatio||1,preview?(gesture?.moved?1:1.6):2.5)
 if(target.width!==Math.round(w*dpi)||target.height!==Math.round(h*dpi)){target.width=w*dpi;target.height=h*dpi}
 if(!pick()&&!groupIds.length||gesture||ghost||tool!=='select')$('.selection').hidden=true
 const mini=innerWidth<=645
 if(preview){
   view=Spatial.render(target,SceneEditor.scene(),zoom,dpi,pan)
   SceneEditor.overlay(three.getContext('2d'),view,dpi)
   if(groupIds.length&&!gesture&&!ghost){
     const batch=groupItems()
     const positions=batch.map(o=>{const p=screen(o);return [p.x,p.y]})
     if(batch.length>1)groupBar(batch,Geo.bounds(positions),w,h)
   }
   showObjectBar(pick(),w,h,mini)
   return
 }
 ctx.setTransform(dpi,0,0,dpi,0,0);ctx.clearRect(0,0,w,h)
 const base=Floor.fit(w,h,H(),opt.dim,mini?135:77,mini?110:74)
 view={scale:base.scale*zoom,x:base.x+pan.x+H().w*base.scale*(1-zoom)/2,y:base.y+pan.y+H().d*base.scale*(1-zoom)/2}
 Floor.draw(ctx,H(),ghost?[...items(),ghost]:items(),view,{...opt,selected:gesture?.kind==='marquee'?null:ghost?.id||selected,hover:gesture?.kind==='marquee'?null:hover,issues,measure})
 const f=pick()
 const marquee=gesture?.kind==='marquee'&&gesture.moved
 if(groupIds.length||marquee){
   const active=new Set(marquee?gesture.ids:groupIds)
   const batch=items().filter(v=>active.has(v.id))
   const outlines=batch.map(v=>Geo.footprint(v).map(([x,y])=>[x*view.scale+view.x,y*view.scale+view.y]))
   for(const outline of outlines)Marquee.outline(ctx,outline)
   if(marquee)Marquee.paint(ctx,[gesture.p.x,gesture.p.y],gesture.end,batch.length,w,h)
   else if(!gesture&&!ghost&&tool==='select'&&batch.length>1)groupBar(batch,Geo.bounds(outlines.flat()),w,h)
 }
 if(gesture?.moved&&opt.guides)drawGuides(gesture)
 if(gesture?.f&&gesture.moved){
   const {f,kind}=gesture
   const t=kind==='rotate'?Geo.round(f.a)+'°'+(opt.guides&&gesture.angleGuide?'  '+(gesture.angleGuide.perpendicular?'垂直':'平行'):''):kind==='size'?Geo.round(f.w)+' × '+Geo.round(f.d)+' cm':'X '+Geo.round(f.x)+'   Y '+Geo.round(f.y)+' cm'
   const p=screen(f),x=clamp(p.x,90,w-90),y=clamp(p.y+Plan.bounds(f).y*view.scale+38,20,h-24)
   ctx.save();ctx.font='600 13px Segoe UI';ctx.textAlign='center';ctx.textBaseline='middle'
   const tw=ctx.measureText(t).width+24
   ctx.fillStyle=Plan.safe(H(),f)?'#282a27ed':'#bf4327';ctx.beginPath();ctx.roundRect(x-tw/2,y-15,tw,30,8);ctx.fill()
   ctx.fillStyle='white';ctx.fillText(t,x,y);ctx.restore()
 }
 showObjectBar(f,w,h,mini)
}
function showObjectBar(f,w,h,mini){
 if(f&&tool==='select'&&!gesture&&!ghost){
   const p=screen(f),dy=Plan.bounds(f).y*view.scale+(preview?(f.height||models[f.type].height)*view.scale*view.c:0)
   const box=$('.selection')
   if(p.x<0||p.x>w||p.y<0||p.y>h){box.hidden=true;return}
   const key=JSON.stringify([f.id,f.x,f.y,f.name,f.locked,f.allowOverlap,f.layer,items().length,Project().levels.length])
   if(box.hidden||box.dataset.key!==key){
   box.dataset.key=key
   box.innerHTML='<div class="object-buttons">'+'<button data-act="edit" title="编辑名称、尺寸和位置"><span class="ellipsis">'+esc(f.name)+'</span>'+icon('edit')+'</button><i class="divider"></i>'+
     [['rotate','自由旋转 (R)'],['copy','复制 (Ctrl+D)'],[f.locked?'unlock':'lock',f.locked?'解锁':'锁定位置'],['store','暂存到已摆放列表'],...(Project().levels.length>1?[['transfer','移动到其他楼层']]:[]),['delete','移除 (Delete)']].map(([a,t])=>'<button data-act="'+a+'" title="'+t+'" '+(f.locked&&['rotate','store','delete','transfer'].includes(a)?'disabled':'')+'>'+icon(a)+'</button>').join('')+'</div>'+
      (f.locked?'':'<form class="coordinates" title="家具中心坐标，以户型左上角为原点，向右为 X，向下为 Y">'+
       '<span>中心</span>'+['x','y'].map(k=>'<label>'+k.toUpperCase()+'<input name="'+k+'" type="number" aria-label="中心 '+k.toUpperCase()+'" step="any" required min="-25000" max="25000" value="'+Geo.round(f[k])+'"></label>').join('')+
       '<span>cm</span><button type="submit" title="应用坐标 (Enter)" aria-label="应用坐标">'+icon('check')+'</button></form>')+
      layerControls(Plan.furnitureLayers(items()),[f])
   }
   box.hidden=false
   box.style.left=clamp(p.x-box.offsetWidth/2,5,w-box.offsetWidth-5)+'px'
   const top=p.y-dy-box.offsetHeight-(preview?78:55),bottom=p.y+(preview?Plan.bounds(f).y*view.scale:dy)+48
   const above=top>=(mini?126:76)||bottom+box.offsetHeight>h-10&&p.y>h/2
   box.style.top=clamp(above?top:bottom,5,h-box.offsetHeight-6)+'px'
 }
}
function groupBar(batch,b,w,h){
 const box=$('.selection'),locked=batch.filter(o=>o.locked).length
 const key=JSON.stringify(batch.map(o=>[o.id,o.allowOverlap,o.layer,o.locked]))
 if(box.hidden||box.dataset.key!==key){
   box.dataset.key=key
   box.innerHTML='<div class="batch-row">'+
     '<button data-act="members" title="查看选中的家具，单击名称单独编辑">已选 '+batch.length+' 件'+icon('down')+'</button>'+
     '<small class="batch-tip">'+(locked?'含 '+locked+' 件已锁定家具':'拖动一起移动')+'</small>'+
     '<button data-act="select" title="取消选择">'+icon('close')+'</button></div>'+
     layerControls(Plan.furnitureLayers(items()),batch)
 }
 box.hidden=false
 box.style.left=clamp(b.cx-box.offsetWidth/2,5,w-box.offsetWidth-5)+'px'
 const above=b.t-box.offsetHeight-12,below=b.b+12
 box.style.top=clamp(above>72||below+box.offsetHeight>h-8?above:below,5,h-box.offsetHeight-6)+'px'
}
function permitted(batch){
 if(batch.some(o=>o.locked)){notify('所选家具中有已锁定的物品，请先解锁或移出选择');return false}
 return true
}
function moveBatch(batch,base,dx,dy){
 batch.forEach((o,i)=>{o.x=base[i].x+dx;o.y=base[i].y+dy})
}
function finishBatch(g,cancel){
 if(cancel||g.batch.some(o=>!Plan.safe(H(),o))){
   moveBatch(g.batch,g.base,0,0)
   if(!cancel)notify('部分家具超界、碰墙或占用楼梯出入口，已全部复位')
 }else history(g.before)
}
$('.selection').addEventListener('submit',e=>{
 e.preventDefault()
 const f=pick()
 if(!f||f.locked||gesture)return
 const value=k=>{
   const field=e.target.elements.namedItem(k)
   return field.value===field.defaultValue?f[k]:field.valueAsNumber
 }
 const next=Guides.coordinate(f,value('x'),value('y'))
 if(!next||!Plan.safe(H(),next)){notify(next&&Plan.onLanding(H(),next)?'目标坐标占用楼梯出入口，请重新输入':'目标坐标超出房间或穿过墙体，请重新输入');return}
 e.target.querySelector(':focus')?.blur()
 change(()=>Object.assign(f,next))
 const p=screen(f)
 if(p.x<0||p.y<0||p.x>stage.clientWidth||p.y>stage.clientHeight)fit()
})
function drawGuides(g){
 const lines=g.guides||[],angle=g.angleGuide
 if(!lines.some(Boolean)&&!angle)return
 ctx.save()
 const segment=(a,b,center=false)=>{
   ctx.setLineDash(center?[7,3]:[4,3])
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)
   ctx.strokeStyle='#ffffffb0';ctx.lineWidth=3;ctx.stroke()
   ctx.strokeStyle=center?'#b12794':'#007d82';ctx.lineWidth=1.5;ctx.stroke()
   ctx.setLineDash([])
   for(const p of [a,b]){
     ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,Math.PI*2)
     ctx.fillStyle='#fff';ctx.fill();ctx.stroke()
   }
 }
 for(const line of lines){
   if(!line)continue
   const at=line.at,p=t=>screen(line.axis?{x:t,y:at}:{x:at,y:t}),pad=14/view.scale
   segment(p(line.from-pad),p(line.to+pad),line.center)
 }
 if(angle)for(const f of [angle.other,g.f]){
   const p=k=>{const [x,y]=Geo.world(f,k*(f.w/2+25/view.scale),0);return screen({x,y})}
   segment(p(-1),p(1),true)
 }
 ctx.restore()
}
function screen(p){if(preview)return view.project([p.x,p.y],SceneEditor.active());return {x:p.x*view.scale+view.x,y:p.y*view.scale+view.y}}
function world(p){if(preview){const [x,y]=view.unproject(p,SceneEditor.active());return {x,y}}return {x:(p.x-view.x)/view.scale,y:(p.y-view.y)/view.scale}}
function point(e){const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function inside(p){return p.x>=0&&p.y>=0&&p.x<=stage.clientWidth&&p.y<=stage.clientHeight}
function hit(p,cycle=false){
 const stack=Plan.furnitureLayers(items().filter(f=>Plan.contains(f,p.x,p.y))).reverse()
 const i=stack.findIndex(o=>o.id===selected)
 return cycle&&i>=0?stack[(i+1)%stack.length]:stack[0]
}
function fit(){if(preview){SceneEditor.reset();return}zoom=1;pan={x:0,y:0};Spatial.reset();requestDraw()}
function scale(z,at){
 const old=zoom;zoom=clamp(z,.3,5)
 if(preview&&view){
   const c={x:stage.clientWidth/2,y:stage.clientHeight/2}
   at??=c
   pan.x+=(at.x-c.x-pan.x)*(1-zoom/old);pan.y+=(at.y-c.y-pan.y)*(1-zoom/old)
 }else if(view){
   const c=screen({x:H().w/2,y:H().d/2})
   if(!at)at={x:stage.clientWidth/2,y:stage.clientHeight/2}
   pan.x+=(at.x-c.x)*(1-zoom/old);pan.y+=(at.y-c.y)*(1-zoom/old)
 }
 requestDraw()
}
function mode(name){
 if(preview){preview=false;fit();refresh()}
 tool=name;hover=measure=null;showSelection([]);toolState()
}
function find(id,recenter=false){
 if(tool!=='select')mode('select')
 selectIds(id?[id]:[]);side(false)
 if(recenter&&!preview)fit()
 if(tab==='placed')renderList()
 requestDraw()
}
function position(f,x,y,align,ignore=false){
 const b=Geo.bounds(Geo.footprint({...f,x:0,y:0}))
 f.x=clamp(Geo.round(x),-b.l,H().w-b.r)
 f.y=clamp(Geo.round(y),-b.t,H().d-b.b)
 gesture.guides=null
 if(ignore||!align&&!opt.guides)return
 const others=items(),tol=Math.min(18,6/view.scale)
 const lines=Guides.match(f,others,tol)
 if(align){
   const walls=Plan.walls(H()).map(w=>Geo.bounds(Geo.footprint(w)))
   const outline=H().layout
   const zones=outline?(outline.blocks?outline.blocks.map(r=>r.points):[outline.outline]).concat(outline.yards.map(r=>r.points)):[]
   const boundaries=zones.filter(z=>Geo.inside(z,[f.x,f.y])).map(Geo.bounds)
   const initial={x:f.x,y:f.y}
   for(const [index,k,lo,hi,limit] of [[0,'x','l','r',H().w],[1,'y','t','b',H().d]]){
     const targets=[-b[lo],limit-b[hi]]
     for(const w of walls)targets.push(w[lo]-b[hi],w[hi]-b[lo])
     for(const z of boundaries)targets.push(z[lo]-b[lo],z[hi]-b[hi])
     let delta=lines[index]?.delta
     for(const t of targets)if(Math.abs(t-f[k])<Math.abs(delta??tol))delta=t-f[k]
     f[k]+=delta||0
   }
   if(!Plan.safe(H(),f)&&Plan.safe(H(),{...f,...initial}))Object.assign(f,initial)
 }
 gesture.guides=align?Guides.match(f,others,.001):lines
}
function add(f,dragged=false){
 if(!dragged){
   const point={x:f.x,y:f.y}
   if(!Plan.emptySpot(H(),items(),f,point)){
     if(f.shape){notify('没有找到合适的空位，请调整形状或腾出空间');return false}
     Object.assign(f,point,{a:angle(f.a+90)})
     if(!Plan.emptySpot(H(),items(),f,point)){notify('没有找到空位，请尝试拖放或调整尺寸');return false}
   }
 }else if(!Plan.safe(H(),f)){notify('请将家具放在房间内，避开墙体和楼梯出入口');return false}
 change(()=>allItems().push(f));find(f.id,!dragged)
 return true
}
function pointerDown(e){
 if(gesture||e.button!==0&&!(preview&&e.button===2))return
 closeMenu()
 if(mobile()&&document.body.classList.contains('open-side')){side(false);return}
 const p=point(e)
 e.currentTarget.setPointerCapture(e.pointerId)
 if(preview){
   gesture=space&&e.button===0?{kind:'pan',p,pan:{...pan}}:SceneEditor.down(e,p,view)
   if(gesture)gesture.id=e.pointerId
   requestDraw();return
 }
 const a=world(p)
 if(space){gesture={kind:'pan',p,pan:{...pan}};canvas.style.cursor='grabbing'}
 else if(tool==='measure'){
   const m={x:Math.round(a.x),y:Math.round(a.y)}
   if(measure?.pending){measure[1]=m;measure.pending=false}
   else {measure=[m,m];measure.pending=true}
   toolState()
 }else{
   const extra=extendKey(e)
   const k=tool==='select'&&!extra&&knobAt(a)
   if(k){
     const f=pick()
     gesture={kind:k.rotate?'rotate':'size',p,a,f,grip:k.grip,id:e.pointerId,origin:{...f},before:clone(allItems())}
     canvas.style.cursor=k.rotate?'grabbing':knobCursor(k,f);requestDraw();return
   }
   const f=hit(a,e.altKey&&!extra)
   if(tool==='box'||!f||extra){
     gesture={kind:'marquee',p,a,base:extra?selectedIds():[],extra,hit:f?.id,ids:[]}
     canvas.style.cursor='crosshair'
   }else if(groupIds.includes(f.id)){
     const batch=groupItems()
     gesture={kind:'batch',p,batch,single:f.id,base:clone(batch),before:clone(allItems())}
   }else{
     find(f.id)
     if(!f.locked)gesture={kind:'move',p,a,f,origin:{...f},before:clone(allItems())}
   }
 }
 if(gesture)gesture.id=e.pointerId
 requestDraw()
}
function pointerMove(e){
 const g=gesture,p=point(e)
 if(g&&g.id!=null&&g.id!==e.pointerId)return
 if(!g){
   if(preview){
     if(e.target===three&&view?.hit){
       const h=view.hit(p)
       three.style.cursor=space?'grab':SceneEditor.placing()?'crosshair':SceneEditor.handleAt(p)?'pointer':h?.level===SceneEditor.active()&&(SceneEditor.editing()||h.kind==='furniture')?'move':'grab'
     }
     return
   }
   if(e.target!==canvas)return
   const a=world(p)
   if(tool==='measure'&&measure?.pending){measure[1]={x:Math.round(a.x),y:Math.round(a.y)};requestDraw()}
   const v=tool==='select'?hit(a):null
   if(hover!==v?.id){hover=v?.id;toolState();requestDraw()}
   const k=knobAt(a)
   if(!space&&tool==='select')canvas.style.cursor=k?knobCursor(k,pick()):v&&!v.locked?'move':'default'
   return
 }
 const dx=p.x-g.p.x,dy=p.y-g.p.y
 const delta=preview&&!['orbit','pan'].includes(g.kind)?Geo.sub(view.unproject(p,SceneEditor.active()),view.unproject(g.p,SceneEditor.active())):[dx/view.scale,dy/view.scale]
 if(!g.moved&&Math.hypot(dx,dy)<(['add','marquee','batch'].includes(g.kind)?4:1))return
 if(g.kind==='batch'&&!g.moved)g.blocked=!permitted(g.batch)
 g.moved=true
 if(g.kind==='marquee'){
   g.end=[p.x,p.y]
   const b=world(p)
   const ids=items().filter(o=>Geo.inBox([g.a.x,g.a.y],[b.x,b.y],Geo.footprint(o))).map(o=>o.id)
   g.ids=Marquee.extend(g.base,ids)
 }
 if(g.kind==='batch'&&!g.blocked){
   moveBatch(g.batch,g.base,...delta.map(Geo.round))
   updateIssues()
 }
 if(g.kind==='pan'){pan.x=g.pan.x+dx;pan.y=g.pan.y+dy}
 if(g.kind==='orbit')Object.assign(Spatial,Projection.orbit(g,dx,dy))
 if(g.kind==='structure')SceneEditor.move(g,delta,e.altKey)
 if(g.kind==='size'||g.kind==='rotate'){
   if(g.kind==='rotate'){
     const center=screen(g.origin)
     const a=Math.atan2(p.y-center.y,p.x-center.x)-Math.atan2(g.p.y-center.y,g.p.x-center.x)
     const localAngle=pos=>{const [x,y]=view.unproject(pos,SceneEditor.active(),g.z);return Math.atan2(y-g.origin.y,x-g.origin.x)}
     const val=g.origin.a+(preview?localAngle(p)-localAngle(g.p):a)*180/Math.PI
     g.f.a=angle(e.shiftKey?Math.round(val/15)*15:Geo.round(val))
     g.angleGuide=e.altKey?null:Guides.orientation(g.f,items())
     if(snap&&!e.shiftKey&&g.angleGuide)g.f.a=angle(g.f.a+g.angleGuide.delta)
   }else Object.assign(g.f,Geo.resize(g.origin,g.grip,delta,e.shiftKey))
   updateIssues()
 }
 if(g.kind==='move'){
   position(g.f,g.origin.x+delta[0],g.origin.y+delta[1],snap,e.altKey)
   updateIssues()
 }
 if(g.kind==='add'){
   if(!g.img){
     g.img=document.createElement('img');g.img.src=images[g.type+'-icon'];g.img.className='drag-icon';document.body.append(g.img)
   }
   g.img.style.left=e.clientX+'px';g.img.style.top=e.clientY+'px'
   const on=inside(p)&&(!mobile()||p.x>$('#sidebar').offsetWidth)
   g.img.hidden=on
   if(on&&view){
     ghost=ghost||Plan.item(g.type,0,0)
     const pos=world(p)
     position(ghost,pos.x,pos.y,snap,e.altKey)
     updateIssues([...items(),ghost])
   }else{ghost=null;updateIssues()}
 }
 requestDraw()
}
function pointerUp(e,cancel=false){
 const g=gesture
 if(!g||g.id!=null&&g.id!==e?.pointerId&&!cancel)return
 gesture=null
 if(preview)SceneEditor.release(g,cancel)
 if(g.kind==='marquee'&&!cancel){
   tool='select'
   showSelection(g.moved?g.ids:Marquee.extend(g.base,g.hit?[g.hit]:[],g.extra))
 }
 if(g.kind==='batch'){
   if(!g.moved&&!cancel)showSelection([g.single])
   else if(!g.blocked)finishBatch(g,cancel)
 }
 if(['move','size','rotate'].includes(g.kind)){
   if(cancel||!Plan.safe(H(),g.f)){
     const blocked=Plan.onLanding(H(),g.f)
     Object.assign(g.f,g.origin)
     if(!cancel)notify(blocked?'请留出楼梯出入口，已回到原位':'家具不能穿墙，已回到原位')
   }else if(g.moved)history(g.before)
 }
 if(g.kind==='add'){
   g.img?.remove()
   const f=ghost;ghost=null
   if(!cancel){
     if(f)add(f,true)
     else if(!g.moved)add(Plan.item(g.type,H().w/2,H().d/2))
   }
 }
 updateIssues();toolState();requestDraw()
}
inventory.addEventListener('pointerdown',e=>{
 const card=e.target.closest('.card')
 if(!card||e.button!==0||gesture)return
 card.setPointerCapture(e.pointerId)
 gesture={kind:'add',type:card.dataset.kind,p:point(e),id:e.pointerId}
})
inventory.addEventListener('click',e=>{
 const card=e.target.closest('.card')
 if(card&&e.detail===0)add(Plan.item(card.dataset.kind,H().w/2,H().d/2))
})
three.addEventListener('contextmenu',e=>e.preventDefault())
$('#scene-panel').addEventListener('change',e=>SceneEditor.editValue(e.target))
$('#scene-panel').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input'))e.target.blur()})
for(let el of [canvas,three]){
 el.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()})
 el.addEventListener('pointerdown',pointerDown)
 el.addEventListener('wheel',e=>{e.preventDefault();if(!gesture)scale(zoom*Math.exp(-e.deltaY*.0014),point(e))},{passive:false})
}
canvas.addEventListener('pointerleave',()=>{hover=null;requestDraw()})
window.addEventListener('pointermove',pointerMove)
window.addEventListener('pointerup',e=>pointerUp(e))
window.addEventListener('pointercancel',e=>pointerUp(e,true))
window.addEventListener('blur',()=>{space=false;pointerUp(null,true);toolState()})
new ResizeObserver(()=>{closeMenu();requestDraw()}).observe(stage)
$('#search').addEventListener('input',e=>{search=e.target.value.trim();renderList(true)})
/* Menus and forms */
function closeMenu(){menu.hidden=true;menuAnchor=null}
function entry(a,title,ic,value='',on=false){
 return '<button data-act="'+a+'" data-value="'+esc(value)+'" class="'+(on?'on':'')+'">'+(ic?icon(ic):'')+'<span class="ellipsis">'+esc(title)+'</span>'+(on?icon('check'):'')+'</button>'
}
function pop(el,html){
 if(menuAnchor===el&&!menu.hidden){closeMenu();return}
 menuAnchor=el;menu.hidden=false;menu.innerHTML=html
 const r=el.getBoundingClientRect()
 menu.style.left=clamp(r.left,8,innerWidth-menu.offsetWidth-8)+'px'
 menu.style.top=clamp(r.bottom+menu.offsetHeight+10<innerHeight?r.bottom+7:r.top-menu.offsetHeight-7,6,innerHeight-menu.offsetHeight-6)+'px'
}
function dialog(title,html,submit,action,wide=false){
 closeMenu()
 modal.className=wide?'wide':''
 modal.innerHTML='<form><div class="dialog-title"><h2>'+esc(title)+'</h2><button type="button" class="iconbtn" data-act="close" title="关闭">'+icon('close')+'</button></div><div class="dialog-body">'+html+'<div class="error" role="alert"></div></div>'+(submit?'<div class="dialog-end"><button type="button" class="linebtn" data-act="close">取消</button><button class="primary" type="submit">'+esc(submit)+'</button></div>':'')+'</form>'
 modal.querySelectorAll('button:not([type])').forEach(el=>el.type='button')
 modal.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   if(!action)return
   const error=action(Object.fromEntries(new FormData(e.currentTarget)))
   if(error)modal.querySelector('[role=alert]').textContent=error
   else modal.close()
 }
 modal.showModal();modal.scrollTop=0
 const input=modal.querySelector('input[type=text]')
 if(input){input.focus();input.select()}
}
function field(label,k,val,min,max,step=1){
 return '<label>'+label+'<input required name="'+k+'" value="'+esc(val)+'" '+(min===undefined?'type="text" maxlength="24" pattern=".*\\S.*"':'type="number" step="'+step+'" min="'+min+'" max="'+max+'"')+'></label>'
}
function options(values,current){return values.map(([v,n])=>'<option value="'+esc(v)+'" '+(current==v?'selected':'')+'>'+esc(n)+'</option>').join('')}
function edit(f){
 const fresh=!f
 if(fresh)f=Plan.item('box',H().w/2,H().d/2)
 if(f.shape&&!f.locked){designer({furniture:{...f},original:f});return}
 const fmt=v=>Math.round(v*100)/100
 const stylePicker=fresh?'<label>家具样式<select name="type">'+options(Object.values(models).map(m=>[m.id,m.id==='box'?'通用矩形':m.name]),f.type)+'</select></label>':''
 const name=stylePicker+field('家具名称','name',f.name)
 const size='<div class="row">'+field('宽度 (cm)','w',f.w,1,5000,.01)+field('深度 (cm)','d',f.d,1,5000,.01)+field('高度 (cm)','height',f.height||models[f.type].height,1,1000,.01)+'</div>'
 const pos='<div class="row">'+field('中心 X (cm)','x',fmt(f.x),-25000,25000,.01)+field('中心 Y (cm)','y',fmt(f.y),-25000,25000,.01)+field('角度 (°)','a',fmt(f.a),-36000,36000,.01)+'</div>'
 dialog(fresh?'自定义家具':'编辑家具','<img class="preview" alt="" src="'+images[f.type+'-icon']+'">'+name+'<fieldset style="border:0;padding:0;margin:0" '+(f.locked?'disabled':'')+'>'+size+(fresh?'':pos)+'<button type="button" class="linebtn reshape" data-act="reshape">'+icon('edit')+'绘制自定义形状</button></fieldset>'+overlapField(f)+'<p class="muted">'+(f.locked?'已锁定位置。解锁后可修改尺寸与位置。':fresh?'选择相近的样式，填写实测尺寸，或绘制自己的家具轮廓。':'以户型左上角为原点，向右为 X 正向，向下为 Y 正向。')+'</p>',
 fresh?'添加家具':'保存',v=>{
   const next={...f,name:v.name.trim(),allowOverlap:!!v.allowOverlap}
   if(!f.locked)Object.assign(next,{w:+v.w,d:+v.d,height:+v.height})
   if(fresh){
     next.type=v.type
     if(!add(next))return '房间内没有合适的空位，请调整尺寸或腾出空间。'
     return
   }
   if(!f.locked)Object.assign(next,{x:+v.x,y:+v.y,a:angle(+v.a)})
   if(!Plan.safe(H(),next))return '这个位置会碰到墙体或楼梯出入口，请调整中心位置或尺寸。'
   change(()=>Object.assign(f,next))
 })
 if(fresh){
   const form=modal.querySelector('form').elements
   form.type.onchange=()=>{
     const model=models[form.type.value]
     form.allowOverlap.checked=!!model.flat
     modal.querySelector('.preview').src=images[model.id+'-icon']
     if(Object.values(models).some(o=>o.name===form.name.value))form.name.value=model.name
     form.w.value=model.w;form.d.value=model.d;form.height.value=model.height
   }
 }
}
function showHome(){
 preview=false;side(false);refresh(true)
}
function openHome(h){
 if(h){data.homes.push(Plan.houseProject(h));data.current=data.homes.length-1}
 save();showHome()
}
function projectMenu(el){
 syncTrash()
 const rows=data.homes.map((p,i)=>{
   const title='删除项目「'+esc(p.name)+'」'
   return '<div class="project-row">'+entry('home',p.name,'home',i,i===data.current)+
     '<button data-act="delete-project" data-value="'+i+'" title="'+title+'" aria-label="'+title+'">'+icon('delete')+'</button></div>'
 }).join('')
 pop(el,'<div class="project-heading"><strong>我的项目 · '+data.homes.length+'</strong>'+
   '<button class="open-trash" data-act="trash">'+icon('delete')+'回收站<span class="trash-count">'+(data.trash.length||'')+'</span></button></div>'+
   '<div class="project-list">'+rows+'</div><hr>'+
   entry('rename-home','项目重命名','edit')+entry('house','编辑与锁定户型','lock')+entry('new','新建户型','plus')+
   entry('import','导入方案文件','open')+entry('villa','小楼与庭院示例','home')+entry('demo','新建两居室示例','plan'))
 if(!menu.hidden)menu.querySelector('.on')?.scrollIntoView({block:'nearest'})
}
let trashTimer
const projectDetails=p=>p.levels.length+' 层、'+p.levels.reduce((sum,h)=>sum+h.plans.length,0)+' 套方案'
function trashTime(timestamp){
 const d=new Date(timestamp),pad=n=>String(n).padStart(2,'0')
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())
}
function selectedTrash(){
 return $$('.trash-list input[data-trash-id]:checked').map(box=>box.dataset.trashId)
}
function trashRows(){
 if(!data.trash.length)return '<p class="trash-empty">回收站是空的</p>'
 return '<div class="trash-tools"><label><input type="checkbox" data-trash-all>全选</label>'+
   '<span aria-live="polite"></span><button type="button" data-act="purge-selected" disabled>删除所选</button></div>'+
   '<div class="trash-rows">'+data.trash.map(item=>{
     const p=item.project,name=esc(p.name),id=esc(item.id)
     return '<div class="trash-row"><label><input type="checkbox" data-trash-id="'+id+'" aria-label="选择项目「'+name+'」">'+
       '<span><strong>'+name+'</strong><small>'+projectDetails(p)+'</small>'+
       '<small>删除于 '+trashTime(item.deletedAt)+'</small><small>到期于 '+trashTime(Plan.expiresAt(item))+'</small></span></label>'+
       '<div class="trash-actions"><button type="button" data-act="restore-project" data-value="'+id+'" aria-label="恢复项目「'+name+'」">'+icon('undo')+'恢复</button>'+
       '<button type="button" data-act="purge-one" data-value="'+id+'" aria-label="永久删除项目「'+name+'」" title="永久删除">'+icon('delete')+'删除</button></div></div>'
   }).join('')+'</div>'
}
function updateTrashSelection(){
 const all=modal.querySelector('[data-trash-all]')
 if(!all)return
 const count=selectedTrash().length,total=data.trash.length
 all.checked=count===total
 all.indeterminate=count>0&&count<total
 modal.querySelector('.trash-tools span').textContent='已选 '+count+' / '+total
 btn('purge-selected').disabled=!count
}
function refreshTrashRows(){
 const list=modal.querySelector('.trash-list')
 if(!modal.open||!list)return
 const selected=new Set(selectedTrash()),offset=list.querySelector('.trash-rows')?.scrollTop||0
 list.innerHTML=trashRows()
 for(const box of list.querySelectorAll('[data-trash-id]'))box.checked=selected.has(box.dataset.trashId)
 const rows=list.querySelector('.trash-rows')
 if(rows)rows.scrollTop=offset
 updateTrashSelection()
}
modal.addEventListener('change',e=>{
 if(!e.target.closest('.trash-list'))return
 if(e.target.hasAttribute('data-trash-all')){
   for(const box of modal.querySelectorAll('[data-trash-id]'))box.checked=e.target.checked
 }
 updateTrashSelection()
})
function confirmPurge(ids){
 if(!ids.length)return
 const selected=new Set(ids),items=data.trash.filter(o=>selected.has(o.id))
 if(items.length!==ids.length){syncTrash();return}
 const confirm=$('#purge-dialog'),error=confirm.querySelector('[role=alert]')
 error.textContent=''
 $('#purge-warning').textContent='将永久删除以下 '+items.length+' 个项目及其全部楼层、家具和方案。删除后无法恢复。'
 confirm.querySelector('ul').innerHTML=items.map(item=>'<li><strong>'+esc(item.project.name)+'</strong><small>删除于 '+trashTime(item.deletedAt)+'</small></li>').join('')
 confirm.querySelector('.linebtn').onclick=()=>confirm.close()
 confirm.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   let next
   try{next=Plan.purgeProjects(data,ids)}catch(err){
     syncTrash();error.textContent=err.message;return
   }
   if(!save(next)){error.textContent='无法保存更改，所选项目未删除。';return}
   data=next
   confirm.close();syncTrash();refreshTrashRows()
   modal.querySelector('[role=alert]').textContent=''
   modal.querySelector('.trash-feedback').textContent='已永久删除 '+items.length+' 个项目'
 }
 confirm.showModal()
}
function syncTrash(){
 clearTimeout(trashTimer)
 const now=Date.now(),live=Plan.liveTrash(data,now)
 if(live.length!==data.trash.length){
   data.trash=live
   // A background timer must not write an old tab's open projects back.
   try{
     const latest=JSON.parse(localStorage.getItem(storageKey))
     if(latest?.trash?.length){
       latest.trash=Plan.liveTrash(latest,now)
       localStorage.setItem(storageKey,JSON.stringify(latest))
     }
   }catch{notify('本地存储不可用，过期项目将在下次打开时清理')}
   refreshTrashRows()
 }
 for(const badge of $$('.trash-count'))badge.textContent=live.length||''
 if(live.length){
   const earliest=Math.min(...live.map(Plan.expiresAt))
   trashTimer=setTimeout(syncTrash,Math.min(earliest-now,2147483647))
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncTrash()})
function openTrash(){
 syncTrash()
 dialog('回收站','<p class="muted">项目从删除时起保留 3 天（72 小时），到期自动清理。</p>'+
   '<div class="trash-list">'+trashRows()+'</div><div class="trash-feedback" role="status"></div>')
 modal.classList.add('trash-dialog')
 updateTrashSelection()
}
function recoverProject(id){
 const old=Project(),item=data.trash.find(o=>o.id===id)
 let next
 try{next=Plan.restoreProject(data,id)}catch(e){
   syncTrash();modal.querySelector('[role=alert]').textContent=e.message;return
 }
 if(!save(next)){
   modal.querySelector('[role=alert]').textContent='无法保存，项目仍在回收站中。请检查浏览器存储空间。'
   return
 }
 data=next;modal.close();syncTrash()
 if(!old)showHome()
 notify('已恢复「'+item.project.name+'」')
}
function deleteProject(i){
 const p=data.homes[i],current=p===Project()
 if(!p)return
 const detail=projectDetails(p)+'和全部家具（含暂存）'
 const name=esc(p.name)
 dialog('删除项目','<div class="project-summary">'+icon('home')+'<strong>'+name+'</strong>'+
   (current?'<small>当前项目</small>':'')+'</div>'+
   '<p>将把 '+detail+'移入回收站。</p><div class="muted">3 天内可恢复，到期自动清理。已导出的文件会保留。</div>','确认删除',()=>{
     if(data.homes[i]!==p)return '项目列表已变动，请重新选择。'
     const next=Plan.removeProject(data,i)
     if(!save(next))return '无法保存更改，项目未删除。请检查浏览器的本地存储权限。'
     data=next
     if(current)showHome()
     syncTrash()
     notify('已移入回收站，3 天内可恢复')
   })
 modal.classList.add('confirm-delete')
 modal.querySelector('.dialog-end .linebtn').focus()
}
function rename(entity,isCopy=false){
 const name=isCopy?'方案 '+(H().plans.length+1):entity.name
 dialog(isCopy?'复制为新方案':'重命名',field('名称','name',name)+(isCopy?'<p class="muted">复制当前家具和位置，保留原方案以便随时对比。</p>':''),isCopy?'创建':'保存',v=>{
   if(isCopy){
     H().plans.push({name:v.name.trim(),items:clone(allItems())});H().active=H().plans.length-1;refresh(true)
   }else{entity.name=v.name.trim();if(entity===Project())for(const floor of entity.levels)floor.name=entity.name;refresh()}
   save()
 })
}
function houseInfo(){
 const h=H()
 dialog('户型与楼层','<div class="info"><div class="space"><strong>'+esc(h.levelName)+'</strong>'+icon(h.locked?'lock':'unlock')+'</div><div class="space">'+Geo.round(h.w)+' × '+Geo.round(h.d)+' cm <span>室内 '+Plan.area(h).toFixed(1)+' m²</span></div></div>'+
  '<p class="muted">'+(h.locked?'户型已锁定。解锁后可调整房间、院落、楼梯、墙体和门窗。':'可继续编辑户型，也可以锁定当前结构。')+'</p>'+
  '<button type="button" class="primary" data-act="structure">'+icon('edit')+(h.locked?'解锁并编辑户型':'编辑户型')+'</button>'+
  (h.locked?'':entry('secure','锁定户型','lock'))+'<hr>'+entry('level-add','添加楼层','plus')+entry('level-copy','复制本层户型','copy')+entry('new','新建项目','home'))
}
function levelForm(duplicate){
 const p=Project(),h=H()
 dialog(duplicate?'复制本层户型':'添加楼层',field('楼层名称','name',(p.levels.length+1)+' 层')+
   (duplicate?'<p class="muted">保留本层的墙体、门窗和院落。家具和跨层楼梯不复制。</p>':'<div class="row">'+field('宽度 cm','w',Math.max(100,Math.round(h.w)),100,20000)+field('进深 cm','d',Math.max(100,Math.round(h.d)),100,20000)+'</div><p class="muted">新楼层可独立绘制轮廓、院子和隔墙。在「3D 布局」的「楼梯」中选择已有楼层进行连接。</p>'),'添加楼层',v=>{
    if(p.levels.some(f=>f.levelName===v.name.trim()))return '请为新楼层填写不同的名称。'
    const floor=duplicate?Plan.blankCopy(h,v.name.trim()):Plan.custom(p.name,+v.w,+v.d,[])
    floor.levelName=v.name.trim();floor.id=Plan.uid();floor.locked=false
    floor.plans=[{name:'方案一',items:[]}];floor.active=0;floor.baseline=[]
    if(!duplicate){floor.layout=Rooms.create(floor.w,floor.d);floor.rooms=Rooms.blockInfo(floor.layout)}
    p.level=p.levels.push(floor)-1;Stairs.bind(p);preview=false;save();refresh(true)
    notify('已添加楼层，点击「编辑户型」调整结构')
   })
}
function transfer(f){
 const p=Project()
 dialog('移动到其他楼层','<label>目标楼层<select name="level">'+options(p.levels.map((h,i)=>[i,h.levelName+' · '+h.plans[h.active].name]).filter(([i])=>i!==p.level))+'</select></label><p class="muted">家具会移动到目标楼层当前方案的空位。其他方案不变。</p>','移动',v=>{
   const h=p.levels[+v.level],list=h.plans[h.active].items
   const next={...clone(f),id:Plan.uid(),x:h.w/2,y:h.d/2}
   delete next.layer
   if(!Plan.emptySpot(h,list.filter(visible),next,{...next}))return '目标楼层空间不足，请先腾出位置。'
   scheme().items=allItems().filter(a=>a!==f);list.push(next)
   p.level=+v.level;save();refresh(true);find(next.id)
 })
}
function knobAt(p){
 const f=pick()
 if(tool!=='select'||!f||f.locked)return
 const near=Floor.knobs(f,view.scale).map(k=>({...k,dist:Geo.distance(k.p,[p.x,p.y])*view.scale})).sort((a,b)=>a.dist-b.dist)[0]
 return near&&near.dist<=(near.rotate?14:8)?near:undefined
}
function knobCursor(k,f){
 if(k.rotate)return 'grab'
 const [x,y]=k.grip
 return ['ew','nwse','ns','nesw'][Math.round(angle(Math.atan2(y,x)*180/Math.PI+f.a)/45)%4]+'-resize'
}
function angleForm(f){
 dialog('自由旋转','<div class="angle-view"><img alt="" src="'+images[f.type+'-top']+'"></div>'+
  field('旋转角度 °','a',Geo.round(f.a),-36000,36000,.01)+'<input type="range" value="'+f.a+'" min="0" max="360" step="0.1" aria-label="拖动旋转角度">'+
  '<p class="muted">也可以在平面图上直接拖动家具上方的橙色旋转手柄。</p>','确定',v=>{
    const n={...f,a:angle(+v.a)}
    if(!Plan.safe(H(),n))return '旋转后超界或碰到墙体、楼梯出入口，请先移动家具。'
    change(()=>Object.assign(f,n))
  })
 const slider=modal.querySelector('[type=range]'),input=modal.querySelector('[name=a]'),el=modal.querySelector('.angle-view img')
 el.style.aspectRatio=f.w+'/'+f.d
 if(f.shape){
   el.removeAttribute('src');el.style.background='#'+f.color
   el.style.clipPath='polygon('+f.shape.map(([x,y])=>x*100+'% '+y*100+'%').join(',')+')'
   el.style.width=Math.min(110,110*f.w/f.d)+'px';el.style.height=Math.min(110,110*f.d/f.w)+'px'
 }
 const show=()=>el.style.transform='rotate('+(+input.value||0)+'deg)'
 input.oninput=()=>{slider.value=angle(+input.value);show()}
 slider.oninput=()=>{input.value=slider.value;show()};show()
}
function thumbnail(f){
 if(!f.shape)return '<img src="'+images[f.type+'-icon']+'" alt="">'
 const points=f.shape.map(([x,y])=>x*f.w+','+y*f.d).join(' ')
 return '<span class="shape-thumb"><svg viewBox="0 0 '+f.w+' '+f.d+'"><polygon points="'+points+'" fill="#'+f.color+'"/></svg></span>'
}


function conflicts(){
 const msg=issues.length?'点击条目定位家具。存在冲突的家具会在平面图中标红。':'当前没有需要处理的摆放冲突。'
 dialog('摆放检查','<p>'+esc(msg)+'</p>'+issues.map(p=>'<button class="list-action" data-act="find" data-value="'+p.f.id+'"><span>'+esc(p.f.name+(p.p?' 与 '+p.p.name:''))+'</span><small class="danger">'+p.text+'</small>'+icon('right')+'</button>').join('')+'<p class="muted">按家具占地轮廓和门扇扇形区域检查，任一家具开启「允许重叠」，就可以和其他家具叠放。地毯默认开启。墙体、开门范围和楼梯入口仍按原规则检查。请用测距工具核实通道、柜门和抽屉的预留空间。</p>')
}
function compare(){
 const all=[...H().plans,{name:'初始摆放',items:H().baseline}]
 const possibilities=all.map((p,i)=>[i,p.name])
 function card(n,i){return '<div><select aria-label="'+(n==='left'?'左':'右')+'侧方案" id="'+n+'-sel">'+options(possibilities,i)+'</select><canvas id="'+n+'-view"></canvas><div class="muted" id="'+n+'-details"></div></div>'}
 const other=H().plans.length>1?(H().active===0?1:0):all.length-1
 dialog('方案对比','<div class="row">'+card('left',other)+card('right',H().active)+'</div><p class="muted">选择两套摆放查看差异。初始摆放是项目创建时的家具位置。</p>','打开右侧方案',()=>{
   const id=+$('#right-sel').value
   if(id===all.length-1){H().plans.push({name:'初始摆放副本',items:clone(H().baseline)})}
   H().active=id;preview=false;save();refresh(true)
 },true)
 for(const n of ['left','right']){
   const s=$('#'+n+'-sel'),el=$('#'+n+'-view')
   s.onchange=()=>{
     const p=all[+s.value],display=p.items.filter(visible),bad=Plan.problems(H(),display)
     el.width=1040;el.height=720
     Floor.draw(el.getContext('2d'),H(),display,Floor.fit(el.width,el.height,H(),false),{labels:false,dim:false,issues:bad})
     $('#'+n+'-details').textContent=display.length+' 件家具 · '+(bad.length?bad.length+' 处冲突':'无摆放冲突')
   };s.onchange()
 }
}
function help(){
 const keys=[['选择 / 框选 / 测距','V / B / M'],['平移画板','空格 + 拖动'],['加选或移出选择','Shift + 单击'],['旋转家具 / 删除','R / Delete'],['微调 1 cm / 10 cm','方向键 / Shift + 方向键'],['开启或关闭吸附','S'],['复制选中的家具','Ctrl + D'],['撤销 / 重做','Ctrl + Z / Ctrl + Y'],['适应窗口 / 退出工具','F / Esc']]
 dialog('使用帮助','<p>点击左上角项目名称可新建户型或切换项目。点击项目右侧的垃圾桶，核对名称和方案数量后确认删除。3 天内可从项目菜单或空白首页的「回收站」恢复。回收站内可单独删除，也可勾选多个或全选后删除。永久删除后无法恢复。点击画布左上方可解锁编辑。通过右上方楼层菜单添加、复制和切换楼层。单击或拖动家具加入平面图，选中后可以直接输入中心 X、Y，按回车定位。点击家具名称修改尺寸。</p><p>从空白处拖框，或先点「框选」从任意位置起拖。完整框住物体后，拖动可一起移动，单击可单独编辑。按住 Shift 单击可加选或移出。编辑户型时选结构，锁定后只选家具。</p><p>单选家具、房间或院落，打开「允许重叠」，其他形状就能叠放在它上方或下方。用「上移一层」「下移一层」调整遮挡顺序，双箭头可置顶或置底。按住 Alt 单击重叠处可依次选择下方形状。图层顺序只影响平面图。</p><p>新建户型时，从上方插入房间或自绘形状。拖动房间拼接，拖边缩放，右侧可分别修改房名、长宽和四面墙厚。默认墙厚、四面墙厚和隔墙厚度均可设为 0 cm，此时不留墙体，家具能跨过贴合的边界。选「门」点墙放置，再拖两端调宽。点击「楼梯」可选直梯、L 形梯、U 形梯或自绘路径。平面图中先保存为待连接形状，不会创建楼层。点击空白处取消选择，修改尺寸保留画布视角。完成后锁定户型。</p><p>在「3D 布局」中点「楼梯」，先选「放入房间」和「连接楼层」，再点梯型，已有两层会直接连接。已有待连接楼梯可用「移入房间」重新放置，再点「连接到」或选择楼层。用「定位下端」「定位上端」在各层俯视图点选入口，或拖动画面中的圆点。连接后须留空两层入口。用「楼层显示」勾选要看的楼层，或切换当前编辑层。列表从高到低排列，1F 是最底层。点楼层右侧的箭头可调整上下顺序，户型、家具和楼梯入口随楼层移动，楼层名称保留。点「解锁编辑」调整结构，完成并锁定后可拖动当前层家具。拖动空白处或按住右键旋转视角，按空格拖动平移，滚轮缩放。</p><p>拖动家具时会显示中心和边缘对齐线。按 S 开关吸附，按住 Alt 临时关闭参考线和吸附。拖动橙色圆柄自由旋转，拖动边角缩放。按住 Shift 可每 15° 旋转或等比缩放。空间不足时，选中家具暂存，稍后在「已摆放」中放回。点击左下角的 ＋ 复制方案，再试试其他摆法。项目会自动保存在当前浏览器，导出方案文件可备份或换设备继续编辑。</p><div class="info">'+keys.map(([n,k])=>'<div class="space">'+n+'<kbd>'+k+'</kbd></div>').join('')+'</div><p class="muted">空格拖动画布，滚轮缩放。默认自由移动，S 切换吸附。3D 布局仅供参考，尺寸请以实测为准。</p>')
}
function download(url,ext){
 const link=document.createElement('a')
 link.href=url;link.download=Project().name+'-'+(ext==='png'?H().levelName+'-':'')+scheme().name+'.'+ext;link.click()
 if(url.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function exportImage(){
 const el=document.createElement('canvas')
 el.width=2400;el.height=1680
 const c=el.getContext('2d')
 c.fillStyle='white';c.fillRect(0,0,2400,1680)
 c.fillStyle='#282a27';c.font='600 44px Microsoft YaHei';c.fillText(Project().name+' · '+H().levelName+'   /   '+scheme().name,86,98,1650)
 c.textAlign='right';c.font='31px Microsoft YaHei';c.fillText('挪家   ·   '+Plan.area(H()).toFixed(1)+' m²   /   '+items().length+' 件家具',2314,98)
 if(preview){
   const tmp=document.createElement('canvas')
   tmp.width=2220;tmp.height=1480
   Spatial.render(tmp,SceneEditor.scene(),1,2)
   c.drawImage(tmp,90,130)
 }else{
   c.save();c.translate(85,135);c.scale(2,2)
   Floor.draw(c,H(),items(),Floor.fit(1115,735,H(),opt.dim,15,13),{...opt,paper:'#fff',issues});c.restore()
 }
 el.toBlob(blob=>blob?download(URL.createObjectURL(blob),'png'):notify('导出图片失败，请稍后重试'))
}
$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  if(file.size>8e6)throw Error()
  const h=Plan.readProject(JSON.parse(await file.text()))
  openHome(h);notify('已导入为独立项目')
 }catch{notify('文件格式或尺寸无效，请选择挪家导出的 JSON 文件')}
 e.target.value=''
}
function act(a,el,v,extend=false){
 if(menu.contains(el)||!['project','export','schemes','more','layers','levels','members','scene-floors'].includes(a))closeMenu()
 if(a==='close'){modal.close();return}
 if(modal.open&&['new','rename-home','find'].includes(a))modal.close()
 if(!SceneEditor.editing()){
   if(a==='trash'){openTrash();return}
   if(a==='restore-project'){recoverProject(v);return}
   if(a==='purge-one'){confirmPurge([v]);return}
   if(a==='purge-selected'){confirmPurge(selectedTrash());return}
   if(a==='import'){$('#file').click();return}
   if(a==='new'){side(false);designer({fresh:true});return}
   if(a==='villa'){openHome(Plan.villa());return}
   if(a==='demo'){openHome(Plan.demo());return}
 }
 if(!Project())return
 const f=pick(),h=H()
 if(a.startsWith('scene-')){SceneEditor.action(a.slice(6),el,v);return}
 if(preview&&a==='house'){if(SceneEditor.editing())SceneEditor.end(true);else SceneEditor.begin();return}
 if(SceneEditor.editing()){
   if(['undo','redo'].includes(a)){SceneEditor.historyMove(a==='redo');return}
   if(!['fit','reset','minus','plus','fullscreen','help','three'].includes(a)){notify('请先完成或取消本次户型编辑');return}
 }
 if(preview&&a==='select'){showSelection([]);return}
 if(['select','box','measure','plan'].includes(a))mode(a==='plan'?'select':a)
 if(a==='three'&&!preview){
   preview=true;tool='select';measure=hover=null;showSelection([]);SceneEditor.init();toolState();fit();side(false)
 }
 if(a==='mobile')side(!document.body.classList.contains('open-side'))
 if(a==='project'){projectMenu(el);return}
 if(a==='delete-project'){deleteProject(+v);return}
 if(a==='home'&&data.current!==+v){data.current=+v;openHome()}
 if(a==='house')houseInfo()
 if(a==='structure'){
   if(modal.open)modal.close()
   side(false);designer()
 }
 if(a==='secure'){h.locked=true;modal.close();save();refresh();notify('户型已锁定')}
 if(a==='levels')pop(el,'<p>切换楼层</p>'+Project().levels.map((l,i)=>entry('go-level',(Project().levels.length>1?(i+1)+'F · ':'')+l.levelName,'layers',i,i===Project().level)).reverse().join('')+
   '<hr>'+entry('level-add','添加楼层','plus')+entry('level-copy','复制本层户型','copy')+entry('level-rename','楼层重命名','edit')+
   (Project().levels.length>1?entry('level-remove','移除当前楼层','delete'):''))
 if(a==='go-level'){Project().level=+v;save();refresh(true)}
 if(a==='level-add'||a==='level-copy'){if(modal.open)modal.close();levelForm(a==='level-copy')}
 if(a==='level-rename')dialog('楼层重命名',field('楼层名称','name',h.levelName),'保存',v=>{h.levelName=v.name.trim();save();refresh()})
 if(a==='level-remove'&&Project().levels.length>1)dialog('移除楼层','确认移除「'+esc(h.levelName)+'」及其所有方案和家具？'+(h.stairs?.length?'相连的 '+h.stairs.length+' 部楼梯也将从所连接的楼层移除。':'')+'此操作无法撤销，建议先导出备份。','确认移除',()=>{
   SceneEditor.removeLevel(Project());save();refresh(true)
 })
 if(a==='sketch'){side(false);designer({furniture:Plan.item('box',h.w/2,h.d/2,0,150,100)})}
 if(a==='reshape'){
   const form=modal.querySelector('form')
   if(!form.reportValidity())return
   const values=Object.fromEntries(new FormData(form)),old=values.type?null:f
   const obj=old?{...old}:Plan.item(values.type,h.w/2,h.d/2)
   Object.assign(obj,{allowOverlap:!!values.allowOverlap,w:+values.w,d:+values.d,height:+values.height,name:values.name.trim(),a:angle(+(values.a||0))})
   if(old){obj.x=+values.x;obj.y=+values.y}
   modal.close();designer({furniture:obj,original:old})
 }


 if(a==='rename-home')rename(Project())
 if(a==='rename-scheme')rename(h.plans[+v])
 if(a==='add-plan')rename(scheme(),true)
 if(a==='schemes')pop(el,'<p>布局方案</p>'+h.plans.map((p,i)=>'<div class="row">'+entry('scheme',p.name,'stack',i,i===h.active)+'<button data-act="rename-scheme" data-value="'+i+'" title="重命名">'+icon('edit')+'</button></div>').join('')+'<hr>'+entry('add-plan','复制为新方案','plus')+entry('baseline','记录当前为初始摆放','copy'))
 if(a==='baseline')dialog('记录初始摆放','今后对比方案时，将用当前位置作为初始摆放。原来的初始摆放会被替换。','确认记录',()=>{h.baseline=clone(allItems());save()})
 if(a==='scheme'&&h.active!==+v){h.active=+v;save();refresh(true)}
 if(a==='help')help()
 if(a==='compare')compare()
 if(a==='export')pop(el,entry('png',preview?'导出预览图 PNG':'导出平面图 PNG','image')+entry('json','导出方案文件 JSON','file'))
 if(a==='png')exportImage()
 if(a==='json')download(URL.createObjectURL(new Blob([JSON.stringify(Project())],{type:'application/json'})),'json')
 if(a==='checks')conflicts()
 if(a==='library'||a==='placed'){tab=a;cat='全部';search=$('#search').value='';renderList(true)}
 if(a==='cat'){cat=v;renderList(true)}
 if(a==='more'){
   const more=tab==='placed'?[...new Set(items().map(f=>Plan.roomOf(h,f)))].slice(3):['书房','装饰','厨卫']
   pop(el,more.map(t=>entry('cat',t,null,t,t===cat)).join(''))
 }
 if(a==='find'){
   if(extend&&!preview&&tool==='select')showSelection(Marquee.extend(selectedIds(),[v],true))
   else find(v,true)
 }
 if(a==='members')pop(el,'<p>选中的家具</p>'+groupItems().map(o=>entry('find',o.name,o.locked?'lock':'',o.id)).join(''))
 if(a==='overlap'||a.startsWith('layer-')){
   const batch=f?[f]:groupItems()
   if(!batch.length)return
   if(a==='overlap'){
     const enable=!batch.every(Geo.allows)
     change(()=>Geo.setOverlap(batch,enable))
   }else change(()=>Geo.reorder(Plan.furnitureLayers(items()),batch,a.slice(6)))
   return
 }
 if(a==='custom')edit()
 if(a==='undo')step(undo,redo)
 if(a==='redo')step(redo,undo)
 if(a==='snap'){snap=!snap;toolState();notify(snap?'已开启智能吸附':'已关闭智能吸附')}
 if(a==='layers')pop(el,[['labels','房间名称与面积'],['dim','户型尺寸'],['dots','画布网格'],['guides','家具对齐参考线']].map(([k,t])=>entry('layer',t,null,k,opt[k])).join(''))
 if(a==='layer'){opt[v]=!opt[v];stage.classList.toggle('plain',!opt.dots);requestDraw()}
 if(a==='fit'||a==='reset')fit()
 if(a==='minus'||a==='plus')scale(zoom*(a==='plus'?1.2:1/1.2))
 if(a==='fullscreen'){
  const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  action.catch(()=>notify('浏览器不支持全屏模式'))
 }
 if(a==='restore'){
   const old=allItems().find(p=>p.id===v&&p.stored)
   if(!old)return
   const next={...old,stored:false}
   if(!Plan.emptySpot(h,items(),next,old)){notify('没有可用空位，请先腾出空间');return}
   change(()=>Object.assign(old,next));find(v,true);return
 }
 if(!f)return
 if(a==='edit')edit(f)
 if(a==='copy')add({...f,id:Plan.uid(),x:f.x+20,y:f.y+20,locked:false,layer:undefined})
 if(a==='lock'||a==='unlock')change(()=>f.locked=!f.locked)
 if(f.locked)return
 if(a==='store'){
   selected=hover=null;tab='placed';cat='全部';search=$('#search').value=''
   change(()=>f.stored=true);inventory.scrollTop=0;notify('已暂存，可在「已摆放」中放回')
 }
 if(a==='delete')change(()=>{scheme().items=allItems().filter(p=>p!==f);selected=null;hover=null})
 if(a==='rotate')angleForm(f)
 if(a==='transfer')transfer(f)
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]')
 if(el&&!el.disabled)act(el.dataset.act,el,el.dataset.value,extendKey(e))
 else if(!menu.contains(e.target))closeMenu()
})
document.addEventListener('pointerdown',e=>{
 if(!menu.contains(e.target)&&!menuAnchor?.contains(e.target))closeMenu()
})
document.addEventListener('fullscreenchange',()=>btn('fullscreen').innerHTML=icon(document.fullscreenElement?'collapse':'expand'))
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()})
document.addEventListener('keydown',e=>{
 if(modal.open||!Project())return
 if(e.key==='Escape'){
   if(document.activeElement===$('#search')){$('#search').blur();return}
   if(!menu.hidden){closeMenu();return}
   const wasDragging=!!gesture
   pointerUp(null,true);side(false)
   if(SceneEditor.editing()){if(!wasDragging)SceneEditor.deselect()}
   else if(preview)showSelection([])
   else mode('select')
   return
 }
 if(e.target.matches('input,select,textarea'))return
 if(e.code==='Space'&&!e.target.closest('.project-list,.open-trash')){e.preventDefault();if(!gesture){space=true;toolState()}return}
 if(gesture)return
 const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase()
 if(k==='/'&&!ctrl){e.preventDefault();side(true);$('#search').focus();return}
 const action=ctrl?{z:e.shiftKey?'redo':'undo',y:'redo',d:'copy'}[k]:{v:'select',b:'box',m:'measure',r:'rotate',s:'snap',delete:'delete',backspace:'delete',f:'fit','+':'plus','=':'plus','-':'minus'}[k]
 if(action){e.preventDefault();act(action);return}
 const f=pick()
 if(groupIds.length&&k.startsWith('arrow')){
   e.preventDefault()
   const batch=groupItems()
   if(!permitted(batch))return
   const base=clone(batch),before=clone(allItems()),n=e.altKey?.1:e.shiftKey?10:1
   moveBatch(batch,base,n*((k==='arrowright')-(k==='arrowleft')),n*((k==='arrowdown')-(k==='arrowup')))
   finishBatch({base,batch,before},false)
 }
 if(f&&!f.locked&&k.startsWith('arrow')){
   e.preventDefault()
   const n=e.altKey?.1:e.shiftKey?10:1,other={...f}
   other.x+=n*((k==='arrowright')-(k==='arrowleft'));other.y+=n*((k==='arrowdown')-(k==='arrowup'))
   if(Plan.safe(H(),other))change(()=>Object.assign(f,other))
 }
})
document.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;if(gesture?.kind==='pan')pointerUp(null,true);toolState()}})
Floor.ready.then(requestDraw)
refresh(true);save();syncTrash()
