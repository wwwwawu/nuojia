const {test}=require('node:test')
const assert=require('node:assert/strict')
const P=require('../plan.js')
const {item,rect}=P
const sample=P.demo()
const segment={dir:'v',x:260,y:0,len:320}
const opening={side:'l',line:266,start:110,size:82,kind:'d',inner:1}
const house=P.custom('家',600,400,[opening],[segment])
test('两套示例的家具数、墙体和开门范围',()=>{
 assert.equal(sample.plans.length,2)
 for(const p of sample.plans){
   assert.equal(p.items.length,34)
   assert.deepEqual(P.problems(sample,p.items),[])
 }
 assert.deepEqual(sample.plans[0].items.map(o=>o.id),sample.plans[1].items.map(o=>o.id))
})
test('内墙和户型边界均不可越过，允许恰好贴墙',()=>{
 assert.equal(P.safe(house,rect(10,10,250,120)),true)
 assert.equal(P.safe(house,rect(10,10,251,120)),false)
 assert.equal(P.safe(house,rect(0,0,100,500)),false)
 assert.equal(P.safe(house,item('arm',32,71,45)),false)
 assert.equal(P.safe(house,rect(240,322,160,50)),true)
})
test('任意方向的矩形碰撞和选中测试',()=>{
 const a=item('box',50,50,45,100,20)
 assert.equal(P.overlap(a,rect(10,10,9,9)),true)
 assert.equal(P.overlap(a,rect(80,10,10,10)),false)
 assert.equal(P.contains(a,60,60),true)
 assert.equal(P.contains(a,70,30),false)
 assert.equal(P.overlap(rect(0,0,40,20),rect(40,0,30,12)),false)
})
test('开门扇形有别于矩形，支持反向门、内墙门与旋转家具',()=>{
 const o={side:'t',line:0,start:0,size:100}
 assert(P.inSwing(o,rect(62,0,8,17)))
 assert(!P.inSwing(o,rect(0,100,80,50)))
 assert(!P.inSwing(o,rect(80,80,10,10)))
 assert(P.inSwing({...o,flip:true},rect(80,80,10,10)))
 assert(P.inSwing(opening,item('box',300,143,38,15,19)))
 assert(!P.inSwing(opening,item('box',235,143,38,15,19)))
})
test('地毯允许叠放，相交的实体和门扇会被提示',()=>{
 const a=item('chair',300,143),b=item('chair',310,150)
 assert.deepEqual(P.problems(house,[item('rug',420,223),a,b]).map(e=>e.text),['影响开门','影响开门','家具重叠'])
})
test('添加或放回到相邻可用空间',()=>{
 const a=item('box',410,228),b=item('box',410,228)
 assert(P.emptySpot(house,[a],b,{...b}))
 assert.deepEqual(P.problems(house,[a,b]),[])
 assert(!P.emptySpot(house,[a],item('box',0,0,0,701,10),{x:0,y:0}))
})
test('检查隔墙越界、门窗重叠及起点',()=>{
 assert.equal(P.structureError(600,400,[opening],[segment]),'')
 assert(P.structureError(600,400,[opening,opening],[segment]))
 assert(P.structureError(600,400,[opening],[{...segment,len:180}]))
 assert(P.structureError(600,400,[],[{...segment,x:589}]))
})
test('备份恢复时保留分区、门窗、暂存家具与方案，同时分配独立项目 ID',()=>{
 const custom=P.clone(house)
 custom.plans[0].items=[{...item('desk',92,80),stored:true}]
 for(const old of [sample,custom]){
   const copy=P.validate(P.clone(old))
   assert.notEqual(copy.id,old.id)
   for(const k of ['plans','baseline','rooms','openings','dividers'])assert.deepEqual(copy[k],old[k])
 }
})
test('无效备份不能导入',()=>{
 const a=P.clone(sample)
 a.plans[0].items[0].type='unknown'
 assert.throws(()=>P.validate(a))
 assert.throws(()=>P.validate({...house,dividers:[]}))
})
const G=require('../geometry.js')
const makeFloor=(outline,extras={})=>P.applyLayout(P.custom('自建',500,500,[]),{outline,walls:[],openings:[],yards:[],...extras}).floor
const shaped=(shape,x=100,y=100,w=200,d=200,a=0)=>({...P.item('box',x,y,a,w,d),name:'转角书桌',shape:G.shape(shape),height:71,color:'cdab91'})
test('L 形家具的缺角允许其他家具重叠其外框',()=>{
 const f=shaped('L')
 assert(!P.overlap(f,P.rect(100,100,100,100)))
 assert(P.overlap(f,P.rect(89,120,13,33)))
 assert(!P.contains(f,160,120))
 assert(P.contains(f,10,160))
 assert(P.overlap(f,{...f}))
 for(const a of [13.14,88.95,233.94,320.23]){
   f.a=a
   const [x,y]=G.world(f,54,47)
   assert(!P.overlap(f,shaped('oval',x,y,36,26,98.1)))
   assert(P.overlap(f,shaped('L',99,89,120,120,a)))
 }
})
test('凹户型不允许家具跨过缺口，允许贴合边缘',()=>{
 const h=makeFloor(G.shape('U',500,500))
 assert(!P.safe(h,P.rect(40,50,390,10)))
 assert(P.safe(h,P.rect(0,0,150,500)))
 assert(!P.safe(h,P.rect(0,0,151,251)))
 assert(P.safe(h,shaped('U',250,250,500,500)))
 assert.equal(P.area(h),20.2)
})
test('斜隔墙、斜门、反向门和双开门',()=>{
 const wall={a:[100,100],b:[350,350],thick:16}
 const h=makeFloor(G.shape('rect',600,600),{walls:[wall],openings:[{key:'i0',kind:'double',start:40,size:180}]})
 const sweeps=P.sweeps(h)
 assert.equal(sweeps.length,2)
 for(const o of sweeps){
   const f=shaped('L',o.x+o.dx*40+o.ux*31,o.y+o.dy*40+o.uy*31,23,21,25.6)
   assert(P.safe(h,f))
   assert(P.inSwing(o,f))
   assert.equal(P.problems(h,[f])[0]?.text,'影响开门')
   assert(!P.inSwing({...o,dx:-o.dx,dy:-o.dy},f))
 }
 assert(!P.safe(h,item('plant',250,250)))
 const p=P.villa().levels[0]
 assert.deepEqual(P.problems(p,[item('arm',438,416,45)]).map(d=>d.text),['影响开门'])
})
test('校验自交、多边形分解面积及所有预设形状',()=>{
 assert(!G.valid([[0,0],[100,100],[20,70],[100,0]]))
 for(const type of ['L','U','oval','rect','angle']){
   const s=G.shape(type,123,74)
   assert(G.valid(s))
   assert(Math.abs(G.triangles(s).reduce((n,p)=>n+G.area(p),0)-G.area(s))<1e-6)
   assert(G.valid([...s].reverse()))
 }
})
test('旋转后沿局部坐标缩放，反向角点保持不动',()=>{
 const f=shaped('L',180,140,113.2,95.7,41.06)
 const n={...f,...G.resize(f,[1,1],G.turn([17.74,-4.12],P.rad(f.a)))}
 assert.equal(n.w,130.94);assert.equal(n.d,91.58)
 assert(G.distance(G.footprint(f)[0],G.footprint(n)[0])<1e-6)
 const one={...f,...G.resize(f,[0,-1],[12,43])}
 assert.equal(one.w,f.w)
 const ratio=G.resize(f,[1,-1],[85,-25],true)
 assert(Math.abs(ratio.w/ratio.d-f.w/f.d)<.001)
})
test('带前后院的两层住宅独立保存，导入保留手绘图形与暂存',()=>{
 const h=P.villa()
 assert.equal(h.levels[0].layout.yards.length,2)
 for(const l of h.levels)assert.deepEqual(P.problems(l,l.baseline),[])
 h.level=1;h.levels[1].locked=false
 h.levels[1].plans[0].items.push({...shaped('L',378,420,97,77,41.06),stored:true})
 const out=P.readProject(P.clone(h))
 assert.equal(out.level,1)
 assert.equal(out.levels[1].locked,false)
 assert.deepEqual(out.levels[1].plans,h.levels[1].plans)
 assert(P.safe(h.levels[0],item('plant',506,1064)))
 assert(!P.safe(h.levels[1],item('plant',506,1064)))
 assert(!P.safe(h.levels[0],item('plant',380,806)))
})
test('锁定布局缩小后，家具进入暂存并保留在旧快照里',()=>{
 const h=P.custom('旧房',800,400,[])
 h.plans[0].items.push(item('table',700,300))
 const g=P.layoutOf(h)
 g.outline=G.shape('angle',400,300)
 const {floor,count}=P.applyLayout(h,g)
 assert.equal(count,1)
 assert(floor.plans[0].items[0].stored)
 assert(!h.plans[0].items[0].stored)
 assert(P.validate(P.clone(floor)))
})
test('旧版两居室转换后所有门窗、家具和方案保持一致',()=>{
 const h=P.demo(),g=P.layoutOf(h),c=P.applyLayout(h,g)
 assert.equal(c.count,0)
 assert.equal(P.sweeps(c.floor).length,5)
 assert.deepEqual(c.floor.plans,h.plans)
 for(const p of c.floor.plans)assert.deepEqual(P.problems(c.floor,p.items),[])
 const copy=P.readProject(P.clone(h))
 assert.equal(copy.levels.length,1)
 assert.equal(copy.levels[0].plans.length,2)
})
test('无效门窗、穿墙户型及重叠院落被拒绝',()=>{
 const g=P.layoutOf(P.demo())
 g.openings[0].size=2700
 assert(G.check(g))
 g.openings=[]
 g.walls[0].a=[-100,400]
 assert(G.check(g))
 g.walls=[]
 g.yards=[{name:'前院',points:G.shape('rect',100,100)}]
 assert(G.check(g))
})

test('改变斜角时，与之相连的隔墙自动对齐',()=>{
 const old=P.villa().levels[1].layout,g=P.clone(old)
 g.outline[1]=[870,5]
 assert(G.check(g))
 G.followPerimeter(old,g)
 assert.equal(G.check(g),'')
 assert(G.nearest(g.outline[0],g.outline[1],g.walls[0].a).dist<1e-6)
 assert.equal(G.check(old),'')
})
test('所有内置家具均可按实测长宽重新缩放并备份高度',()=>{
 const models=require('../models.js')
 for(const id of Object.keys(models)){
   const a=P.item(id,345,266,28.43)
   assert(models[id].height>0)
   const f={...a,...G.resize(a,[-1,1],[-14,10]),height:88.5}
   const floor=makeFloor(G.shape('rect',850,710))
   floor.plans[0].items=[f]
   assert.equal(P.validate(P.clone(floor)).plans[0].items[0].height,88.5)
 }
})


const R=require('../rooms.js'),Guides=require('../guides.js')
const asFloor=g=>P.applyLayout(P.custom('拼接户型',420,360,[]),g).floor
test('所有房间模板拖边和拖角均保持角点数，面积按实际轮廓计算',()=>{
 for(const key of Object.keys(R.templates)){
   const g=R.create(),r=R.make(key)
   g.blocks[0]=r
   const count=r.points.length,old=R.box(r)
   for(let i=0;i<4;i++)R.resize(r,[1,0],23,13)
   R.resize(r,[-1,-1],-15,-9)
   assert.equal(r.points.length,count)
   assert.equal(R.box(r).w,old.w+107)
   assert.equal(R.box(r).d,old.d+9)
   assert.equal(G.check(g),'')
   const h=asFloor(g)
   assert(Math.abs(P.area(h)-Math.abs(G.area(r.points))/1e4)<1e-6)
   assert.equal(h.rooms[0].area,P.area(h))
   if(['U','L','angle','trapezoid'].includes(key))assert(P.area(h)<h.w*h.d/1e4)
 }
})
test('四面墙厚独立，新增房间共用较厚侧，调整墙厚时连同相邻房间移动',()=>{
 const g=R.create(530,360)
 g.blocks[0].sides=[10.5,24,7,35]
 R.add(g,0,'bath')
 R.add(g,1,'hall')
 const [a,b,c]=g.blocks
 assert.equal(R.box(b).l,554)
 assert.equal(b.sides[3],24)
 assert.equal(R.box(c).l,786)
 let old=P.clone(g)
 a.sides[1]=16
 R.follow(g,old,0,1)
 assert.deepEqual(b.sides,[12,12,12,16])
 assert.deepEqual(a.sides,[10.5,16,7,35])
 assert.equal(R.box(b).l,546)
 assert.equal(R.box(c).l,778)
 old=P.clone(g)
 R.resize(a,[1,0],70,0)
 R.follow(g,old,0)
 assert.equal(R.box(c).l,848)
 assert.equal(G.check(g),'')
 assert.equal(G.joins(G.pieces(g)).length,12)
 assert.equal(P.area(asFloor(g)),(600*360+220*180+120*400)/10000)
})
test('移动房间时吸附并留墙，拒绝重叠、墙体不足和无效墙厚',()=>{
 const g=R.create()
 R.add(g,0,'bath')
 const b=g.blocks[1]
 R.shift(b,-6,4)
 assert.match(G.check(g),/墙厚不足/)
 const guides=R.snap(g,1,8)
 assert(guides[0].isWall)
 assert.equal(R.box(b).l,432)
 assert.equal(R.box(b).t,0)
 assert.equal(G.check(g),'')
 R.shift(b,-20,0)
 assert.match(G.check(g),/重叠/)
 R.shift(b,20,0);b.sides[1]=-1
 assert.match(G.check(g),/墙厚/)
 b.sides[1]=12;g.defaultWall=-1
 assert.match(G.check(g),/默认墙厚/)
})
test('上、下、左、右共用墙增减厚度后保持贴合',()=>{
 const shifts=[[0,-312],[432,0],[0,372],[-362,0]]
 for(let i=0;i<4;i++){
   const g=R.create()
   g.blocks.push(R.make('rect',12,'卧室',shifts[i]))
   assert(R.adjacent(...g.blocks,i))
   const old=P.clone(g)
   g.blocks[0].sides[i]=8.5
   R.follow(g,old,0,i)
   assert(R.adjacent(...g.blocks,i))
   assert.equal(g.blocks[1].sides[(i+2)%4],8.5)
   assert.equal(G.check(g),'')
 }
})
test('房间的内部隔墙和门随房间移动、旋转，删除房间校正门窗归属',()=>{
 const g=R.create()
 R.add(g,0,'rect')
 g.walls.push({a:[20,0],b:[20,360],thick:8},{a:[440,220],b:[782,220],thick:10})
 g.openings=[{key:'i0',kind:'d',start:20,size:80},{key:'r1.1',kind:'w',start:100,size:90},{key:'i1',kind:'gap',start:150,size:80}]
 const old=P.clone(g)
 R.shift(g.blocks[1],10,30);R.carry(g,old)
 assert.deepEqual(g.walls[1].a,[450,250])
 R.rotate(g,1)
 assert.deepEqual(g.walls[1].a,[522,38])
 assert.equal(G.check(g),'')
 R.remove(g,0)
 assert.equal(g.blocks.length,1)
 assert.deepEqual(g.openings.map(o=>o.key),['r0.1','i0'])
 assert.equal(G.check(g),'')
})
test('门端点独立伸缩，保留另一端，数值受墙段长度约束',()=>{
 const g=R.create(),o={key:'r0.0',start:20,size:90,kind:'d',height:225.5}
 g.openings.push(o)
 R.resizeOpening(o,0,8,420)
 assert.deepEqual([o.start,o.size],[8,102])
 R.resizeOpening(o,1,161.75,420)
 assert.deepEqual([o.start,o.size],[8,153.75])
 R.resizeOpening(o,1,480,420)
 assert.deepEqual([o.start,o.size],[8,412])
 o.size=485;R.limitOpening(g,o)
 assert.deepEqual([o.start,o.size],[0,420])
 assert.equal(G.check(g),'')
 o.height=0;assert.match(G.check(g),/高度/)
})
test('共享墙在相向房间同步开洞，重叠开口会被拒绝',()=>{
 const g=R.create()
 R.add(g,0,'bath')
 const a={key:'r0.1',start:50,size:90,kind:'d',height:215}
 g.openings=[a]
 const edges=G.pieces(g)
 const cut=G.sharedCut(edges[7],G.aperture(a,edges[1]))
 assert.deepEqual(cut,{start:40,size:90,mirror:true})
 assert.equal(P.sweeps(asFloor(g)).length,1)
 g.openings.push({key:'r1.3',kind:'w',start:80,size:60})
 assert.match(G.check(g),/重叠/)
 g.openings[1].start=0;g.openings[1].size=40
 assert.equal(G.check(g),'')
})
test('拼接项目保留楼层、房间名、尺寸、门高，实际占地限制家具位置',()=>{
 const g=R.create()
 R.add(g,0,'L')
 g.blocks[1].name='书房'
 g.openings.push({key:'r1.0',start:80,size:110,kind:'d',height:220})
 g.yards.push({name:'后院',points:G.shape('rect',420,200).map(([x,y])=>[x,y-200])})
 const h=asFloor(g)
 assert.equal(P.roomOf(h,item('chair',500,300)),'书房')
 assert(!P.safe(h,rect(650,400,75,100)))
 assert(!P.safe(h,rect(408,210,60,60)))
 assert(P.safe(h,rect(500,400,80,100)))
 const p=P.houseProject(h)
 p.levels.push({...asFloor(R.create()),levelName:'2 层'})
 const copy=P.readProject(P.clone(p))
 assert.deepEqual(copy.levels[0].layout,h.layout)
 assert.equal(copy.levels[0].layout.openings[0].height,220)
 assert.equal(copy.levels[0].rooms[1].name,'书房')
 assert.equal(copy.levels[1].rooms.length,1)
})
test('旧版轮廓可转换为首个房间，保留门窗和方案',()=>{
 for(const h of [P.demo(),...P.villa().levels]){
   const g=R.convert(P.layoutOf(h)),floor=P.applyLayout(h,g).floor
   assert.equal(G.check(g),'')
   assert.equal(P.sweeps(floor).length,P.sweeps(h).length)
   assert.deepEqual(floor.plans,h.plans)
 }
})
test('水平、垂直参考线匹配中心和外缘，并排除自身与暂存家具',()=>{
 const a=item('box',200,100,0,100,70),b=item('box',202,168,0,80,60)
 const [x,y]=Guides.match(a,[a,b,{...b,x:200,stored:true}],4)
 assert.equal(x.at,202);assert(x.center);assert.equal(x.delta,2)
 assert.equal(y.at,138);assert(!y.center);assert.equal(y.delta,3)
 assert.deepEqual(Guides.match(a,[a,b],1),[null,null])
})
test('旋转后的异形占地、平行和垂直方向判断及直接定位',()=>{
 const a=shaped('L',160,200,112,93,34.5)
 const box=G.bounds(G.footprint(a))
 const b=item('chair',box.r+20.5,420,0,40,50)
 assert(Math.abs(Guides.match(a,[b],1)[0].delta-.5)<1e-6)
 b.a=125.8
 const v=Guides.orientation(a,[b])
 assert(v.perpendicular);assert(Math.abs(v.delta-1.3)<1e-6)
 b.a=214
 assert(!Guides.orientation(a,[b]).perpendicular)
 b.a=8;assert.equal(Guides.orientation(a,[b]),undefined)
 const f=Guides.coordinate(a,140.5,95.25)
 assert.equal(f.x,140.5);assert.equal(f.y,95.25);assert.equal(f.a,a.a)
 assert(P.safe(asFloor(R.create()),f))
 assert.equal(Guides.coordinate({...a,locked:true},100,100),null)
 assert.equal(Guides.coordinate(a,NaN,100),null)
})


test('L 形内凹处也可贴合，改变整体长宽后内侧房间跟随对应边',()=>{
 const g=R.create()
 g.blocks[0]=R.make('L')
 g.blocks[1]={...R.make('rect'),points:G.shape('rect',140,122).map(([x,y])=>[x+197,y+184])}
 R.snap(g,1,7)
 assert.equal(G.round(R.box(g.blocks[1]).l),192)
 assert.equal(G.round(R.box(g.blocks[1]).t),181.2)
 assert.equal(G.check(g),'')
 const old=P.clone(g)
 R.resize(g.blocks[0],[1,1],100,40)
 R.follow(g,old,0)
 assert.equal(G.round(R.box(g.blocks[1]).l),237)
 assert.equal(G.round(R.box(g.blocks[1]).t),200)
 assert.equal(G.check(g),'')
})


const S=require('../stairs.js')
const stairProject=(key='straight')=>{
 const p=P.houseProject(asFloor(R.create(500,380)))
 const draft=P.layoutOf(p.levels[0])
 draft.stairs=[S.preset(key,[250,190])]
 const pending=P.editStructure(p,draft).project
 assert.equal(pending.levels.length,1)
 assert(pending.levels[0].stairs[0].draft)
 p.levels.push(P.blankCopy(p.levels[0],'2 层'))
 S.bind(p)
 S.connect(draft.stairs[0],0,1)
 const r=P.editStructure(p,draft)
 assert.equal(p.levels.length,2)
 assert.equal(r.project.levels.length,2)
 return r.project
}
const editable=p=>({...P.layoutOf(p.levels[p.level]),stairs:P.clone(p.levels[p.level].stairs)})
test('楼梯只占该层入口，虚线梯段和另一层平台可摆家具',()=>{
 const p=stairProject(),[a,b]=p.levels
 assert(!a.stairs[0].upper&&b.stairs[0].upper)
 const near=item('chair',125,190),far=item('chair',375,190),mid=item('chair',250,190)
 assert(!P.safe(a,near));assert(P.safe(b,near))
 assert(P.safe(a,far));assert(!P.safe(b,far))
 for(const h of p.levels)assert(P.safe(h,mid))
 assert.equal(P.problems(a,[near])[0].text,'占用楼梯出入口')
 assert.equal(P.problems(b,[mid]).length,0)
 assert(!P.safe(a,shaped('L',170,190,90,40,10)))
 assert(!P.safe(a,item('rug',125,190)))
 assert(P.safe(a,rect(165,170,15,36)))
})
test('楼梯模板和自绘路径支持任意旋转、调换方向和不同的出入口尺寸',()=>{
 const shapes=[...Object.keys(S.templates).map(k=>S.preset(k,[330,260])),
   {...S.preset('straight',[0,0]),points:[[60,55],[250,60],[270,280],[550,270],[620,450]]}]
 for(const s of shapes){
   s.lowerDepth=75;s.upperDepth=95
   assert.equal(S.check(s),'')
   const a=S.direction(s)
   S.rotate(s,27.35)
   assert.equal(S.check(s),'')
   assert.equal(G.round(S.direction(s)),G.round(a+27.35))
   for(const [i,v] of S.runs(s).entries()){
     assert(G.valid(v.poly))
     assert(S.hit(s,v.p))
     if(i>0){
       const prev=S.runs(s)[i-1]
       assert(G.distance(prev.poly[1],v.poly[0])<1e-6)
       assert(G.distance(prev.poly[2],v.poly[3])<1e-6)
     }
   }
   const high=S.landing(s,true),low=S.landing(s,false)
   S.reverse(s)
   assert.equal(S.check(s),'')
   assert.equal(S.landing(s,false).w,95)
   assert.equal(S.landing(s,false).x,high.x)
   assert.equal(S.landing(s,true).x,low.x)
 }
})
test('楼梯关联保存在一份项目数据中，从上层改动会同步到下层，撤销草稿不影响原项目',()=>{
 const p=stairProject('elbow')
 p.level=1
 const draft=editable(p)
 draft.stairs[0].width=71.5
 draft.stairs[0].points[0][0]=142.25
 const result=P.editStructure(p,draft),q=result.project
 assert.deepEqual(result.changed,['1 层'])
 assert.equal(p.stairs[0].width,90)
 assert.equal(q.levels[0].stairs[0].width,71.5)
 assert.equal(q.levels[0].stairs[0].points[0][0],142.25)
 assert.equal(q.levels[1].stairs[0].points[0][0],142.25)
 const json=P.clone(q)
 assert.equal(json.stairs.length,1)
 assert(!json.levels.some(h=>h.stairs||h.layout.stairs))
 const loaded=P.readProject(json)
 assert.deepEqual(loaded.stairs,q.stairs)
 assert.deepEqual(loaded.levels[0].stairs,q.levels[0].stairs)
 assert.equal(loaded.levels[1].stairs[0].upper,true)
 const next=editable(loaded);next.stairs=[]
 const cleared=P.editStructure(loaded,next)
 assert(cleared.project.levels.every(h=>!h.stairs.length))
 assert.equal(cleared.project.levels.length,2)
})
test('改变院落偏移不会移动楼梯，楼层原点独立换算',()=>{
 const p=stairProject(),g=editable(p)
 g.yards.push({name:'后院',points:[[0,-200],[500,-200],[500,0],[0,0]]})
 const result=P.editStructure(p,g),q=result.project
 assert.deepEqual(q.stairs,p.stairs)
 assert.deepEqual(q.levels[0].stairs[0].points,[[125,390],[375,390]])
 assert.deepEqual(q.levels[1].stairs[0].points,[[125,190],[375,190]])
 assert.deepEqual(P.editStructure(q,editable(q)).changed,[])
 const villa=P.villa()
 assert.equal(villa.levels[0].stairs[0].points[0][1]-villa.levels[1].stairs[0].points[0][1],230)
 assert(P.readProject(P.clone(villa)))
})
test('占用入口的家具在两层的各方案中暂存，未提交前原项目保持不变',()=>{
 const p=stairProject()
 p.stairs=[];S.bind(p)
 for(const [i,h] of p.levels.entries()){
   const f=item('chair',i?375:125,190)
   h.baseline=[P.clone(f)]
   h.plans[0].items=[P.clone(f),item('chair',250,190)]
   h.plans.push({name:'方案二',items:[P.clone(f)]})
 }
 const g=editable(p)
 g.stairs.push(S.preset('straight',[250,190]))
 S.connect(g.stairs[0],0,1)
 const r=P.editStructure(p,g)
 assert.equal(r.count,4)
 for(const h of r.project.levels){
   assert(h.baseline[0].stored)
   assert(h.plans.every(plan=>plan.items[0].stored))
   assert(!h.plans[0].items[1].stored)
 }
 assert(p.levels.every(h=>!h.plans[0].items[0].stored))
 assert(P.readProject(P.clone(r.project)))
})
test('两层可用区域、隔墙、层间路径重叠和错误楼层关联均校验',()=>{
 const p=stairProject(),g=editable(p)
 g.stairs[0].points[1]=[492,190]
 assert.throws(()=>P.editStructure(p,g),/下楼入口/)
 g.stairs[0].points[1]=[375,190]
 g.walls.push({a:[125,20],b:[125,300],thick:12})
 assert.throws(()=>P.editStructure(p,g),/上楼入口/)
 g.walls=[];g.stairs.push(S.preset('straight',[250,190]))
 S.connect(g.stairs[1],0,1)
 S.rotate(g.stairs[1],90)
 assert.throws(()=>P.editStructure(p,g),/层间重叠/)
 for(const invalid of [{width:0},{lower:1},{lower:-1},{lower:0.25},{points:[]},{points:[[20,20],[21,20]]},{points:[[1,1],[110,20],[1,1]]}]){
   const q=P.clone(p);Object.assign(q.stairs[0],invalid)
   assert.throws(()=>P.readProject(q))
 }
})
test('不同层间可共用相同投影，复制楼层不重复楼梯，移除楼层不残留悬空连接',()=>{
 const p=stairProject()
 p.level=1
 const g=editable(p)
 p.levels.push(P.blankCopy(p.levels[1],'3 层'));S.bind(p)
 g.stairs.push(S.preset('straight',[250,190]))
 S.connect(g.stairs[1],1,2)
 const q=P.editStructure(p,g).project
 assert.deepEqual(q.levels.map(h=>h.stairs.length),[1,2,1])
 q.levels.push(P.blankCopy(q.levels[2],'4 层'));S.bind(q)
 assert.equal(q.levels[3].stairs.length,0)
 S.removeLevel(q,0)
 assert.equal(q.stairs.length,1)
 assert.equal(q.stairs[0].lower,0)
 assert.deepEqual(q.levels.map(h=>h.stairs.length),[1,1,0])
 S.removeLevel(q,1)
 assert.equal(q.stairs.length,0)
 assert(P.readProject(P.clone(q)))
})


const M=require('../selection.js')
const permit=(chosen,enabled=true)=>G.setOverlap(chosen,enabled)
test('框选支持四个方向，按旋转后的真实轮廓完整包围，不选仅擦边的物体',()=>{
 const f=item('chair',100,100,45,60,60)
 const p=G.footprint(f)
 assert(!G.inBox([70,70],[130,130],p))
 for(const a of [[50,50],[150,150],[50,150],[150,50]])assert(G.inBox(a,[200-a[0],200-a[1]],p))
 assert.deepEqual(M.extend(['a'],['a','b']),['a','b'])
 assert.deepEqual(M.extend(['a','b'],['a'],true),['b'])
 assert.deepEqual(M.select([]),{kind:'none'})
 assert.deepEqual(M.select([{kind:'room',i:1}]),{kind:'room',i:1})
})
test('只框选完整包含的户型对象，门窗和隔墙跟随房间且只移动一次',()=>{
 const g=R.create(400,320)
 R.add(g,0,'rect')
 g.walls.push({a:[30,0],b:[30,300],thick:12})
 g.openings.push({kind:'d',key:'i0',start:50,size:80},{kind:'w',key:'r0.0',start:100,size:60})
 g.yards.push({name:'院子',points:[[0,350],[400,350],[400,450],[0,450]]})
 const refs=M.framed(g,[780,330],[-10,-10])
 assert.deepEqual(refs,[{kind:'room',i:0},{kind:'room',i:1}])
 assert.equal(M.framed(g,[15,40],[50,150])[0].kind,'opening')
 assert.equal(M.framed(g,[410,460],[-10,345])[0].kind,'yard')
 M.move(g,[...refs,{kind:'wall',i:0},{kind:'opening',i:0}],[40,10])
 assert.deepEqual(g.walls[0].a,[70,10])
 assert.deepEqual(g.blocks[1].points[0],[452,10])
 assert.equal(g.openings[0].start,50)
 assert.deepEqual(g.yards[0].points[0],[0,350])
 assert.equal(G.check(g),'')
})
test('框选楼梯及旧式外轮廓，单独框选的门窗只沿墙移动',()=>{
 const g={outline:G.shape('rect',600,400),walls:[],yards:[],stairs:[S.preset('straight',[300,200])],
   openings:[{kind:'w',key:'b0',size:70,start:50},{kind:'d',key:'b0',size:80,start:200}]}
 const windows=M.framed(g,[0,-20],[290,10])
 assert.equal(windows.length,2)
 M.move(g,windows,[10,50])
 assert.deepEqual(g.openings.map(o=>o.start),[60,210])
 const list=M.framed(g,[-25,-25],[620,420])
 assert.deepEqual(list.map(r=>r.kind),['body','stairs'])
 M.move(g,list,[20,25])
 assert.deepEqual(g.stairs[0].points[0],[195,225])
 assert.deepEqual(g.outline[0],[20,25])
 assert.equal(G.check(g),'')
})
test('单个开关允许其他任意家具叠放在其上下方，两个未开启的家具仍有冲突',()=>{
 const all=[1,2,3].map(()=>item('night',100,100))
 const [a,b,c]=all
 assert.equal(P.problems(house,all).length,3)
 permit([b])
 assert(G.canOverlap(a,b)&&G.canOverlap(b,a)&&G.canOverlap(c,b))
 assert(!G.canOverlap(a,c))
 assert.deepEqual(P.problems(house,all),[{f:c,p:a,text:'家具重叠'}])
 permit([a,c])
 permit([b],false)
 assert.equal(P.problems(house,all).length,0)
 permit([a,c],false)
 assert.equal(P.problems(house,all).length,3)
})
test('地毯默认可叠放，关闭后参与检查，也能移至上层和下层',()=>{
 const a=item('chair',100,100),r=item('rug',100,100,0,70,70),list=[a,r]
 assert.equal(P.problems(house,list).length,0)
 assert.deepEqual(P.furnitureLayers(list),[r,a])
 G.reorder(P.furnitureLayers(list),[r],'raise')
 assert.deepEqual(P.furnitureLayers(list),[a,r])
 permit([r],false)
 assert.equal(P.problems(house,list).length,1)
 G.reorder(P.furnitureLayers(list),[r],'lower')
 assert.deepEqual(P.furnitureLayers(list),[r,a])
})
test('单步上下移动、置顶置底和多选保持相对顺序，不修改坐标与原始列表',()=>{
 const list=[10,20,30,40,50].map((x,i)=>item('night',x,150))
 const [a,b,c,d,e]=list
 const move=(selected,action)=>G.reorder(P.furnitureLayers(list),selected,action)
 move([c],'raise')
 assert.deepEqual(P.furnitureLayers(list),[a,b,d,c,e])
 move([c],'lower')
 assert.deepEqual(P.furnitureLayers(list),list)
 move([a,c],'raise')
 assert.deepEqual(P.furnitureLayers(list),[b,a,d,c,e])
 move([c,a],'front')
 assert.deepEqual(P.furnitureLayers(list),[b,d,e,a,c])
 move([a,c],'raise')
 assert.deepEqual(P.furnitureLayers(list),[b,d,e,a,c])
 move([c,a],'back')
 assert.deepEqual(P.furnitureLayers(list),[a,c,b,d,e])
 assert.deepEqual(list.map(o=>o.x),[10,20,30,40,50])
})
test('允许重叠后仍检查门扇、隔墙与楼梯，暂存家具能回到许可重叠的位置',()=>{
 const list=[item('night',100,100),item('night',100,100)]
 permit([list[0]])
 assert(P.emptySpot(house,[list[0]],list[1],list[0]))
 assert.equal(list[1].x,100)
 assert.equal(P.problems(house,list).length,0)
 const h=stairProject().levels[0],pad=S.landing(h.stairs[0])
 for(const o of list)Object.assign(o,{x:pad.x,y:pad.y,w:20,d:20})
 assert.deepEqual(P.problems(h,list).map(e=>e.text),['占用楼梯出入口','占用楼梯出入口'])
 for(const o of list)Object.assign(o,{x:266,y:100})
 assert(P.problems(house,list).some(e=>e.text.includes('墙体')))
 for(const o of list)Object.assign(o,{x:300,y:135})
 assert(P.problems(house,list).some(e=>e.text==='影响开门'))
})
test('单个房间设为允许重叠，另一房间和院落都能叠放，室内面积扣除重合部分',()=>{
 const g=R.create(400,300)
 R.add(g,0,'rect')
 const [a,b]=g.blocks
 permit([a])
 const old=P.clone(g)
 R.resize(a,[1,0],20,0)
 R.follow(g,old,0)
 assert.equal(b.points[0][0],412)
 R.shift(b,-112,0)
 assert.equal(G.check(g),'')
 assert.equal(P.area({layout:g}),19.5)
 const copy=g.blocks[R.add(g,1,'rect',true)]
 assert(!G.allows(copy))
 R.shift(copy,-100,0)
 assert.match(G.check(g),/重叠/)
 R.remove(g,2)
 const yard={name:'前院',points:G.shape('rect',100,100)}
 g.yards.push(yard)
 assert(G.canOverlap(a,yard))
 assert.equal(G.check(g),'')
 assert.equal(P.area({layout:g}),19.5)
 permit([a],false)
 assert.match(G.check(g),/重叠/)
 assert(!G.canOverlap(a,yard))
 permit([b,yard])
 assert.equal(G.check(g),'')
})
test('异形房间交点、三重覆盖和内凹缺口均按室内并集计面积',()=>{
 const list=[[[0,0],[100,0],[0,100]],[[0,0],[100,0],[100,100]],[[0,0],[100,0],[0,100]]].map(points=>({points}))
 permit(list)
 assert.equal(G.indoorArea(list),7500)
 const r=R.make('L')
 r.points=G.shape('L',100,100)
 const group=[r,P.clone(r)]
 permit([r])
 assert.equal(G.indoorArea(group),Math.abs(G.area(r.points)))
})
test('房间与家具重叠许可随项目读写，拒绝损坏设置，旧外轮廓转换时保留关系',()=>{
 const h=P.custom('测试',500,400,[]),g=P.layoutOf(h)
 g.yards.push({name:'院子',points:G.shape('rect',100,100)})
 permit([g])
 G.reorder(G.spaceLayers(g),[g],'lower')
 const layout=R.convert(g)
 assert.equal(G.check(layout),'')
 assert(!layout.allowOverlap&&layout.blocks[0].allowOverlap)
 assert.equal(G.spaceLayers(layout)[1],layout.yards[0])
 const floor=P.applyLayout(h,layout).floor
 const all=floor.plans[0].items=[item('night',150,150),item('night',150,150)]
 permit([all[1]])
 G.reorder(P.furnitureLayers(all),[all[0]],'raise')
 const p=P.readProject(P.clone(P.houseProject(floor)))
 const f=p.levels[0]
 assert.equal(P.problems(f,f.plans[0].items).length,0)
 assert.equal(G.check(f.layout),'')
 assert.equal(P.furnitureLayers(f.plans[0].items)[1].id,all[0].id)
 assert.equal(G.spaceLayers(f.layout)[1].name,'院子')
 assert.equal(f.plans[0].items[1].allowOverlap,true)
 f.layout.blocks[0].allowOverlap='invalid'
 assert.throws(()=>P.readProject(P.clone(p)))
 f.layout.blocks[0].allowOverlap=true
 f.plans[0].items[0].layer=-1
 assert.throws(()=>P.readProject(P.clone(p)))
 f.plans[0].items[0].layer=0
 f.plans[0].items[0].stack=[null]
 assert.throws(()=>P.readProject(P.clone(p)))
})

test('旧分组自动转为每个对象的属性，旧地毯保持可叠放，导入和本地加载一致',()=>{
 const h=P.custom('迁移',600,500,[])
 h.layout=R.create(600,500)
 const g=h.layout
 g.yards.push({name:'院子',points:G.shape('rect',200,100)})
 for(const o of M.spaces(g))o.stack=['old']
 const list=h.plans[0].items=[item('night',150,150),item('chair',150,150),item('rug',150,150),item('chair',150,150)]
 list.forEach(o=>delete o.allowOverlap)
 list[0].stack=list[1].stack=['group']
 for(const p of [P.houseProject(P.clone(h)),P.readProject(P.clone(h))]){
   const f=p.levels[0],out=f.plans[0].items
   assert.deepEqual(out.map(G.allows),[true,true,true,false])
   assert(M.spaces(f.layout).every(G.allows))
   assert([...M.spaces(f.layout),...out].every(o=>!o.stack))
   assert.equal(P.problems(f,out).length,0)
 }
})
test('户型调整图层不改门窗所属墙、坐标、楼层和面积，重叠处按顶层房间归类',()=>{
 const g=R.create(420,360)
 R.add(g,0,'rect')
 const [a,b]=g.blocks
 permit([a])
 R.shift(b,-400,0)
 g.openings=[{kind:'w',key:'r1.1',start:50,size:100}]
 const old=P.clone(g),f=item('chair',200,120),h={layout:g}
 assert.equal(P.roomOf(h,f),b.name)
 G.reorder(G.spaceLayers(g),[b],'lower')
 assert.equal(P.roomOf(h,f),a.name)
 assert.equal(G.check(g),'')
 assert.deepEqual(g.openings,old.openings)
 assert.deepEqual(g.blocks.map(o=>o.points),old.blocks.map(o=>o.points))
 assert.equal(P.area(h),P.area({layout:old}))
 const home=P.houseProject(P.applyLayout(P.custom('测试',420,360,[]),g).floor)
 assert.equal(home.levels.length,1)
 assert.equal(home.level,0)
 assert.equal(G.spaceLayers(home.levels[0].layout).at(-1).name,a.name)
})

test('默认墙厚、四面墙和隔墙允许 0，拼接时不留缝，保存后仍可跨区摆放',()=>{
 const g=R.create()
 g.defaultWall=0
 g.blocks[0].sides.fill(0)
 R.add(g,0,'rect')
 g.walls.push({a:[105,0],b:[105,350],thick:g.defaultWall})
 assert.equal(G.check(g),'')
 assert.equal(R.box(g.blocks[1]).l,420)
 assert.deepEqual(g.blocks[1].sides,[0,0,0,0])
 assert.equal(G.joins(G.pieces(g)).length,0)
 const h=asFloor(g)
 assert.deepEqual(P.walls(h),[])
 const cross=item('table',420,160,27.5)
 const other=shaped('L',110,125,145,90)
 h.plans[0].items=[cross,other]
 assert(P.safe(h,cross)&&P.safe(h,other))
 const restored=P.readProject(P.clone(P.houseProject(h))).levels[0]
 assert.deepEqual(restored.layout,g)
 assert.equal(P.problems(restored,restored.plans[0].items).length,0)
 assert(!P.safe(restored,item('table',420,300)))
 assert(!P.safe(restored,item('chair',0,80)))
 for(const k of [-1,151]){
   g.walls[0].thick=k
   assert.match(G.check(g),/厚度/)
 }
 const old=P.layoutOf(P.demo())
 old.defaultWall=0
 assert.equal(R.convert(old).defaultWall,0)
})
test('从任意一侧把共用墙设为 0，再恢复墙厚时重新检查占地',()=>{
 const g=R.create()
 R.add(g,0,'rect')
 const [a,b]=g.blocks
 let old=P.clone(g)
 a.sides[1]=0;R.follow(g,old,0,1)
 assert.equal(b.sides[3],0)
 assert(R.adjacent(a,b,1))
 const h=asFloor(g)
 h.plans[0].items=[item('table',420,150)]
 assert(P.safe(h,h.plans[0].items[0]))
 old=P.clone(g)
 b.sides[3]=7.5;R.follow(g,old,1,3)
 assert.equal(a.sides[1],7.5)
 assert.equal(R.box(b).l-R.box(a).r,7.5)
 assert.equal(P.applyLayout(h,g).count,1)
})
test('零厚度共边可跨越，但家具的中部不能悬在两房之间的空隙上',()=>{
 const g=R.create()
 g.blocks[0].sides.fill(0)
 g.blocks.push(R.make('rect',0,'右侧房间',[420,0]))
 const f=item('box',420,120,0,100,80)
 assert(P.safe(asFloor(g),f))
 R.shift(g.blocks[1],1,0)
 assert(!P.safe(asFloor(g),f))
 R.shift(g.blocks[1],-1,0)
 g.walls.push({a:[440,0],b:[440,300],thick:8})
 assert(!P.safe(asFloor(g),f))
})
test('隔墙上的门窗可独立保留，删除隔墙同步修正其余门窗归属',()=>{
 const g=R.create()
 g.walls.push({a:[90,0],b:[90,360],thick:0},{a:[230,0],b:[230,360],thick:8})
 const edges=G.pieces(g)
 R.addOpening(g,edges.find(e=>e.key==='i0'),110,true)
 R.addOpening(g,edges.find(e=>e.key==='i1'),100,false)
 assert.equal(G.check(g),'')
 assert.equal(P.sweeps(asFloor(g)).length,1)
 R.removeStructure(g,{kind:'wall',i:0})
 assert.equal(g.openings.length,1)
 assert.equal(g.openings[0].key,'i0')
 assert.equal(g.openings[0].kind,'w')
 assert.equal(G.check(g),'')
})
test('先建两层再存平面楼梯，重开后连接二楼、改上端、从二楼解除连接均不增加楼层',()=>{
 const p=P.houseProject(asFloor(R.create(500,380)))
 p.levels.push(P.blankCopy(p.levels[0],'二楼'))
 S.bind(p)
 const g=editable(p)
 g.stairs.push(S.preset('straight',[250,190]))
 const saved=P.readProject(P.clone(P.editStructure(p,g).project))
 assert.equal(saved.levels.length,2)
 assert.deepEqual(saved.levels.map(h=>h.stairs.length),[1,0])
 assert(P.safe(saved.levels[0],item('chair',125,190)))
 const draft=editable(saved)
 S.connect(draft.stairs[0],0,1)
 draft.stairs[0].points[1]=[392.35,171.25]
 const joined=P.readProject(P.clone(P.editStructure(saved,draft).project))
 assert.equal(joined.levels.length,2)
 assert.deepEqual(joined.levels.map(h=>h.stairs.length),[1,1])
 assert.deepEqual(joined.levels[1].stairs[0].points,[[125,190],[392.35,171.25]])
 assert(!P.safe(joined.levels[0],item('chair',125,190)))
 assert(!P.safe(joined.levels[1],item('chair',392,171)))
 joined.level=1
 const detach=editable(joined)
 S.connect(detach.stairs[0],1,null)
 const result=P.editStructure(joined,detach).project
 assert.equal(result.levels.length,2)
 assert.deepEqual(result.levels.map(h=>h.stairs.length),[0,1])
 assert(result.levels[1].stairs[0].draft)
 assert(P.safe(result.levels[1],item('chair',392,171)))
 S.removeLevel(result,0)
 assert.equal(result.stairs[0].lower,0)
 assert(P.readProject(P.clone(result)))
})
test('跨层连接只占两端，楼层删除后更新索引并兼容旧版楼梯',()=>{
 const p=stairProject()
 p.levels.push(P.blankCopy(p.levels[0],'3 层'))
 S.bind(p)
 const g=editable(p)
 S.connect(g.stairs[0],0,2)
 const q=P.readProject(P.clone(P.editStructure(p,g).project))
 assert.deepEqual(q.levels.map(h=>h.stairs.length),[1,0,1])
 assert.equal(S.destination(q.levels[2].stairs[0],2),0)
 assert.equal(S.destination(q.levels[0].stairs[0],0),2)
 S.removeLevel(q,1)
 assert.deepEqual(q.levels.map(h=>h.stairs.length),[1,1])
 assert.equal(S.top(q.stairs[0]),1)
 assert.equal(S.top({lower:2}),3)
 assert.throws(()=>S.connect(g.stairs[0],0,0))
})
const Camera=require('../projection.js')
test('三维拖动跟随鼠标方向，旋转时比例保持稳定，俯视和多层端点可反投影',()=>{
 const scene={levels:[{i:0,h:{w:800,d:650},origin:[0,-90]},{i:1,h:{w:740,d:620},origin:[35,10]}],gap:375}
 const camera={az:0,elev:.5}
 const view=c=>Camera.create(1050,710,scene,c,1.5,{x:21,y:-50})
 const p=[400,550]
 const a=view(camera),b=view(Camera.orbit(camera,80,0)),c=view(Camera.orbit(camera,-80,0))
 assert(b.project(p,0).x>a.project(p,0).x)
 assert(c.project(p,0).x<a.project(p,0).x)
 assert.equal(a.scale,b.scale)
 assert.equal(a.scale,c.scale)
 assert.equal(Camera.orbit(camera,0,2000).elev,Math.PI/2)
 assert(Camera.orbit(camera,0,-2000).elev>0)
 for(const v of [a,b,c,view({az:-1.4,elev:Math.PI/2})]){
   for(const i of [0,1])for(const z of [0,40,120]){
     const projected=v.project(p,i,z)
     assert(G.distance(p,v.unproject(projected,i,z))<1e-6)
     const target={x:projected.x+70,y:projected.y-40}
     const delta=G.sub(v.unproject(target,i),v.unproject(projected,i))
     const next=v.project(G.add(p,delta),i,z)
     assert(Math.hypot(next.x-target.x,next.y-target.y)<1e-6)
   }
 }
})
test('平面图和三维共用的楼梯模板能适配狭长空间并保持居中',()=>{
 for(const [w,d] of [[110,290],[230,180],[700,400]]){
   const b=G.bounds([[30,-90],[30+w,-90+d]])
   for(const key of Object.keys(S.templates)){
     const s=S.fitPreset(key,b),box=G.bounds(S.parts(s).flat())
     assert.equal(S.check(s),'')
     assert(s.draft&&box.w<=w&&box.d<=d)
     assert(Math.abs(box.cx-b.cx)<.01&&Math.abs(box.cy-b.cy)<.01)
     if(w===110&&key==='straight')assert.equal(G.round(S.direction(s)),90)
   }
 }
})

function stairwellProject(){
 const g=R.create(450,400)
 R.add(g,0,'hall')
 g.blocks[1].name='楼梯'
 const p=P.houseProject(asFloor(g))
 p.levels.push(P.blankCopy(p.levels[0],'2 层'))
 return S.bind(p)
}
test('3D 新增楼梯默认连接已有另一层，优先选楼梯间并能从两端保存',()=>{
 for(const i of [0,1])for(const type of Object.keys(S.templates)){
   const p=stairwellProject()
   p.level=i
   const g=editable(p),room=g.blocks[S.suggestedRoom(g)],target=S.suggestedTarget(p,[i])
   assert.equal(room.name,'楼梯')
   assert.equal(target,1-i)
   const s=P.placeStair(p,g,room,target,type)
   assert.equal(s.draft,false)
   assert.equal(s.upper,i===1)
   assert.equal(S.check(s),'')
   assert(G.encloses(room.points,G.footprint(S.landing(s))))
   assert.equal(P.stairInspector(p,g,-1,target)(s).rank,3)
   g.stairs.push(s)
   const saved=P.readProject(P.clone(P.editStructure(p,g).project))
   assert.equal(saved.levels.length,2)
   assert.equal(saved.stairs.length,1)
   assert.deepEqual(saved.levels.map(h=>h.stairs.length),[1,1])
   assert.deepEqual(saved.levels[0].stairs[0].points,saved.levels[1].stairs[0].points)
 }
})
test('层数不足时只建预览，已有多层时支持用户指定的显示层',()=>{
 const p=P.houseProject(asFloor(R.create()))
 const g=editable(p)
 assert.equal(S.suggestedTarget(p),null)
 g.stairs.push(P.placeStair(p,g,g.blocks[0],null,'straight'))
 const saved=P.editStructure(p,g).project
 assert.equal(saved.levels.length,1)
 assert(saved.stairs[0].draft)
 for(const name of ['二楼','三楼'])saved.levels.push(P.blankCopy(saved.levels[0],name))
 assert.equal(S.suggestedTarget(saved,[0,2]),2)
 assert.equal(S.suggestedTarget(saved,[0,1,2]),1)
})
test('五份相同待连接草稿可以保留选中的一份，移入楼梯间后接入二楼',()=>{
 const p=stairwellProject(),g=editable(p)
 g.stairs=Array.from({length:5},()=>S.preset('straight',[225,200]))
 const original=P.clone(g)
 const drop=S.duplicates(g.stairs,2)
 assert.deepEqual(drop,[0,1,3,4])
 g.stairs=g.stairs.filter((s,i)=>!drop.includes(i))
 g.stairs[0]=P.placeStair(p,g,g.blocks[1],null,g.stairs[0],0)
 S.connect(g.stairs[0],0,1)
 const saved=P.editStructure(p,g).project
 assert.equal(saved.stairs.length,1)
 assert.equal(saved.levels[1].stairs.length,1)
 assert(G.encloses(g.blocks[1].points,G.footprint(S.landing(g.stairs[0]))))
 assert.equal(original.stairs.length,5)
 assert.equal(p.levels[0].stairs.length,0)
})
test('清理不会移除已连接楼梯或尺寸与位置有差异的草稿',()=>{
 const a=S.preset('straight',[200,180]),b=P.clone(a)
 S.connect(b,0,1)
 const list=[a,b,{...a,width:71},S.preset('straight',[201,180]),P.clone(a)]
 assert.deepEqual(S.duplicates(list,0),[4])
 assert.deepEqual(S.duplicates(list,1),[0,4])
 assert.equal(list.length,5)
})
test('3D 落点检查能区分本层、另一层以及层间冲突，处理不同楼层的原点',()=>{
 const p=stairwellProject(),g=editable(p)
 const s=P.placeStair(p,g,g.blocks[0],1,'straight')
 p.levels[1].origin=[1100,0]
 let problem=P.stairInspector(p,g,-1,1)(s)
 assert.equal(problem.upper,true)
 assert.match(problem.message,/2 层.*上端/)
 p.levels[1].origin=[0,0]
 const invalid=P.clone(s)
 invalid.points[0][0]=-15
 problem=P.stairInspector(p,g,-1,1)(invalid)
 assert.equal(problem.upper,false)
 assert.match(problem.message,/1 层.*下端/)
 g.stairs.push(s)
 assert.match(P.stairInspector(p,g,-1,1)(s).message,/重叠/)
 assert.equal(P.stairInspector(p,g,0,1)(s).rank,3)
 const other=P.clone(s)
 S.rotate(other,90)
 assert.match(P.stairInspector(p,g,-1,1)(other).message,/占用/)
})
test('3D 放置时避开已有家具，编辑已连接楼梯时排除自身',()=>{
 const p=stairwellProject(),g=editable(p)
 p.levels[0].plans[0].items=[item('chair',100,200)]
 const s=P.placeStair(p,g,g.blocks[0],1,'straight')
 assert(!P.overlap(S.landing(s),p.levels[0].plans[0].items[0]))
 g.stairs.push(s)
 const q=P.editStructure(p,g).project
 assert(!q.levels[0].plans[0].items[0].stored)
 const draft=editable(q)
 assert.equal(P.stairInspector(q,draft,0,1)(draft.stairs[0]).rank,3)
})

test('交换上下楼层保留户型、方案、名称、入口位置和当前层，反向交换还原',()=>{
 const p=stairProject('elbow')
 const [a,b]=p.levels
 a.levelName='2楼';b.levelName='1层'
 a.origin=[3,7];b.origin=[12,-5]
 a.locked=false;b.locked=true
 a.plans.push({name:'方案二',items:[item('chair',225,240)]})
 a.active=1
 b.plans[0].items.push(item('chair',120,110))
 p.stairs[0].lowerDepth=65;p.stairs[0].upperDepth=92
 S.bind(p)
 const before=P.clone(p),low=S.landing(a.stairs[0]),high=S.landing(b.stairs[0])
 const q=S.reorder(p,[1,0])
 assert.deepEqual(P.clone(p),before)
 assert.equal(a.stairs[0].upper,false)
 assert.equal(q.level,1)
 assert.deepEqual(q.levels.map(h=>h.levelName),['1层','2楼'])
 assert.deepEqual(P.clone(q.levels),before.levels.slice().reverse())
 assert.deepEqual(q.stairs[0].points,p.stairs[0].points.slice().reverse())
 for(const [h,pad,upper] of [[q.levels[1],low,true],[q.levels[0],high,false]]){
   const s=h.stairs[0]
   assert.equal(s.upper,upper)
   assert.equal(s.target,upper?0:1)
   const {x,y,w,d}=S.landing(s)
   assert.deepEqual([x,y,w,d],[pad.x,pad.y,pad.w,pad.d])
   assert.equal(P.safe(h,item('chair',x,y)),false)
 }
 const saved=P.readProject(P.clone(q))
 assert.deepEqual(saved.levels[1].stairs,q.levels[1].stairs)
 assert.deepEqual(saved.levels[1].plans,a.plans)
 assert.deepEqual(P.clone(S.reorder(q,[1,0])),before)
})
test('三层调序后跨层和相邻连接正确转换，待连接楼梯留在原来房间',()=>{
 const p=stairProject('return')
 p.levels.push(P.blankCopy(p.levels[1],'阁楼'))
 const draft=S.shared(S.preset('straight',[220,180]),[0,0],2)
 p.stairs.push(draft)
 p.level=2;S.bind(p)
 const q=S.reorder(p,[0,2,1])
 assert.equal(q.level,1)
 assert.deepEqual(q.stairs[0],{...p.stairs[0],top:2})
 assert.deepEqual(q.stairs[1],{...draft,lower:1})
 assert.equal(q.levels[0].stairs[0].target,2)
 assert.equal(q.levels[2].stairs[0].target,0)
 assert.deepEqual(q.levels[1].stairs,p.levels[2].stairs)
 const r=S.reorder(q,[2,0,1])
 assert.deepEqual(P.readProject(P.clone(r)).stairs,r.stairs)
 assert.equal(r.level,2)
 assert.equal(r.stairs[0].lower,0)
 assert.equal(r.stairs[0].top,undefined)
 assert.deepEqual(r.stairs[0].points,p.stairs[0].points.slice().reverse())
 assert.deepEqual(r.stairs[1],draft)
 assert.deepEqual(P.clone(S.reorder(r,[1,0,2])),P.clone(p))
})
test('无楼梯时可调序，重复、缺失或越界的楼层顺序无效',()=>{
 const p=P.houseProject(P.demo())
 p.levels.push(P.blankCopy(p.levels[0],'二楼'))
 const q=S.reorder(p,[1,0])
 assert.equal(q.level,1)
 assert.equal(q.stairs,undefined)
 assert.equal(q.levels[1].plans[0].items.length,34)
 assert(P.readProject(P.clone(q)))
 for(const invalid of [[0,0],[0,1,1],[0],[0,3],[-1,1]])assert.throws(()=>S.reorder(p,invalid))
})

test('删除同名项目只影响指定项，切换索引不改变正在编辑的户型',()=>{
 const homes=[P.houseProject(P.demo()),stairProject('elbow'),P.villa()]
 for(const p of homes)p.name='我的家'
 for(const current of [0,1,2])for(const index of [0,1,2]){
   const list={current,homes}
   const next=P.removeProject(list,index)
   assert.equal(next.homes.length,2)
   assert(!next.homes.includes(homes[index]))
   const expected=current===index?homes[index+1]||homes[index-1]:homes[current]
   assert.equal(next.homes[next.current],expected)
   const reloaded=P.projectList(P.clone(next))
   assert.deepEqual(P.clone(reloaded.homes[reloaded.current]),P.clone(expected))
   assert.equal(reloaded.trash.length,1)
   const restored=P.restoreProject(next,next.trash[0].id)
   assert.deepEqual(restored.homes,list.homes)
   assert.equal(restored.homes[restored.current],expected)
   assert.equal(restored.trash.length,0)
   assert.equal(list.homes.length,3)
 }
})
test('删除最后一个项目后保持空列表，新安装才会载入示例，从回收站恢复完整楼梯',()=>{
 const initial=P.projectList()
 assert.equal(initial.homes.length,1)
 const p=stairProject('return')
 p.level=1
 p.levels[1].plans[0].items.push({...item('chair',70,50),stored:true})
 const before={current:0,homes:[p],trash:[]}
 const empty=P.removeProject(before,0)
 assert.deepEqual(empty.homes,[])
 assert.equal(empty.current,0)
 const reopened=P.projectList(P.clone(empty))
 assert.deepEqual(reopened,empty)
 const restored=P.restoreProject(reopened,reopened.trash[0].id)
 assert.deepEqual(restored,before)
 assert.equal(restored.homes[0].levels[1].stairs[0].target,0)
 assert.equal(restored.homes[0].levels[1].plans[0].items[0].stored,true)
})
test('恢复项目保留随后新建或切换的项目，无效删除不会更改列表',()=>{
 const p=P.villa(),list=P.projectList()
 const original=P.clone(list)
 for(const i of [undefined,NaN,-1,1,0.2,'0'])assert.throws(()=>P.removeProject(list,i))
 assert.deepEqual(P.clone(list),original)
 const next=P.removeProject(list,0)
 next.homes.push(p)
 const restored=P.restoreProject(next,next.trash[0].id)
 assert.equal(restored.homes[restored.current],p)
 assert.equal(restored.homes[0],list.homes[0])
 assert.equal(P.projectList({homes:[p],current:7}).current,0)
})

test('回收站按删除时间精确保留 72 小时，刷新不延长期限，到期拒绝恢复',()=>{
 const t=Date.UTC(2026,11,30,16,59,59,300),end=t+72*60*60*1000
 const old=P.projectList({current:0,homes:[P.demo()]},t)
 assert.deepEqual(old.trash,[])
 const removed=P.removeProject(old,0,t),id=removed.trash[0].id
 assert.equal(P.expiresAt(removed.trash[0]),end)
 const reopened=P.projectList(P.clone(removed),end-1)
 assert.equal(reopened.trash[0].deletedAt,t)
 assert.equal(P.restoreProject(reopened,id,end-1).homes.length,1)
 assert.throws(()=>P.restoreProject(reopened,id,end),/过期/)
 assert.deepEqual(P.projectList(P.clone(removed),end),{current:0,homes:[],trash:[]})
 assert.deepEqual(P.liveTrash(reopened,end+1),[])
})
test('多份同名项目独立计时和恢复，过期条目不影响较新的条目',()=>{
 const t=Date.UTC(2026,0,1),hour=3600000
 const a=stairProject('elbow'),b=P.villa(),c=P.houseProject(P.demo())
 a.name=b.name=c.name='我的家'
 let list=P.removeProject({homes:[a,b,c],current:1},2,t)
 const idC=list.trash[0].id
 list=P.removeProject(list,0,t+hour)
 const idA=list.trash[0].id
 list=P.removeProject(list,0,t+2*hour)
 const idB=list.trash[0].id
 const reopened=P.projectList(P.clone(list),t+24*hour)
 assert.deepEqual(reopened.trash.map(o=>o.id),[idB,idA,idC])
 const first=P.restoreProject(reopened,idC,t+24*hour)
 assert.equal(first.current,0)
 assert.deepEqual(first.homes[0],c)
 assert.throws(()=>P.restoreProject(first,idC,t+24*hour))
 const second=P.restoreProject(first,idB,t+25*hour)
 assert.deepEqual(second.homes[second.current],c)
 assert.deepEqual(second.homes[0],b)
 const last=P.restoreProject(second,idA,t+26*hour)
 assert.equal(last.trash.length,0)
 assert.deepEqual(last.homes,[a,b,c])
 const later=P.projectList(P.clone(list),t+73*hour)
 assert.deepEqual(later.trash.map(o=>o.id),[idB])
 const recovered=P.restoreProject(later,idB,t+73*hour)
 assert.deepEqual(recovered.homes,[b])
 assert.equal(recovered.homes[0].levels[1].stairs[0].target,0)
 assert.equal(recovered.trash.length,0)
})
test('已恢复的项目再次删除，从第二次删除重新计算保留期',()=>{
 const t=Date.UTC(2026,0,1),day=86400000
 const list=P.projectList()
 const a=P.removeProject(list,0,t)
 const b=P.restoreProject(a,a.trash[0].id,t+day)
 const c=P.removeProject(b,0,t+2*day)
 assert.equal(P.expiresAt(c.trash[0]),t+5*day)
 assert.throws(()=>P.restoreProject(c,a.trash[0].id,t+2*day))
 assert.equal(P.liveTrash(c,t+3*day).length,1)
 assert.equal(P.liveTrash(c,t+5*day).length,0)
})

test('回收站只永久删除指定的同名项目，保留当前户型和其他项目的恢复期限',()=>{
 const now=Date.UTC(2026,11,31)
 let list=P.projectList({homes:[P.villa(),P.demo(),P.demo(),P.demo()],current:0},now)
 for(let i=0;i<3;i++)list=P.removeProject(list,1,now+i)
 const before=P.clone(list),[a,b,c]=list.trash
 const one=P.purgeProjects(list,[b.id],now+10)
 assert.deepEqual(one.trash,[a,c])
 assert.equal(one.homes,list.homes)
 assert.deepEqual(P.clone(list),before)
 assert.throws(()=>P.restoreProject(one,b.id,now+10))
 assert.equal(P.restoreProject(one,a.id,now+10).homes.length,2)
 const multiple=P.purgeProjects(list,[a.id,c.id],now+10)
 assert.deepEqual(multiple.trash,[b])
 assert.equal(multiple.current,0)
 assert.equal(P.projectList(P.clone(multiple),now+10).trash[0].deletedAt,b.deletedAt)
})
test('全选只删除确认过的条目，确认期间新移入的项目保留，可在没有当前户型时清空回收站',()=>{
 const now=Date.UTC(2026,0,1)
 let list=P.projectList({homes:[P.demo(),P.villa(),P.demo()],current:1},now)
 list=P.removeProject(P.removeProject(list,0,now),0,now)
 const ids=list.trash.map(o=>o.id)
 list=P.removeProject(list,0,now)
 const remaining=P.purgeProjects(list,ids,now)
 assert.deepEqual(remaining.trash,[list.trash[0]])
 const empty=P.purgeProjects(list,list.trash.map(o=>o.id),now)
 assert.deepEqual(P.projectList(P.clone(empty),now),{homes:[],current:0,trash:[]})
})
test('未选中、过期、无效或已恢复的条目不会造成部分永久删除',()=>{
 const t=Date.UTC(2026,0,1)
 const p=P.projectList({homes:[P.demo(),P.villa()],current:0},t)
 const list=P.removeProject(P.removeProject(p,1,t),0,t+100)
 const [a,b]=list.trash,before=P.clone(list)
 assert.throws(()=>P.purgeProjects(list,[],t+150))
 assert.throws(()=>P.purgeProjects(list,[a.id,'absent'],t+150))
 assert.throws(()=>P.purgeProjects(list,[a.id,b.id],P.expiresAt(b)))
 assert.deepEqual(P.clone(list),before)
 const restored=P.restoreProject(list,a.id,t+150)
 assert.throws(()=>P.purgeProjects(restored,[a.id,b.id],t+150))
 assert.equal(restored.trash[0].id,b.id)
})
