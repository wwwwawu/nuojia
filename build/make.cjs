const lib=require('../models.js')
require('node:fs').writeFileSync('build/models.txt',Object.values(lib).map(({id,w,d,parts})=>[id,w,d,parts.length].join(' ')+'\n'+parts.map(p=>p.join(' ')).join('\n')).join('\n'))
