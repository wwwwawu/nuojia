/* Geometric guides use the occupied outline, including rotated and custom furniture. */
const Guides=(G=>{
 const bounds=f=>G.bounds(G.footprint(f))
 function match(f,others,tolerance){
   const a=bounds(f),result=[null,null]
   for(const o of others){
     if(o===f||f.id&&o.id===f.id||o.stored)continue
     const b=bounds(o),dist=Math.hypot(b.cx-a.cx,b.cy-a.cy)
     for(let axis=0;axis<2;axis++){
       const [lo,hi,mid,from,to]=axis?['t','b','cy','l','r']:['l','r','cx','t','b']
       const pairs=[[mid,mid],[lo,lo],[hi,hi],[lo,hi],[hi,lo]]
       for(const [p,q] of pairs){
         const delta=b[q]-a[p]
         if(Math.abs(delta)>tolerance)continue
         const score=Math.abs(delta)+tolerance*(Math.min(dist/5000,.2)+(p===mid?0:.035))
         if(result[axis]&&result[axis].score<=score+1e-9)continue
         result[axis]={axis,delta,score,center:p===mid,at:b[q],from:Math.min(a[from],b[from]),to:Math.max(a[to],b[to])}
       }
     }
   }
   return result
 }
 function orientation(f,others,tolerance=2){
   let best
   for(const other of others){
     if(other===f||f.id&&other.id===f.id||other.stored)continue
     const quarter=Math.round((f.a-other.a)/90)
     const delta=other.a+90*quarter-f.a
     if(Math.abs(delta)>tolerance)continue
     const score=Math.abs(delta)+Math.hypot(f.x-other.x,f.y-other.y)/2000
     if(!best||score<best.score)best={delta,other,perpendicular:!!(quarter%2),score}
   }
   return best
 }
 function coordinate(f,x,y){
   if(f.locked||![x,y].every(n=>Number.isFinite(n)&&Math.abs(n)<=25000))return null
   return {...f,x,y}
 }
 return {match,orientation,coordinate}
})(typeof module!=='undefined'?require('./geometry.js'):Geo)
if(typeof module!=='undefined')module.exports=Guides
