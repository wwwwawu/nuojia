/* Orthographic camera. Model distances use cm, pointer coordinates use CSS pixels.
   The fit is fixed during orbit, independently of the heading and pitch. */
const Projection=(()=>{
 const limit=(v,l,r)=>Math.max(l,Math.min(r,v))
 function orbit(start,dx,dy){
   return {az:start.az-dx*.005,elev:limit(start.elev+dy*.005,.12,Math.PI/2)}
 }
 function frame(levels,gap){
   let l=Infinity,t=l,r=-l,b=-l,low=l,high=-l
   for(const {i,h,origin:[x,y]} of levels){
     const margin=h.layout?.blocks?Math.max(14,...h.layout.blocks.flatMap(o=>o.sides)):14
     const a=h.frameBounds||{l:0,t:0,r:h.w,b:h.d}
     l=Math.min(l,x+a.l-margin);r=Math.max(r,x+a.r+margin)
     t=Math.min(t,y+a.t-margin);b=Math.max(b,y+a.b+margin)
     low=Math.min(low,i*gap);high=Math.max(high,i*gap)
   }
   const w=r-l,d=b-t
   return {cx:(l+r)/2,cy:(t+b)/2,cz:(low+high)/2+55,w,d,rise:high-low}
 }
 function create(width,height,scene,camera,zoom,pan){
   const {levels,gap}=scene,{az,elev}=camera,C=Math.cos(az),S=Math.sin(az),s=Math.sin(elev),c=Math.cos(elev)
   const f=scene.frame||frame(levels,gap),{cx,cy,cz,w,d,rise}=f
   const extent=Math.hypot(w,d)
   const scale=Math.max(.001,Math.min((width-46)/(extent+16),(height-155)/(extent*(rise?.62:.86)+rise+145)))*zoom
   const ox=width/2+pan.x,oy=height/2+pan.y
   const origins=new Map(levels.map(o=>[o.i,o.origin]))
   function project(p,i,z=0){
     const base=origins.get(i),x=p[0]+base[0]-cx,y=p[1]+base[1]-cy
     return {x:ox+scale*(x*C-y*S),y:oy+scale*((x*S+y*C)*s-(i*gap+z-cz)*c)}
   }
   function unproject(p,i,z=0){
     const base=origins.get(i),x=(p.x-ox)/scale,y=((p.y-oy)/scale+(i*gap+z-cz)*c)/s
     return [x*C+y*S+cx-base[0],y*C-x*S+cy-base[1]]
   }
   return {cx,cy,cz,C,S,s,c,scale,ox,oy,origins,project,unproject}
 }
 return {frame,orbit,create}
})()
if(typeof module!=='undefined')module.exports=Projection
