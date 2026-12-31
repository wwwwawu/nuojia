const fs = require('node:fs')
const images = Object.fromEntries(fs.readdirSync('assets').filter(p=>p.endsWith('.webp')).map(p=>[p.slice(0,-5),'data:image/webp;base64,'+fs.readFileSync('assets/'+p).toString('base64')]))
fs.writeFileSync('images.js','const images = '+JSON.stringify(images)+';\n')
