/* Geometry in centimetres. Local +y is the front. */
const models = (()=>{
const lib={}, oak='ce975e', walnut='8e5937', honey='dfb984', white='fffcf4', black='393738', sage='899986', linen='ebddc9', clay='c77947'
let parts
function make(id,name,cat,w,d,draw,extra={}){
  parts=[]
  lib[id]={id,name,cat,w,d,parts,...extra}
  draw()
  lib[id].height=Math.max(1,Math.round(Math.max(...parts.map(p=>p[2]+p[5]/2))))
}
function b(x,y,z,w,d,h,r,c,mat=0,az=0,ax=0,ay=0){parts.push([x,y,z,w,d,h,r,c,mat,az,ax,ay])}
function feet(w,d,h,c=walnut,t=5){
 for(let x of [-w/2,w/2])for(let y of [-d/2,d/2]) b(x,y,h/2,t,t,h,t*.24,c,1,0,-Math.sign(y)*4,Math.sign(x)*4)
}
function books(x,y,z,scale=1){
 ;['a16a4b','fffaf3','49635b'].forEach((c,i)=>b(x,y,z+(1+i*2)*scale,27*scale,20*scale,2*scale,.4,c,0,i===2?8:-6))
 b(x-3,y+1,z+6*scale,12*scale,14*scale,.6,.2,linen,0,8)
}
function greenery(x,y,z,s){
 b(x,y,z+s*12,28*s,28*s,s*28,7*s,white)
 b(x,y,z+s*26,24*s,24*s,s*2,-1,walnut)
 b(x,y,z+s*47,s*3,s*3,s*55,.2,'58713a')
 for(let i=0;i<17;i++){
  let a=i*137.5, t=a*Math.PI/180, r=s*(i<9?18:10)
  b(x+Math.cos(t)*r,y+Math.sin(t)*r,z+(i*3+33)*s,(i<9?44:32)*s,15*s,4*s,-1,['456941','61834b','385834','769553','648045'][i%5],4,a,10,-(i%4)*9)
 }
}
function sofa(w,arms,c,pads){
 let seat=w-arms*2
 feet(w-24,66,17)
 b(0,0,21,w-2,88,21,6,c,2)
 b(0,-36,48,w-3,18,65,8,c,2)
 for(let sign of [-1,1]){
  b(sign*(w-arms)/2,0,39,arms,90,44,arms*.44,c,2)
 }
 for(let i=0;i<pads;i++){
  let x=seat*((i+.5)/pads-.5)
  b(x,6,39,seat/pads-.5,78,19,8,c,2)
  b(x,-24,65,seat/pads-.8,25,49,10,c,2,0,10)
 }
 if(w>120){
  b(-seat/2+23,-1,64,43,18,43,8,'c07b4f',2,-22,14,-13)
  b(seat/2-26,-4,61,45,21,42,9,'969f82',2,21,18,8)
  b(seat/2-39,8,59,46,17,30,7,white,2,15,22)
 }
}
make('sofa','三人沙发','客厅',220,90,()=>sofa(220,18,'e8dac5',3))
make('arm','休闲单椅','客厅',82,90,()=>sofa(82,13,clay,1))
make('coffee','长方茶几','客厅',120,60,()=>{
 feet(95,39,36,walnut,6)
 b(0,0,16,98,44,3,1,oak,1)
 b(0,0,38,120,60,6,3,'d3a370',1)
 books(-27,-2,41,1.1)
 b(28,2,44,29,29,5,-1,walnut)
 b(28,2,48,17,17,12,-1,white)
 b(28,2,53,14,14,3,-1,'684731')
})
make('tv','电视柜','客厅',180,40,()=>{
 feet(162,27,16,walnut)
 b(0,0,30,180,40,28,2,oak,1)
 b(0,19,30,65,3,22,1,'603d27')
 b(0,21,29,67,2,2,.3,honey)
 for(let x of [-60,60])b(x,20,30,54,3,23,.6,linen)
 b(0,-3,45,47,18,2,1,black)
 b(0,-3,51,10,5,13,.4,black)
 b(0,-3,89,125,6,70,1,'28262a')
 b(0,.2,89,121,1,66,.3,'444446')
 greenery(-76,1,45,.31)
 books(75,0,44,.76)
})
function bed(w,blanket){
 b(0,0,18,w-3,206,31,5,oak,1)
 b(0,-99,51,w,12,102,5,honey,1)
 b(0,5,41,w,198,24,8,white,2)
 b(0,31,52,w,148,18,8,'f2ede2',2)
 b(0,-32,62,w-2,24,7,3,white,2)
 let n=w>130?2:1
 for(let i=0;i<n;i++){
  let x=(i-(n-1)*.5)*w/n
  b(x,-69,61,Math.min(82,w/n-6),45,18,8,white,2,i?3:-3,6)
  b(x,-56,69,Math.min(70,w/n-10),30,13,6,'f3e6d2',2,0,8)
 }
 b(0,61,60,w,65,9,4,blanket,2)
 b(0,35,65,w,12,5,2,blanket,2)
 for(let x of [-1,1]){
  b(x*(w/2-3),61,47,6,65,30,2,blanket,2)
  b(x*(w/2-14),61,64,1.5,64,1,.25,linen,2)
 }
}
make('bed','双人床','卧室',180,210,()=>bed(180,'819381'))
function cabinet(w,d,h,n,c){
 b(0,-2,h/2,w,d-4,h,1.5,c,1)
 for(let j=0;j<n;j++){
  let x=(j+.5-n/2)*w/n
  b(x,d/2-2,h/2+1,w/n-.7,4,h-4,1,c,1)
  b(x+(j%2?-1:1)*(w/n/2-5),d/2,h*.48,2.6,3,h/7,1,walnut,1)
 }
}
make('closet','四门衣柜','卧室',200,60,()=>cabinet(200,60,208,4,'ddba92'))
function table(w,d,h,c){
 feet(w-14,d-14,h-2,walnut)
 b(0,0,h-7,w-10,d-10,9,2,c,1)
 b(0,0,h,w,d,5,2,c,1)
}
make('table','餐桌','餐厅',140,80,()=>{
 table(140,80,75,'cb935a')
 b(0,0,78,35,80,1,0,linen,3)
 greenery(0,0,79,.42)
})
make('chair','餐椅','餐厅',45,46,()=>{
 feet(34,35,43,walnut,4)
 b(0,1,43,45,44,6,2,oak,1)
 b(0,1,49,43,41,8,4,'dec9a9',2)
 for(let x of [-18,18]) b(x,-17,65,4,4,46,1,walnut,1,0,7)
 b(0,-20,80,45,6,22,3,oak,1)
})
make('desk','书桌','书房',130,60,()=>{
 table(130,60,74,honey)
 b(0,-15,78,42,19,2,1,black)
 b(0,-15,84,7,7,12,.5,black)
 b(0,-15,101,61,4,36,1,black)
 b(0,-12,101,58,1,33,.5,'56636a')
 b(2,11,78,42,15,2,1,'524d46')
 books(48,2,77,.85)
 greenery(-49,-10,77,.42)
})
make('office','办公椅','书房',56,56,()=>{
 for(let i=0;i<3;i++)b(0,0,6,53,5,5,2,black,0,i*60)
 b(0,0,26,9,9,41,4,black)
 b(0,1,48,55,52,13,6,'758287',2)
 b(0,-20,75,51,14,61,6,'667378',2,0,5)
})
make('plant','落地绿植','装饰',76,76,()=>greenery(0,0,0,.96))
make('lamp','落地灯','装饰',45,45,()=>{
 b(0,0,4,37,37,8,-1,walnut)
 b(0,0,80,4,4,160,1,walnut,1)
 b(0,0,152,45,45,42,-1,'ffe8b7',2)
 b(0,0,173,14,14,4,-1,honey)
})
make('night','床头柜','卧室',48,43,()=>{
 cabinet(48,43,47,1,oak)
 b(0,0,48,48,43,3,1,honey,1)
 b(0,0,51,19,19,3,1,walnut)
 b(0,0,59,4,4,17,1,walnut,1)
 b(0,0,71,31,31,24,-1,'fff3d0',2)
})
make('single','单人床','卧室',120,210,()=>bed(120,'899faf'))
make('loveseat','双人沙发','客厅',162,90,()=>sofa(162,16,'8b9a84',2))
make('shelf','书柜','书房',110,36,()=>{
 for(let x of [-53,53])b(x,0,92,4,36,184,1,oak,1)
 for(let i=0;i<=4;i++){
  b(0,0,3+45*i,109,36,4,1,oak,1)
  if(i===4)break
  for(let j=0;j<6;j++)b((i%2?-1:1)*(45-6*j),0,20+45*i,5.8,23,28+Math.cos(j)*4,.2,[sage,white,clay,walnut][j%4])
 }
})
make('rug','编织地毯','装饰',280,190,()=>{
 b(0,0,1,280,190,1.8,.7,'f3e9d4',3)
 for(let x of [-1,1]) for(let i=0;i<2;i++){
  b(x*(131-4*i),0,2,1.6,174-8*i,.5,.2,'cbb699',3)
  b(0,x*(86-4*i),2,264-8*i,1.6,.5,.2,'cbb699',3)
 }
},{flat:true})
make('side','餐边柜','餐厅',150,42,()=>{
 cabinet(150,42,85,4,'c28b58')
 books(39,2,85)
 greenery(-45,0,85,.5)
})
make('fridge','冰箱','厨卫',74,70,()=>{
 b(0,-4,93,74,62,186,3,'c2c7c6')
 for(let x of [-18,18])b(x,30,128,35,9,114,3,'d9dcd8')
 b(0,30,35,72,9,68,2,'d9dcd8')
})
function base(w=120){
 cabinet(w,60,84,w===120?3:2,'d5b796')
 b(0,0,86,w,60,4,.7,'f3f0e9')
}
make('counter','地柜','厨卫',100,60,()=>base(100))
make('stove','灶台','厨卫',120,60,()=>{
 base()
 b(0,0,89,82,47,2,1,'474746')
 for(let x of [-22,22]){
  b(x,-3,91,31,31,3,-1,'282827')
  b(x,-3,92,19,19,2,-1,'706e69')
  for(let a of [0,90])b(x,-3,94,34,3,2,1,black,0,a)
  b(x,16,93,7,7,4,-1,'a8a7a0')
 }
})
make('sink','水槽柜','厨卫',120,60,()=>{
 base()
 b(0,0,89,85,46,3,1,'c1c4bf')
 for(let x of [-20,20])b(x,0,90,38,39,3,1,'989f9f')
 b(0,-16,98,5,5,20,1,'e1e2df')
 b(0,-7,108,5,23,4,1,'e1e2df')
})
make('basin','洗手台','厨卫',90,55,()=>{
 cabinet(90,55,83,2,honey)
 b(0,0,85,90,55,5,2,white)
 b(0,1,89,65,38,13,-1,white)
 b(0,1,95,52,28,1,-1,'e4e6e5')
 b(0,1,96,6,6,2,-1,'868686')
 b(0,-21,95,5,5,18,1,'aaa9a3')
 b(0,-13,104,5,20,4,1,'c1c7c6')
})
make('wc','马桶','厨卫',42,70,()=>{
 b(0,-6,21,36,51,42,10,white)
 b(0,8,37,42,54,24,-1,white)
 b(0,7,48,42,54,8,-1,'fafaf7')
 b(0,-25,54,42,20,48,5,white)
 b(0,-25,79,8,8,2,-1,'b5b6b5')
})
make('bath','浴缸','厨卫',160,78,()=>{
 b(0,0,27,160,78,54,16,white)
 b(0,0,53,144,62,7,-1,'dde7e7')
 b(-66,0,55,7,23,5,2,'a3afae')
 b(-63,0,58,13,5,4,1,'bcc4c4')
})
make('box','自定义家具','其他',90,50,()=>b(0,0,35,90,50,70,3,honey,1))
return lib
})()
if(typeof module!=='undefined')module.exports=models
