/* Floor and furniture outline editor. All changes stay in a draft until save. */
function designer(options={}){
 const {fresh=false,furniture=null,original=null}=options
 const art=!!furniture,source=fresh&&!art?Plan.custom('我的家',700,480,[]):H()
 let g=art?{outline:(furniture.shape||Geo.shape('rect')).map(([x,y])=>[x*furniture.w,y*furniture.d]),walls:[],openings:[],yards:[]}:
   fresh?Rooms.create():Plan.layoutOf(source)
 const project=art?null:fresh?Plan.houseProject(source):Project()
 const level=project?.level||0
 if(!art)g.stairs=clone(source.stairs||[])
 let hand=false
 const stair=()=>sel.kind==='stairs'?g.stairs[sel.i]:null
 if(g.blocks)g.blocks.forEach((r,i)=>Rooms.joinSides(g,i))
 const defaultSel=()=>g.blocks?{kind:'room',i:0}:{kind:'body'}
 let placeWidth={door:90,window:120},lastSelection=''
 let customView=false,initialScale=1
 let sel=art?defaultSel():{kind:'none'},tool='select',trace=[],hoverAt,drag=null,undo=[],redo=[],view,confirmSave=''
 const title=art?(original?'调整家具形状':'绘制家具'):(fresh?'新建户型':'编辑户型 · '+source.levelName)
 const command=(id,text,ic='',title='')=>'<button type="button" data-do="'+id+'" title="'+esc(title||text)+'">'+(ic?icon(ic):'')+text+'</button>'
 const tools=command('select','选择','pointer')+(art?'':command('box','框选','boxSelect','从任意位置框选多个结构'))+command('draw',art?'自绘':'画轮廓','edit')+
   (art?'':command('wall','隔墙')+command('door','门')+command('window','窗')+command('stairs','楼梯')+command('yard','画院子'))+
   '<i class="divider"></i>'+command('undo','','undo','撤销')+command('redo','','redo','重做')+command('fit','','fit','适应画布')
 const html='<section class="studio"><div class="draft-area"><div class="draft-tools">'+tools+'</div>'+
  (art?'':'<div class="shape-strip"></div>')+
  '<div class="draft-stage"><canvas aria-label="'+(art?'家具形状编辑画布':'户型编辑画布')+'"></canvas><div class="draft-zoom"><output title="当前缩放比例"></output>'+command('minus','','minus','缩小')+command('plus','','plus','放大')+'</div></div>'+
  '<div class="draft-tip"></div></div><div class="inspector">'+
  field(art?'家具名称':fresh?'项目名称':'楼层名称','name',art?furniture.name:fresh?'我的家':source.levelName)+
  (art?overlapField(furniture)+'<div class="row"><label>颜色<input type="color" name="color" value="#'+(furniture.color||'dfad78')+'"></label>'+field('高度 cm','height',furniture.height||70,1,1000,.01)+'</div>':'')+
  '<div class="draft-props"></div>'+
  (art?'<div class="row">'+(original?field('中心 X','x',Geo.round(furniture.x),-25000,25000,.01)+field('中心 Y','y',Geo.round(furniture.y),-25000,25000,.01):'')+field('角度 °','a',Geo.round(furniture.a),-36000,36000,.01)+'</div>':
    '<div class="quick-add">'+command('front','前院','plus')+command('back','后院','plus')+command('body','选中房屋')+'</div><label class="relock"><input type="checkbox" name="relock" checked> 完成后锁定户型</label>')+
  '<div class="draft-note"></div></div></section>'
 dialog(title,html,art?(original?'保存家具':'添加家具'):'完成并锁定',submit,true)
 modal.className='wide studio-modal'
 const root=modal.querySelector('.studio'),board=root.querySelector('canvas'),c=board.getContext('2d'),props=root.querySelector('.draft-props')
 const form=modal.querySelector('form'),get=name=>form.elements.namedItem(name)
 const button=id=>root.querySelector('[data-do="'+id+'"]')
 const box=()=>board.getBoundingClientRect()
 const room=()=>sel.kind==='room'?g.blocks[sel.i]:null
 const poly=()=>sel.kind==='yard'?g.yards[sel.i]?.points:room()?.points||g.outline
 const shapeSel=()=>['body','yard','room'].includes(sel.kind)
 const keyFor=()=>sel.kind==='yard'?'y'+sel.i+'.':room()?'r'+sel.i+'.':'b'
 const num=(key,label,val,min=-20000,max=20000)=>'<label>'+label+'<input required type="number" step="any" data-prop="'+key+'" value="'+Geo.round(val)+'" min="'+min+'" max="'+max+'"></label>'
 const row=(...fields)=>'<div class="row">'+fields.join('')+'</div>'
 const msg=t=>{root.querySelector('.draft-note').textContent=t}
 const clearError=()=>{msg('');modal.querySelector('[role=alert]').textContent='';confirmSave=''}
 const snapPoint=(p,precise=false)=>{
   const unit=precise?.01:art?1:5
   const q=p.map(x=>Geo.round(Math.round(x/unit)*unit))
   if(!art&&!precise){
     const anchors=[...Geo.allPoints(g),...g.walls.flatMap(w=>[w.a,w.b]),...trace]
     const close=anchors.find(a=>Geo.distance(p,a)<7/view.s&&(!drag||a!==drag.ignore))
     if(close)return close.slice()
     const refs=[...trace]
     if(drag?.kind==='corner'){
       const a=poly()
       refs.push(a[(sel.v+a.length-1)%a.length],Geo.next(a,sel.v))
     }
     for(const dim of [0,1]){
       const ref=refs.filter(a=>Math.abs(p[dim]-a[dim])*view.s<5).sort((a,b)=>Math.abs(a[dim]-p[dim])-Math.abs(b[dim]-p[dim]))[0]
       if(ref)q[dim]=ref[dim]
     }
     if(tool==='wall'||drag?.kind==='end'){
       const near=Geo.pieces(g).filter(e=>tool==='wall'||e.key!=='i'+sel.i).map(e=>Geo.nearest(e.a,e.b,p)).sort((a,b)=>a.dist-b.dist)[0]
       if(near&&near.dist<9/view.s)return near.p
     }
   }
   return q
 }
 function fit(){
   const outer=g.blocks?Geo.pieces(g).filter(e=>e.room!=null).flatMap(e=>Geo.band(e)):[]
   const stairPoints=(g.stairs||[]).flatMap(s=>Stairs.parts(s).flat())
   const b=Geo.bounds([...outer,...Geo.allPoints(g),...stairPoints,...g.walls.flatMap(w=>[w.a,w.b])]),r=box()
   const s=Math.max(.0001,Math.min((r.width-94)/(b.w||1),(r.height-96)/(b.d||1)))
   customView=false;initialScale=s
   view={s,x:r.width/2-s*b.cx,y:r.height/2-s*b.cy}
   draw()
 }
 const map=p=>[view.x+p[0]*view.s,view.y+p[1]*view.s]
 const unmap=p=>[(p[0]-view.x)/view.s,(p[1]-view.y)/view.s]
 const point=e=>[e.clientX-box().left,e.clientY-box().top]
 function scale(f,p=[box().width/2,box().height/2]){
   if(view.s*f>200||view.s*f<.001)return
   customView=true
   view={x:p[0]-(p[0]-view.x)*f,y:p[1]-(p[1]-view.y)*f,s:view.s*f};draw()
 }
 function state(){return {g:clone(g),sel:{...sel}}}
 function commit(previous){
   if(JSON.stringify(previous.g)!==JSON.stringify(g)){
     undo.push(previous);redo=[]
     if(undo.length>80)undo.shift()
   }
   clearError()
 }
 function update(fn,refit=false){
   const before=state()
   fn();commit(before);sync();if(refit&&!customView)fit()
 }
 function resetTool(){
   tool='select';trace=[];hoverAt=null;drag=null
 }
 function historyMove(from,to){
   if(trace.length){trace.pop();sync();return}
   if(!from.length)return
   to.push(state());({g,sel}=from.pop());resetTool();clearError();sync()
 }
 function ribbon(){
   if(art)return
   button('draw').innerHTML=icon('edit')+(g.blocks?'自绘房间':'画轮廓')
   button('body').textContent=button('body').title=g.blocks?'首个房间':'选中房屋'
   button('draw').title=g.blocks?'自绘房间':'画轮廓'
   const strip=root.querySelector('.shape-strip')
   if(!g.blocks){
     strip.innerHTML=command('convert','改用房间拼接','plus')+'<span>保留现有轮廓、隔墙和门窗，可继续添加房间。</span>'
     return
   }
   const buttons=Object.entries(Rooms.templates).map(([key,[title,,w,d]])=>{
     const k=23/Math.max(w,d)
     const points=Geo.shape(key,w*k,d*k).map(([x,y])=>[x+13-w*k/2,y+13-d*k/2].join(',')).join(' ')
     return '<button type="button" data-do="add-'+key+'" draggable="true" title="插入'+title+'，也可拖到画布"><svg viewBox="0 0 26 26" aria-hidden="true"><polygon points="'+points+'"/></svg>'+title+'</button>'
   })
   strip.innerHTML='<span>插入</span>'+buttons.join('')+'<label>默认墙厚 <input required type="number" min="0" max="150" step="any" data-prop="defaultWall" value="'+(g.defaultWall??12)+'"> cm</label>'
 }
 const stairLabel=s=>s.draft?'待连接':(s.upper?'下行至 ':'上行至 ')+esc(project.levels[Stairs.destination(s,level)].levelName)
 function stairButtons(){
   const symbols={straight:'M3 12H28l-5-5m5 5-5 5',elbow:'M4 20V5h22l-5-4m5 4-5 5',return:'M4 5h22v14H4l5-5m-5 5 5 4'}
   return '<div class="stair-choices">'+Object.entries(Stairs.templates).map(([key,[label]])=>
     '<button type="button" data-do="stair-'+key+'"><svg viewBox="0 0 32 25" aria-hidden="true"><path d="'+symbols[key]+'"/></svg>'+label+'</button>').join('')+'</div>'
 }
 function stairList(){
   return '<div class="space-list">'+g.stairs.map((s,i)=>command('pick-stair-'+i,'<span>楼梯 '+(i+1)+'</span><small>'+stairLabel(s)+' · '+Geo.round(s.width)+' cm</small>','','选择楼梯 '+(i+1))).join('')+'</div>'
 }
 function stairFields(s){
   let html='<div class="room-heading"><strong>楼梯 '+(sel.i+1)+'</strong><span class="room-area">'+stairLabel(s)+'</span></div>'+
       '<div class="stair-info">'+(s.draft?'保存后进入 3D 布局 → 楼梯，选择已有楼层并定位两个入口。':'可在 3D 布局里调整连接和上下入口。')+'</div>'
   html+=row(num('sw','梯宽 cm',s.width,10,2000),num('sa','上行首段 °',Stairs.direction(s),-36000,36000))
   html+=row(num('sl','下层平台深 cm',s.lowerDepth,10,2000),num('su','上层平台深 cm',s.upperDepth,10,2000))
   html+='<div class="quick-add">'+command('rotate-stair','转 90°','rotate')+command('reverse-stair','调换两端')+command('remove','删除','delete')+'</div>'
   const v=sel.v??(s.upper?s.points.length-1:0),p=s.points[v]
   html+='<div class="room-heading"><strong>路径点</strong><select aria-label="选择路径点" data-prop="vertex">'+
     optionsList(s.points.map((_,j)=>[String(j),j===0?'下层入口':j===s.points.length-1?'上层入口':'转角 '+j]),String(v))+'</select></div>'+
     row(num('stairX','中心 X (cm)',p[0],-100000,100000),num('stairY','中心 Y (cm)',p[1],-100000,100000))+
     '<div class="quick-add">'+command('insert-bend','插入转角','plus')+(v>0&&v<s.points.length-1?command('drop-bend','删除转角','minus'):'')+'</div>'+
     '<p class="muted">拖圆点调整路径，拖梯段整体移动。连接后只占用本层入口。上行首段角度从向右起顺时针计算。</p>'
   return html
 }
 function newStair(s){
   update(()=>{
     resetTool()
     sel={kind:'stairs',i:g.stairs.push(s)-1,v:s.upper?s.points.length-1:0}
   })
 }
 function insertStair(key){
   const zones=g.blocks?g.blocks.map(r=>r.points):[g.outline]
   const b=Geo.bounds(room()?.points||zones.slice().sort((a,b)=>Math.abs(Geo.area(b))-Math.abs(Geo.area(a)))[0])
   newStair(Stairs.fitPreset(key,b))
 }
 function otherLevel(s){
   if(s.draft)return null
   const h=project.levels[Stairs.destination(s,level)]
   if(!h)return null
   const d=Geo.sub(Stairs.origin(h),Stairs.origin(source))
   return {h,d}
 }
 function stairError(){
   if(!g.stairs?.length)return ''
   const draft={layout:{...g}},pads=[]
   for(const [i,s] of g.stairs.entries()){
     const err=Stairs.check(s)
     if(err)return '楼梯 '+(i+1)+' · '+err
     if(s.draft)continue
     const here=Stairs.landing(s),there=Stairs.landing(s,!s.upper)
     const neighbor=otherLevel(s)
     if(pads.some(p=>Plan.overlap(p,here)))return '本层楼梯入口重叠，请移动端点。'
     pads.push(here)
     if(!Plan.safeFloor(draft,here))return '楼梯 '+(i+1)+' 的本层入口超界或碰墙，请移动实色平台。'
     if(neighbor){there.x-=neighbor.d[0];there.y-=neighbor.d[1]}
     if(!Plan.safeFloor(neighbor?.h||draft,there))return '楼梯 '+(i+1)+' 在「'+(neighbor?.h.levelName||'相邻楼层')+'」的入口超界或碰墙，请移动虚线平台。'
   }
   return ''
 }
 const selectedSpaces=()=>Marquee.refs(sel).map(ref=>Marquee.space(g,ref)).filter(Boolean)
 function stackControl(){
   return layerControls(Geo.spaceLayers(g),selectedSpaces(),true)
 }
 function selectionPanel(){
   const entries=new Map(Marquee.structure(g).map(o=>[Marquee.key(o.ref),o]))
   return '<div class="room-heading"><strong>已选 '+sel.refs.length+' 个对象</strong>'+command('clear','取消选择')+'</div>'+
     stackControl()+'<div class="space-list">'+sel.refs.map((ref,i)=>{
       const o=entries.get(Marquee.key(ref))
       return command('member-'+i,'<span>'+esc(o.name)+'</span><small>单独编辑</small>','',o.name)
     }).join('')+'</div>'
 }
 function sync(){
   ribbon()
   const tag=[sel.kind,sel.i,tool].join('-')
   if(tag!==lastSelection)root.querySelector('.inspector').scrollTop=0
   lastSelection=tag
   for(const b of root.querySelectorAll('.draft-tools button'))b.classList.toggle('on',tool===b.dataset.do)
   button('undo').disabled=!undo.length&&!trace.length;button('redo').disabled=!redo.length
   board.style.cursor=hand?'grab':tool==='select'?'default':'crosshair'
   const tips={select:'拖动角点调整形状，点边上的 ＋ 添加角点。滚轮缩放，按 Alt 关闭吸附。',draw:'逐点单击绘制轮廓，点起点或完成绘制闭合。',yard:'在房屋外逐点绘制院子，点起点闭合。',door:'点击外墙、隔墙或院墙放门，拖动门洞调整位置。',window:'点击任意墙段放窗，拖动窗户调整位置。',wall:'依次点击起点和终点，支持任意角度。'}
   tips.box='可从房间内部起拖，完整框住要选择的对象。按住 Shift 可追加选择。'
   tips.stairs='插入楼梯形状，保存后到 3D 布局选择连接楼层。'
   tips.route='依次点下层入口、转角和上层入口，点「完成绘制」结束。'
   if(stair())tips.select=stair().draft?'拖动楼梯移动，拖动圆点调整形状。连接楼层请进入 3D 布局。':'拖圆点改变路径，拖梯段移动。实色为本层入口，虚线为层间梯段和另一层入口。'+(otherLevel(stair())?'蓝色虚线是相邻层墙体。':'')
   if(g.blocks)tips.draw='在空白处逐点绘制新房间，点起点闭合。请给相邻房间留出墙厚。'
   if(sel.kind==='none')tips.select='拖动空白处框选，Shift 单击加选或移除。按住空格拖动画板。'
   if(sel.kind==='multi')tips.select='拖动所选对象一起移动，单击单独编辑。门窗沿所属墙段移动。Shift 单击增减选择。'
   if(sel.kind==='opening')tips.select='拖门窗中部移位，拖两端白色圆点调整宽度，或在右侧直接输入尺寸。'
   if(room()||sel.kind==='yard'||sel.kind==='body'&&!art)tips.select=sel.nodes?'拖动角点微调。选中一个角点后，使用「加点」在下一条边上插入角点。':'拖动白色控制点调整尺寸，点「编辑角点」修改轮廓。按住 Alt 可关闭吸附。'
   if(room()&&!sel.nodes)tips.select='拖房间移动，拖边或白点缩放。Alt 单击重叠区域可切换选择，拖动时按 Alt 关闭吸附。'
   root.querySelector('.draft-tip').textContent=tips[tool]
   let html=''
   if(tool==='box'){
     html='<h3>框选户型</h3><p class="muted">'+tips.box+' 房间内的隔墙和门窗会跟随房间，家具只作参考。</p>'+command('select','退出框选')
   }else if(tool==='stairs'){
     html='<h3>添加楼梯</h3>'+stairButtons()+command('route','自绘楼梯路径','edit')+
       '<p class="muted">放置后可拖动、旋转或调整路径。楼梯先作为本层形状保存，不会创建楼层。</p>'+stairList()+command('select','退出添加')
   }else if(tool!=='select'){
     html='<h3>'+({route:'自绘楼梯',draw:'绘制新轮廓',yard:'绘制院落',door:'放置门',window:'放置窗',wall:'绘制隔墙'})[tool]+'</h3><p class="muted">'+tips[tool]+'</p>'
     if(tool==='door'||tool==='window')html+=num('placeWidth',tool==='door'?'门宽 cm':'窗宽 cm',placeWidth[tool],5)
     if(['draw','yard','wall','route'].includes(tool)){
       html+='<p>已标记 '+trace.length+' 个点</p>'
       if(tool!=='wall')html+=command('finish','完成绘制','check')
       if(tool==='draw'&&!art&&!g.blocks)html+='<p class="muted">完成后会替换原房屋轮廓和外墙门窗，隔墙和院子会保留。</p>'
     }
     html+=command('select','退出绘制')
   }else if(sel.kind==='multi'){
     html=selectionPanel()
   }else if(stair()){
     html=stairFields(stair())
   }else if(sel.kind==='none'){
     const spaces=g.blocks||[{name:'房屋轮廓',points:g.outline}]
     const area=Geo.indoorArea(spaces)/10000
     html='<div class="room-heading"><strong>本层概览</strong><span class="room-area">'+area.toFixed(2)+' m²</span></div>'+
       '<p class="muted">拖动空白处框选，或点击名称单独编辑。</p><div class="space-list">'+
       spaces.concat(g.yards).map((r,i)=>command('space-'+i,'<span>'+esc(r.name)+'</span><small>'+(Math.abs(Geo.area(r.points))/10000).toFixed(2)+' m²</small>','',r.name)).join('')+'</div>'+stairList()
   }else if(shapeSel()){
     const p=poly(),b=Geo.bounds(p),yard=sel.kind==='yard'
     if(room()){
       html+='<div class="room-heading"><strong>房间 '+(sel.i+1)+' / '+g.blocks.length+'</strong><span class="room-area">'+(Math.abs(Geo.area(p))/10000).toFixed(2)+' m²</span></div>'
       html+=row('<label>房间名称<input data-prop="roomName" required maxlength="24" value="'+esc(room().name)+'"></label>',
         '<label>地面<select data-prop="tile">'+optionsList([['wood','木地板'],['tile','地砖']],room().tile?'tile':'wood')+'</select></label>')
     }else{
     html+='<h3>'+(art?'占地轮廓':yard?'院落':'房屋外轮廓')+' · '+p.length+' 个角点</h3>'
     if(yard)html+='<label>院落名称<input data-prop="yardName" value="'+esc(g.yards[sel.i].name)+'" maxlength="24"></label>'
     html+='<div class="templates">'+[['rect','矩形'],['L','L 形'],['U','凹形'],['angle','斜角'],...(art?[['oval','椭圆']]:[])].map(([k,t])=>command('preset-'+k,t)).join('')+'</div>'
     }
     if(!art)html+=stackControl()
     html+=row(num('width','宽度 cm',b.w,art?1:20,art?5000:20000),num('depth','进深 cm',b.d,art?1:20,art?5000:20000))
     if(room()){
       html+=row(num('rx','左上 X (cm)',b.l),num('ry','左上 Y (cm)',b.t))
       html+='<div class="quick-add">'+command('nodes',sel.nodes?'完成角点':'编辑角点','edit')+command('turn','','rotate','顺时针旋转房间 90°')+command('duplicate','复制','copy')+(g.blocks.length>1?command('remove','删除','delete'):'')+'</div>'
       html+='<div class="wall-fields"><div class="room-heading"><strong title="0 cm 表示无墙，家具可跨过贴合的接缝">四面墙厚 · cm</strong>'+command('unify','套用默认墙厚')+'</div>'+
          row(...['上','右','下','左'].map((t,i)=>num('side'+i,t,room().sides[i],0,150)))+'<p class="muted">填 0 可去掉墙体，共用墙两侧同步。</p></div>'
     }else if(!art)html+=command('nodes',sel.nodes?'完成角点':'编辑角点','edit')+'<p class="muted">面积 '+(Math.abs(Geo.area(p))/10000).toFixed(2)+' m²</p>'
     if(sel.v!=null){
       const q=p[sel.v]
       html+='<h3>角点 '+(sel.v+1)+' · 厘米</h3>'+row(num('px','X',q[0]),num('py','Y',q[1]))+
        '<div class="quick-add">'+command('insert','加点','plus')+(p.length>3?command('drop-point','删点','minus'):'')+'</div>'
     }else if(art||sel.nodes)html+='<p class="muted">点选角点后可输入坐标，原点在左上方。'+(yard?'拖动院内空白处可移动整个院子。':'')+'</p>'
     if(room()&&!sel.nodes){
       html+='<details class="replace-room"><summary>更换当前形状</summary><div class="templates">'+Object.entries(Rooms.templates).slice(0,6).map(([k,[t]])=>command('preset-'+k,t)).join('')+'</div><small>保留当前长宽，更换轮廓会移除本房间的门窗。</small></details>'
     }
     if(yard)html+=command('remove','删除院落','delete')
   }else if(sel.kind==='wall'){
     const w=g.walls[sel.i]
     html='<h3>隔墙 '+(sel.i+1)+' · '+Geo.round(Geo.distance(w.a,w.b))+' cm</h3>'+row(num('ax','起点 X',w.a[0]),num('ay','起点 Y',w.a[1]))+row(num('bx','终点 X',w.b[0]),num('by','终点 Y',w.b[1]))+num('thick','墙厚 cm',w.thick,0,150)+command('remove','删除隔墙','delete')
   }else if(sel.kind==='opening'){
     const o=g.openings[sel.i],e=Geo.pieces(g).find(e=>e.key===o.key)
     html='<h3>门窗设置</h3><label>类型<select data-prop="kind">'+optionsList([['d','单开门'],['double','双开门'],['sliding','推拉门'],['gap','开放门洞'],['w','窗户']],o.kind)+'</select></label>'+
      row(num('size',o.kind==='w'?'窗宽 cm':'门宽 cm',o.size,5,Geo.round(e.length)),num('height',o.kind==='w'?'窗高 cm':'门高 cm',o.height||(o.kind==='w'?150:210),5,1000))+
      num('start','距墙段起点 cm',o.start,0)+'<p class="muted">墙段长 '+Geo.round(e.length)+' cm，橙色点为起点。拖两端白色圆点调宽，拖中间调整位置。</p>'
     if(['d','double'].includes(o.kind))html+='<div class="quick-add">'+command('reverse','反转开向')+(o.kind==='d'?command('flip','左右换轴'):'')+'</div>'
     html+=command('remove','删除门窗','delete')
   }
   props.innerHTML=html
   if(!art&&!trace.length)msg(Geo.check(g)||stairError())
   if(!art){
     const submit=form.querySelector('[type=submit]')
     submit.textContent=(get('relock').checked?'完成并锁定':'保存户型')
   }
   draw()
 }
 function optionsList(values,current){return values.map(([v,n])=>'<option value="'+v+'" '+(v===current?'selected':'')+'>'+n+'</option>').join('')}
 function line(a,b,col,w=1){
   c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 function dot(p,r,active,plus=false){
   c.fillStyle=active?'#ed672d':'white';c.strokeStyle='#e8692e';c.lineWidth=1.8
   c.beginPath();c.arc(...p,r,0,2*Math.PI);c.fill();c.stroke()
   if(plus){
     line([p[0]-3,p[1]],[p[0]+3,p[1]],'#ed672d',1.4)
     line([p[0],p[1]-3],[p[0],p[1]+3],'#ed672d',1.4)
   }
 }
 function marks(){
   const list=[]
   if(shapeSel()){
     const p=poly()
     if(!art&&!sel.nodes){
       const b=Geo.bounds(p)
       for(const x of [-1,0,1])for(const y of [-1,0,1]){
         if(!x&&!y||!x&&b.w*view.s<30||!y&&b.d*view.s<30)continue
         list.push({p:[b.cx+x*b.w/2,b.cy+y*b.d/2],grip:[x,y]})
       }
       return list
     }
     p.forEach((a,i)=>{
       list.push({p:a,i})
       const b=Geo.next(p,i)
       if(art&&Geo.distance(a,b)*view.s>60)list.push({p:Geo.mul(Geo.add(a,b),.5),i,plus:true})
     })
   }
   if(stair())stair().points.forEach((p,i)=>list.push({p,i,stair:true,active:i===(sel.v??(stair().upper?stair().points.length-1:0))}))
   if(sel.kind==='opening'){
     const o=g.openings[sel.i],e=Geo.pieces(g).find(e=>e.key===o.key)
     if(e)for(const end of [0,1])list.push({p:e.at(o.start+o.size*end,e.role==='body'?-e.thick/2:0),doorEnd:end})
   }
   if(sel.kind==='wall'){
     const w=g.walls[sel.i]
     list.push({p:w.a,end:'a'},{p:w.b,end:'b'})
   }
   return list
 }
 function draw(){
   if(!view||!root.isConnected)return
   const r=box(),dpi=Math.min(devicePixelRatio||1,2)
   board.width=Math.round(r.width*dpi);board.height=Math.round(r.height*dpi)
   c.setTransform(dpi,0,0,dpi,0,0)
   const {x,y,s}=view
   root.querySelector('.draft-zoom output').textContent=Math.round(100*s/initialScale)+'%'
   let unit=1
   while(unit*s<16)unit*=2
   for(let i=x%(unit*s);i<r.width;i+=unit*s)line([i,0],[i,r.height],'#e6e9e4')
   for(let i=y%(unit*s);i<r.height;i+=unit*s)line([0,i],[r.width,i],'#e6e9e4')
   c.save();c.translate(x,y);c.scale(s,s)
   if(art){
     Floor.path(c,g.outline);c.fillStyle=get('color').value;c.fill()
   }else{
     Floor.shell(c,g,s,true)
     for(const w of g.walls)if(!w.thick){c.save();c.setLineDash([4/s,4/s]);line(w.a,w.b,'#78857988',1/s);c.restore()}
     if(stair()){
       const other=otherLevel(stair())
       if(other){
         const geo=Plan.layoutOf(other.h)
         c.save();c.translate(...other.d);c.setLineDash([5/s,5/s])
         for(const edge of Geo.pieces(geo))line(edge.a,edge.b,'#256f924f',1.5/s)
         c.restore()
       }
     }
     for(const st of g.stairs)Floor.drawStair(c,st,s,st===stair())
     if(!fresh){
       c.save()
       for(const f of items()){
         Floor.path(c,Geo.footprint(f));c.fillStyle='#7b685026';c.fill()
         c.strokeStyle='#68513d50';c.lineWidth=1/s;c.stroke()
       }
       c.restore()
     }
   }
   c.restore()
   const framing=drag?.kind==='marquee'&&drag.moved
   if(framing||sel.kind==='multi'){
     const active=new Set((framing?drag.refs:sel.refs).map(Marquee.key))
     for(const o of framing?drag.entries:Marquee.structure(g)){
       if(!active.has(Marquee.key(o.ref)))continue
       if(o.ref.kind==='stairs'){
         for(const part of Stairs.parts(g.stairs[o.ref.i]))Marquee.outline(c,part.map(map))
       }else Marquee.outline(c,o.points.map(map))
     }
     if(framing)Marquee.paint(c,drag.screen,drag.end,drag.refs.length,r.width,r.height)
   }else if(shapeSel()){
     const p=poly()
     if(!art&&!sel.nodes&&(p.length!==4||Math.abs(Geo.area(p))<Geo.bounds(p).w*Geo.bounds(p).d-.01)){
       const b=Geo.bounds(p)
       c.strokeStyle='#df7338';c.setLineDash([5,4]);c.lineWidth=1
       c.strokeRect(...map([b.l,b.t]),b.w*s,b.d*s);c.setLineDash([])
     }
     if(room()){
       Floor.path(c,p.map(map));c.fillStyle='#f9862912';c.fill()
       if(drag?.guides)drag.guides.forEach((v,i)=>{
         if(!v)return
         c.setLineDash([5,4])
         const [a,b]=map([v.guide,v.guide])
         line(i?[0,b]:[a,0],i?[r.width,b]:[a,r.height],'#008f8a',1.5);c.setLineDash([])
       })
     }
     Floor.path(c,p.map(map));c.lineWidth=2;c.strokeStyle='#ec7137';c.stroke()
     p.forEach((q,i)=>{
       const b=Geo.next(p,i),d=Geo.distance(q,b)
       if(d*s<66)return
       const a=map(q),v=map(b),k=Math.atan2(v[1]-a[1],v[0]-a[0])
       const sign=Geo.area(p)<0?-1:1
       c.save();c.translate((a[0]+v[0])/2+sign*17*Math.sin(k),(a[1]+v[1])/2-sign*17*Math.cos(k))
       c.rotate(Math.cos(k)<0?k+Math.PI:k)
       c.fillStyle='#4b514a';c.textAlign='center';c.textBaseline='middle';c.font='500 11px Segoe UI'
       const label=Geo.round(d)+' cm'
       c.strokeStyle='#fafbf9e6';c.lineWidth=3.5;c.lineJoin='round';c.strokeText(label,0,0,d*s-12)
       c.fillText(label,0,0,d*s-12)
       c.restore()
     })
   }else if(sel.kind==='wall'){
     const w=g.walls[sel.i];line(map(w.a),map(w.b),'#f58042',3)
   }else if(sel.kind==='opening'){
     const o=g.openings[sel.i],e=Geo.pieces(g).find(e=>e.key===o.key)
     if(e){
       const offset=e.role==='body'?-e.thick/2:0
       line(map(e.at(o.start,offset)),map(e.at(o.start+o.size,offset)),'#ed672d',4)
       dot(map(e.a),5,true)
       const m=map(e.at(o.start+o.size/2,offset))
       const caption=Geo.round(o.size)+' cm'
       c.save();c.font='600 12px Segoe UI';c.textAlign='center';c.textBaseline='middle'
       const w=c.measureText(caption).width+18
       const a=clamp(m[0]-e.n[0]*28,w/2+3,r.width-w/2-3),b=clamp(m[1]-e.n[1]*28,16,r.height-16)
       c.fillStyle='#343932';c.beginPath();c.roundRect(a-w/2,b-12,w,24,6);c.fill()
       c.fillStyle='#fff';c.fillText(caption,a,b);c.restore()
     }
   }
   if(!framing&&tool==='select')for(const k of marks()){
     const p=map(k.p)
     if(k.stair&&k.active){
       c.fillStyle='white';c.beginPath();c.arc(...p,7.5,0,2*Math.PI);c.fill()
     }
     dot(p,k.plus?6:5.8,k.stair?k.active:!k.plus&&k.i!=null&&k.i===sel.v,k.plus)
   }
   if(trace.length){
     c.setLineDash([5,4])
     const poly=[...trace,...(hoverAt?[hoverAt]:[])]
     if(tool==='route'){
       c.beginPath();for(const p of poly)c.lineTo(...map(p))
     }else{Floor.path(c,poly.map(map));c.fillStyle='#eb6b3225';c.fill()}
     c.strokeStyle='#ea6627';c.lineWidth=2;c.stroke();c.setLineDash([])
     trace.forEach((p,i)=>dot(map(p),i?5:7,!i))
   }
 }

 function nearestEdge(p){
   return Geo.pieces(g).map(e=>({...Geo.nearest(e.a,e.b,p),e})).sort((a,b)=>a.dist-b.dist)[0]
 }
 function insert(i,p){
   const prefix=keyFor(),q=poly(),cut=Geo.distance(q[i],p)
   for(const o of g.openings.filter(o=>o.key.startsWith(prefix))){
     const j=+o.key.slice(prefix.length)
     if(j>i)o.key=prefix+(j+1)
     if(j===i&&o.start>=cut){o.key=prefix+(i+1);o.start-=cut}
   }
   q.splice(i+1,0,p);sel.v=i+1
 }
 function removePoint(){
   const j=sel.v,p=poly(),prefix=keyFor(),prev=(j+p.length-1)%p.length
   g.openings=g.openings.filter(o=>o.key!==prefix+j&&o.key!==prefix+prev)
   for(const o of g.openings.filter(o=>o.key.startsWith(prefix))){
     const i=+o.key.slice(prefix.length)
     if(i>j)o.key=prefix+(i-1)
   }
   p.splice(j,1);sel.v=undefined
 }
 function replacePolygon(p){
   const prefix=keyFor()
   g.openings=g.openings.filter(o=>!o.key.startsWith(prefix))
   if(sel.kind==='yard')g.yards[sel.i].points=p
   else if(room())room().points=p
   else g.outline=p
   delete sel.v
 }
 function finish(){
   if(tool==='route'){
     if(trace.length<2||trace.length>32){msg('请标出两个入口，可选转角，最多 32 个点。');return}
     newStair({...Stairs.preset('straight',[0,0]),points:trace.slice()})
     return
   }
   if(!Geo.valid(trace,art?.01:1)){msg('请标记至少三个不同的角点，边线不能交叉或折返。');return}
   update(()=>{
     if(tool==='yard'){
       sel={kind:'yard',i:g.yards.length}
       g.yards.push({name:'院落 '+(sel.i+1),points:trace})
     }else if(g.blocks){
       const r=Rooms.make('rect',g.defaultWall,'房间 '+(g.blocks.length+1))
       r.points=trace;sel={kind:'room',i:g.blocks.push(r)-1}
       Rooms.joinSides(g,sel.i)
     }else{sel={kind:'body'};replacePolygon(trace)}
     resetTool()
   },true)
 }
 function remove(){
   Rooms.removeStructure(g,sel)
   sel={kind:'none'}
 }
 function resizeDraft(axis,value){
   if(room()){
     const old=clone(g),b=Rooms.box(room())
     Rooms.resize(room(),axis?[0,1]:[1,0],value-b.w,value-b.d)
     Rooms.follow(g,old,sel.i);Rooms.carry(g,old)
     return
   }
   const p=poly(),b=Geo.bounds(p),dim=axis?'d':'w',start=axis?b.t:b.l,k=value/b[dim]
   if(!Number.isFinite(k))return
   const lengths=Geo.pieces(g)
   const scalePoint=q=>{q[axis]=start+k*(q[axis]-start)}
   p.forEach(scalePoint)
   if(sel.kind==='body'){
     for(const w of g.walls){scalePoint(w.a);scalePoint(w.b)}
     for(const y of g.yards)y.points.forEach(scalePoint)
   }
   const edges=Geo.pieces(g)
   for(const o of g.openings){
     const i=edges.findIndex(e=>e.key===o.key)
     if(i<0)continue
     const e=edges[i]
     o.start=clamp(o.start*e.length/(lengths[i].length||1),0,Math.max(0,e.length-o.size))
   }
 }
 function pickOpening(p){
   return g.openings.map((o,i)=>{
     const e=Geo.pieces(g).find(e=>e.key===o.key)
     const off=e.role==='body'?-e.thick/2:0
     let dist=Geo.nearest(e.at(o.start,off),e.at(o.start+o.size,off),p).dist
     for(const v of Geo.swings(Geo.aperture(o,e))){
       dist=Math.min(dist,Geo.nearest([v.x,v.y],[v.x+v.dx*v.size,v.y+v.dy*v.size],p).dist)
     }
     return {i,dist}
   }).sort((a,b)=>a.dist-b.dist).find(e=>e.dist*view.s<13)
 }
 function structureAt(p,op,cycle){
   if(op)return {kind:'opening',i:op.i}
   const stairs=g.stairs.findIndex(s=>Stairs.hit(s,p))
   if(stairs>=0)return {kind:'stairs',i:stairs}
   const edge=nearestEdge(p)
   if(edge?.e.role==='inside'&&edge.dist*view.s<12+edge.e.thick*view.s/2)return {kind:'wall',i:+edge.e.key.slice(1)}
   const refs=Marquee.contours(g)
   const hits=Geo.spaceLayers(g).reverse().filter(o=>Geo.inside(Geo.pointsOf(o),p))
   const i=hits.indexOf(Marquee.space(g,sel))
   const top=cycle&&i>=0?hits[(i+1)%hits.length]:hits[0]
   return refs.find(ref=>Marquee.space(g,ref)===top)
 }
 function clickBoard(e){
   if(drag||e.button!==0)return
   board.setPointerCapture(e.pointerId)
   const screen=point(e),p=unmap(screen),q=snapPoint(p,e.altKey)
   const begin=(kind,extra={})=>{drag={kind,screen,p,before:state(),...extra}}
   if(hand){begin('pan',{view:{...view}});board.style.cursor='grabbing';return}
   if(tool==='stairs'){
     const idx=g.stairs.findIndex(s=>Stairs.hit(s,p))
     if(idx>=0){resetTool();sel={kind:'stairs',i:idx};sync()}
     else msg('请在右侧选择楼梯样式，或点击「自绘楼梯路径」。')
     return
   }
   if(tool==='route'){
     if(trace.length>=32){msg('已达到 32 个路径点，请完成绘制。');return}
     if(!trace.length||Geo.distance(q,trace.at(-1))>1){trace.push(q);hoverAt=null;clearError();sync()}
     return
   }
   if(['draw','wall','yard'].includes(tool)){
     if(trace.length>=3&&Geo.distance(map(trace[0]),screen)<13){finish();return}
     if(trace.length&&Geo.distance(q,trace.at(-1))<.1)return
     if(tool==='wall'&&trace.length){
       update(()=>{
         sel={kind:'wall',i:g.walls.length}
         g.walls.push({a:trace[0],b:q,thick:g.defaultWall??12});resetTool()
       })
     }else{trace.push(q);clearError();sync()}
     return
   }
   if(tool==='door'||tool==='window'){
     const edge=nearestEdge(p)
     if(edge.dist*view.s>Math.max(26,edge.e.thick*view.s)||edge.e.length<6){msg('请点在墙段上。');return}
     update(()=>{
       sel={kind:'opening',i:Rooms.addOpening(g,edge.e,edge.at,tool==='door',placeWidth[tool])}
       resetTool()
     })
     return
   }
   const activeOpening=pickOpening(p)
   const extra=e.shiftKey||e.ctrlKey||e.metaKey
   const hit=art?null:structureAt(p,activeOpening,e.altKey&&!extra)
   const frame=()=>{
     begin('marquee',{entries:Marquee.structure(g),base:extra?Marquee.refs(sel):[],hit,extra})
     board.style.cursor='crosshair'
   }
   if(!art&&(tool==='box'||extra)){frame();return}
   if(sel.kind==='multi'&&hit&&sel.refs.some(r=>Marquee.key(r)===Marquee.key(hit))){
     begin('batch',{hit});return
   }
   const k=marks().filter(m=>((!m.plus&&!m.grip)||!activeOpening)&&Geo.distance(screen,map(m.p))<10).sort((a,b)=>Geo.distance(screen,map(a.p))-Geo.distance(screen,map(b.p)))[0]
   if(k){
     if(k.stair){sel.v=k.i;begin('stairPoint')}
     else if(k.grip)begin('resize',{grip:k.grip})
     else if(k.doorEnd!=null)begin('width',{end:k.doorEnd})
     else if(k.end)begin('end',{end:k.end,ignore:k.p})
     else{
       if(k.plus)update(()=>insert(k.i,k.p))
       else sel.v=k.i
       begin('corner',{ignore:poly()[sel.v]})
     }
     sync();return
   }
   if(!art){
     const idx=stair()&&Stairs.hit(stair(),p)?sel.i:g.stairs.findIndex(s=>Stairs.hit(s,p))
     if(idx>=0&&!activeOpening){
       const s=g.stairs[idx],at=s.points.findIndex(v=>Geo.distance(map(v),screen)<10)
       sel={kind:'stairs',i:idx,v:at>=0?at:s.upper?s.points.length-1:0}
       begin(at>=0?'stairPoint':'moveStair')
       sync();return
     }
   }
   const op=activeOpening
   if(op){
     sel={kind:'opening',i:op.i}
     const o=g.openings[op.i],edge=Geo.pieces(g).find(e=>e.key===o.key)
     begin('opening',{offset:Geo.nearest(edge.a,edge.b,p).at-o.start});sync();return
   }
   const near=nearestEdge(p)
   if(near&&near.e.role==='inside'&&near.dist*view.s<12+near.e.thick*view.s/2){
     sel={kind:'wall',i:+near.e.key.slice(1)}
     begin('wall');sync();return
   }
   if(shapeSel()&&!art&&!sel.nodes){
     const b=Geo.bounds(poly()),tol=6/view.s
     const x=Math.abs(b.l-p[0])<tol?-1:Math.abs(b.r-p[0])<tol?1:0
     const y=Math.abs(b.t-p[1])<tol?-1:Math.abs(b.b-p[1])<tol?1:0
     if((x||y)&&p[0]>=b.l-tol&&p[0]<=b.r+tol&&p[1]>=b.t-tol&&p[1]<=b.b+tol&&
       poly().some((a,i)=>Geo.nearest(a,Geo.next(poly(),i),p).dist<tol)){
       begin('resize',{grip:[x,y]});return
     }
   }
   if(art){
     sel={kind:'body'}
     if(Geo.inside(g.outline,p))begin('translate')
   }else if(hit?.kind==='room'){
     sel={...hit,nodes:!!(room()&&sel.i===hit.i&&sel.nodes)}
     begin('moveRoom')
   }else if(hit?.kind==='yard'){
     sel=hit;begin('yard')
   }else if(hit?.kind==='body'){
     sel=hit;begin('moveBody')
   }else{frame();return}
   sync()
 }
 board.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()})
 board.addEventListener('pointerdown',clickBoard)
 board.addEventListener('pointermove',e=>{
   const px=point(e),p=unmap(px)
   if(!drag){
     if(hand){board.style.cursor='grab';return}
     if(trace.length){hoverAt=snapPoint(p,e.altKey);draw()}
     else if(tool==='select'){
       const k=marks().find(m=>Geo.distance(px,map(m.p))<10)
       board.style.cursor=k?.grip?knobCursor(k,{a:0}):k?'grab':g.stairs?.some(st=>Stairs.hit(st,p))||g.blocks?.some(r=>Geo.inside(r.points,p))?'move':'default'
     }
     return
   }
   const delta=Geo.sub(px,drag.screen)
   if(!drag.moved&&Math.hypot(...delta)<2)return
   drag.moved=true
   const q=snapPoint(p,e.altKey),step=e.altKey?.01:art?1:5
   const shift=v=>v.map((x,i)=>x+Math.round(delta[i]/view.s/step)*step)
   const old=drag.before.g
   if(drag.kind==='marquee'){
     drag.end=px
     drag.refs=Marquee.extend(drag.base,Marquee.framed(g,drag.p,p,drag.entries),false,Marquee.key)
     draw();return
   }
   if(['batch','moveBody','yard'].includes(drag.kind)){
     g=clone(old)
     Marquee.move(g,Marquee.refs(sel),shift([0,0]))
   }
   if(drag.kind==='pan'){customView=true;view.x=drag.view.x+delta[0];view.y=drag.view.y+delta[1]}
   if(drag.kind==='stairPoint'||drag.kind==='moveStair'){
     const s=stair(),original=old.stairs[sel.i]
     const shiftBy=delta.map(x=>e.altKey?Geo.round(x/view.s):Math.round(x/view.s))
     if(drag.kind==='moveStair')s.points=Stairs.move(original.points,shiftBy)
     else{
       const at=Geo.add(original.points[sel.v],shiftBy)
       if(!e.altKey)for(const k of [0,1]){
         const neighbor=[s.points[sel.v-1],s.points[sel.v+1]].find(p=>p&&Math.abs(p[k]-at[k])*view.s<6)
         if(neighbor)at[k]=neighbor[k]
       }
       s.points[sel.v]=at
     }
     stairValues()
   }
   if(drag.kind==='corner'){
     poly()[sel.v]=q;drag.ignore=q;g.walls=clone(old.walls);Geo.followPerimeter(old,g)
     g.openings=clone(old.openings)
     for(const o of g.openings)Rooms.limitOpening(g,o)
   }
   if(drag.kind==='moveRoom'||drag.kind==='resize'){
     g=clone(old)
     const [dx,dy]=shift([0,0])
     if(drag.kind==='moveRoom'){
       Rooms.shift(room(),dx,dy)
       drag.guides=e.altKey?null:Rooms.snap(g,sel.i,Math.min(36,10/view.s))
     }else if(room()){
       Rooms.resize(room(),drag.grip,dx,dy)
       Rooms.follow(g,old,sel.i)
     }else{
       const before=Geo.bounds(poly()),[sx,sy]=drag.grip
       if(sx)resizeDraft(0,Math.max(20,before.w+dx*sx))
       if(sy)resizeDraft(1,Math.max(20,before.d+dy*sy))
       const after=Geo.bounds(poly()),x=sx<0?before.w-after.w:0,y=sy<0?before.d-after.d:0
       if(sel.kind==='body')Geo.translate(g,x,y)
       else Rooms.shift(g.yards[sel.i],x,y)
     }
     if(room())Rooms.carry(g,old)
     else for(const o of g.openings)Rooms.limitOpening(g,o)
     const b=Geo.bounds(poly())
     fillValues({width:b.w,depth:b.d,rx:b.l,ry:b.t})
     areaText()
   }
   if(drag.kind==='width'){
     const o=g.openings[sel.i],e=Geo.pieces(g).find(e=>e.key===o.key)
     const t=Geo.nearest(e.a,e.b,p).at
     Rooms.resizeOpening(o,drag.end,step===5?Math.round(t):Geo.round(t),e.length)
     fillValues({size:o.size,start:o.start})
   }
   if(drag.kind==='end'){g.walls[sel.i][drag.end]=q;drag.ignore=q}
   if(drag.kind==='wall')for(const k of ['a','b'])g.walls[sel.i][k]=shift(old.walls[sel.i][k])
   if(drag.kind==='translate')g.outline=old.outline.map(shift)
   if(drag.kind==='opening'){
     const o=g.openings[sel.i],orig=drag.before.g.openings[sel.i]
     const edge=Geo.pieces(g).find(e=>e.key===orig.key),along=Geo.nearest(edge.a,edge.b,p)
     // Stay on the same face when sliding along the middle of a shared wall.
     const near=along.dist<edge.thick+5/view.s?{...along,e:edge}:nearestEdge(p)
     if(near&&near.e.length>=o.size){
       o.key=near.e.key;o.start=clamp(Geo.round(near.at-drag.offset),0,near.e.length-o.size)
       fillValues({start:o.start})
     }
   }
   draw()
 })
 function release(e){
   if(!drag)return
   if(e.type==='pointercancel'){({g,sel}=drag.before)}
   else if(drag.kind==='marquee'){
     sel=Marquee.select(drag.moved?drag.refs:Marquee.extend(drag.base,drag.hit?[drag.hit]:[],drag.extra,Marquee.key))
     tool='select';clearError()
   }else if(drag.kind==='batch'&&!drag.moved){
     sel=drag.hit
   }else if(drag.moved){
     const invalid=['moveRoom','moveBody','batch','yard'].includes(drag.kind)&&Geo.check(g)
     if(invalid&&!Geo.check(drag.before.g)){
       g=drag.before.g;drag=null;sync()
       root.querySelector('.draft-tip').textContent=invalid+' 已恢复到原位置。'
       return
     }
     commit(drag.before)
   }
   drag=null;sync()
 }
 board.addEventListener('pointerup',release)
 board.addEventListener('pointercancel',release)
 board.addEventListener('wheel',e=>{e.preventDefault();if(!drag)scale(Math.exp(-e.deltaY*.0014),point(e))},{passive:false})
 function insertRoom(key,at){
   if(!g.blocks||g.blocks.length>=128){msg('每层最多 128 个房间。');return}
   update(()=>{
     const i=at?g.blocks.push(Rooms.make(key,g.defaultWall))-1:Rooms.add(g,room()?sel.i:0,key,key==='duplicate')
     resetTool();sel={kind:'room',i}
     if(at){
       const b=Rooms.box(room())
       Rooms.shift(room(),Math.round(at[0]-b.cx),Math.round(at[1]-b.cy))
       Rooms.snap(g,i,Math.min(36,12/view.s))
     }
   },true)
 }
 root.addEventListener('dragstart',e=>{
   const a=e.target.closest('[data-do]')?.dataset.do
   if(!a?.startsWith('add-'))return
   e.dataTransfer.setData('application/x-nuojia-room',a.slice(4))
   e.dataTransfer.effectAllowed='copy'
 })
 board.addEventListener('dragover',e=>{
   if(e.dataTransfer.types.includes('application/x-nuojia-room'))e.preventDefault()
 })
 board.addEventListener('drop',e=>{
   const key=e.dataTransfer.getData('application/x-nuojia-room')
   if(!Object.hasOwn(Rooms.templates,key))return
   e.preventDefault();insertRoom(key,unmap(point(e)))
 })
 root.addEventListener('click',e=>{
   const a=e.target.closest('[data-do]')?.dataset.do
   if(!a)return
   if(a.startsWith('stair-')){insertStair(a.slice(6));return}
   if(a.startsWith('pick-stair-')){
     resetTool();sel={kind:'stairs',i:+a.slice(11)};sync();return
   }
   if(a==='rotate-stair'||a==='reverse-stair')update(()=>{
     if(a==='rotate-stair')Stairs.rotate(stair(),90)
     else Stairs.reverse(stair())
     delete sel.v
   })
   if(a==='insert-bend'&&stair().points.length>=32){msg('一部楼梯最多可设 32 个路径点。');return}
   if(a==='insert-bend'||a==='drop-bend')update(()=>{
     const s=stair(),p=s.points,i=sel.v??(s.upper?p.length-1:0)
     if(a==='drop-bend'){if(i>0&&i<p.length-1){p.splice(i,1);sel.v=i-1}}
     else if(p.length<32){
       const j=Math.min(i,p.length-2)
       p.splice(j+1,0,Geo.mul(Geo.add(p[j],p[j+1]),.5));sel.v=j+1
     }
   })
   if(['select','box','draw','door','window','wall','yard','stairs','route'].includes(a)){
     clearError();resetTool();tool=a;sync();return
   }
   if(a==='finish')finish()
   if(a==='fit')fit()
   if(a==='plus'||a==='minus')scale(a==='plus'?1.22:1/1.22)
   if(a==='undo')historyMove(undo,redo)
   if(a==='redo')historyMove(redo,undo)
   if(a==='nodes'){sel.nodes=!sel.nodes;delete sel.v;sync()}
   if(a==='body'){resetTool();sel=defaultSel();sync()}
   if(a==='clear'){resetTool();sel={kind:'none'};sync();return}
   if(a.startsWith('member-')){sel={...sel.refs[+a.slice(7)]};resetTool();sync();return}
   if(a.startsWith('space-')){resetTool();sel=Marquee.contours(g)[+a.slice(6)];sync();return}
   if(a==='overlap'||a.startsWith('layer-')){
     const list=selectedSpaces()
     if(!list.length)return
     update(()=>{
       if(a==='overlap')Geo.setOverlap(list,!list.every(Geo.allows))
       else Geo.reorder(Geo.spaceLayers(g),list,a.slice(6))
     })
     return
   }
   if(a==='convert')update(()=>{
     resetTool();g=Rooms.convert(g);sel=defaultSel()
   },true)
   if(a.startsWith('add-')&&Object.hasOwn(Rooms.templates,a.slice(4)))insertRoom(a.slice(4))
   if(a==='duplicate')insertRoom('duplicate')
   if(a==='turn')update(()=>Rooms.rotate(g,sel.i))
   if(a==='unify')update(()=>{
     const old=clone(g)
     room().sides.fill(g.defaultWall??12);Rooms.follow(g,old,sel.i,4);Rooms.carry(g,old)
   })
   if(a==='front'||a==='back')update(()=>{
     const b=Geo.bounds(Geo.allPoints(g)),main=Geo.bounds(g.blocks?g.blocks.flatMap(r=>r.points):g.outline),depth=Math.max(80,Math.round(main.d*.38))
     const top=a==='front'?b.b:b.t-depth
     resetTool();sel={kind:'yard',i:g.yards.length}
     g.yards.push({name:a==='front'?'前院':'后院',points:Geo.shape('rect',main.w,depth).map(p=>Geo.add(p,[main.l,top]))})
   },true)
   if(a.startsWith('preset-'))update(()=>{
     const b=Geo.bounds(poly())
     const key=a.slice(7)
     replacePolygon(Geo.shape(key,b.w,key==='square'?b.w:b.d).map(p=>Geo.add(p,[b.l,b.t])))
     if(room())sel.nodes=false
   },true)
   if(a==='drop-point')update(removePoint)
   if(a==='remove')update(remove)
   if(a==='insert')update(()=>insert(sel.v,Geo.mul(Geo.add(poly()[sel.v],Geo.next(poly(),sel.v)),.5)))
   if(a==='reverse'||a==='flip')update(()=>{const o=g.openings[sel.i];o[a]=!o[a]})
 })
 root.addEventListener('input',e=>{
   if(e.target.name==='color')draw()
   if(e.target.name==='relock')sync()
 })
 function areaText(){
   const label=props.querySelector('.room-area')||props.querySelector('.muted')
   if(label&&!art)label.textContent=(room()?'':'面积 ')+(Math.abs(Geo.area(poly()))/10000).toFixed(2)+' m²'
 }
 function fillValues(values){
   for(const input of props.querySelectorAll('input[data-prop]')){
     const k=input.dataset.prop
     if(k in values)input.value=Geo.round(values[k])
   }
 }
 function stairValues(){
   const s=stair(),p=s.points[sel.v??(s.upper?s.points.length-1:0)]
   fillValues({stairX:p[0],stairY:p[1],sa:Stairs.direction(s)})
 }
 root.addEventListener('change',e=>{
   const el=e.target,k=el.dataset.prop
   if(!k)return
   if(!el.value.trim()||!el.checkValidity()){el.reportValidity();return}
   const n=+el.value
   if(k==='placeWidth'){placeWidth[tool]=n;return}
   if(k==='vertex'){sel.v=n;sync();return}
   const previous=state()
   if(k==='defaultWall')g.defaultWall=n
   else if(stair()){
     const s=stair(),i=sel.v??(s.upper?s.points.length-1:0)
     if(k==='sw')s.width=n
     if(k==='su')s.upperDepth=n
     if(k==='sl')s.lowerDepth=n
     if(k==='sa')Stairs.rotate(s,n-Stairs.direction(s))
     if(k==='stairX'||k==='stairY')s.points[i][k==='stairX'?0:1]=n
     stairValues()
   }
   else if(k==='yardName')g.yards[sel.i].name=el.value.trim()
   else if(k==='width'||k==='depth')resizeDraft(k==='width'?0:1,n)
   else if(k==='px'||k==='py'){
     poly()[sel.v][k==='px'?0:1]=n;Geo.followPerimeter(previous.g,g)
     for(const o of g.openings)Rooms.limitOpening(g,o)
   }else if(room()){
     if(k==='roomName')room().name=el.value.trim()
     if(k==='tile')room().tile=el.value==='tile'
     if(k==='rx'||k==='ry'){
       const b=Rooms.box(room())
       Rooms.shift(room(),k==='rx'?n-b.l:0,k==='ry'?n-b.t:0)
       Rooms.joinSides(g,sel.i)
       Rooms.carry(g,previous.g)
     }
     if(k.startsWith('side')){
       const side=+k.at(-1)
       room().sides[side]=n
       Rooms.follow(g,previous.g,sel.i,side);Rooms.carry(g,previous.g)
     }
   }else if(sel.kind==='wall'){
     const v=g.walls[sel.i]
     if(k==='thick')v.thick=n
     else v[k[0]][k[1]==='x'?0:1]=n
     for(const o of g.openings)Rooms.limitOpening(g,o)
   }else if(sel.kind==='opening'){
     const o=g.openings[sel.i]
     o[k]=k==='kind'?el.value:n
     if(k==='size'||k==='start'){
       Rooms.limitOpening(g,o)
       fillValues({start:o.start,size:o.size})
     }
   }
   commit(previous)
   draw()
   if(k==='kind'){sync();return}
   button('undo').disabled=!undo.length;button('redo').disabled=true
   if(shapeSel()&&tool==='select'){
     const b=Geo.bounds(poly())
     areaText()
     if(room())fillValues(Object.fromEntries(room().sides.map((v,i)=>['side'+i,v])))
     fillValues({width:b.w,depth:b.d,rx:b.l,ry:b.t,...(sel.v==null?{}:{px:poly()[sel.v][0],py:poly()[sel.v][1]})})
   }
   if(!art)msg(Geo.check(g)||stairError())
 })
 function submit(v){
   if(trace.length)return '请先完成绘制或退出绘制。'
   if(art){
     const b=Geo.bounds(g.outline)
     if(!Geo.valid(g.outline,.001)||!Geo.valid(Geo.normalize(g.outline),1e-7)||Math.min(b.w,b.d)<1||Math.max(b.w,b.d)>5000)return '请检查角点，轮廓不能交叉，宽度和进深需在 1 至 5000 cm 之间。'
     const f={...furniture,allowOverlap:!!v.allowOverlap,name:v.name.trim(),shape:Geo.normalize(g.outline),color:v.color.slice(1),height:+v.height,w:Geo.round(b.w),d:Geo.round(b.d),a:angle(+v.a)}
     if(original){
       f.x=+v.x;f.y=+v.y
       if(!Plan.safe(H(),f))return '家具超界、穿墙或占用楼梯出入口，请调整尺寸或中心坐标。'
       change(()=>Object.assign(original,f))
     }else if(!add(f))return '当前没有合适空位。请先腾出位置，或调整家具尺寸。'
     return
   }
   const err=Geo.check(g)||stairError()
   if(err)return err
   let candidate
   try{candidate=Plan.editStructure(project,g)}catch(e){return e.message}
   const {floor,count,changed}=candidate
   if((count||changed.length)&&confirmSave!==JSON.stringify(g)){
     confirmSave=JSON.stringify(g)
     return (changed.length?'楼梯变更将同步到已锁定的「'+changed.join('、')+'」，其他结构和锁定状态保持不变。':'')+
       (count?'有 '+count+' 件家具超界或占用楼梯入口，将移入暂存区。':'')+'再次点击保存确认。'
   }
   floor.locked=!!v.relock
   if(fresh){
     for(const h of candidate.project.levels)h.name=v.name.trim()
     candidate.project.name=v.name.trim()
     floor.levelName='1 层';openHome(candidate.project)
   }else{
     floor.levelName=v.name.trim()
     data.homes[data.current]=candidate.project
     preview=false;save();refresh(true)
   }
   notify(g.stairs.some(s=>s.draft)?'楼梯已保存，进入「3D 布局」连接已有楼层':floor.locked?'户型已锁定，可开始摆放家具':'户型已保存，可随时继续编辑或锁定')
 }
 const observer=new ResizeObserver(()=>{
   if(!root.isConnected)return
   if(view)draw()
   else fit()
 })
 observer.observe(board)
 function deselect(){
   if(drag){({g,sel}=drag.before)}
   if(document.activeElement?.matches('input,select'))document.activeElement.blur()
   if(tool==='select')sel={kind:'none'}
   resetTool();clearError();sync()
 }
 const cancelEditor=e=>{
   if(!art&&root.isConnected){e.preventDefault();deselect()}
 }
 const keys=e=>{
   if(!root.isConnected||e.isComposing)return
   if(e.key==='Escape'&&!art){
     e.preventDefault();deselect();return
   }
   if(e.target.matches('input,select')){
     if(e.key==='Enter'&&e.target.dataset.prop){e.preventDefault();e.target.blur()}
     return
   }
   if(e.code==='Space'){e.preventDefault();if(!drag)hand=true;board.style.cursor='grab';return}
   if(drag)return
   if(!art&&e.key.toLowerCase()==='b'&&!e.ctrlKey&&!e.metaKey&&!trace.length){
     e.preventDefault();resetTool();tool='box';sync();return
   }
   if(e.key==='Escape'&&tool!=='select'){e.preventDefault();resetTool();sync()}
   if(e.key==='Enter'&&trace.length){e.preventDefault();finish()}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();historyMove(undo,redo)}
 }
 // Replacing an inspector control can leave focus on the document.
 const stopHand=e=>{
   if(e.type==='keyup'&&e.code!=='Space')return
   hand=false
   if(drag?.kind==='pan'){drag=null;sync()}
   board.style.cursor=tool==='select'?'default':'crosshair'
 }
 document.addEventListener('keyup',stopHand,true)
 window.addEventListener('blur',stopHand)
 document.addEventListener('keydown',keys,true)
 modal.addEventListener('cancel',cancelEditor)
 function cleanup(){
   if(modal.open&&root.isConnected)return
   document.removeEventListener('keyup',stopHand,true);window.removeEventListener('blur',stopHand)
   observer.disconnect();document.removeEventListener('keydown',keys,true)
   modal.removeEventListener('cancel',cancelEditor);modal.removeEventListener('close',cleanup)
 }
 modal.addEventListener('close',cleanup)
 sync();fit()
 if(!art){
   board.tabIndex=0
   board.focus({preventScroll:true})
 }
}
