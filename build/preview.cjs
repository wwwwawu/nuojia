const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const files=['index.html','style.css','assets/logo.svg','app.js','selection.js','rooms.js','guides.js','stairs.js','geometry.js','designer.js','plan.js','models.js','icons.js','images.js','projection.js','spatial.js','scene-editor.js','draw.js','nuojia.html']
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
http.createServer((req,res)=>{
 const p=req.url==='/'?'index.html':req.url.slice(1)
 if(!files.includes(p)||!fs.existsSync(p)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':types[path.extname(p).slice(1)]+'; charset=utf-8','Cache-Control':'no-store'})
 fs.createReadStream(p).pipe(res)
}).listen(4173,'127.0.0.1',()=>console.log('Previewing at http://127.0.0.1:4173'))
