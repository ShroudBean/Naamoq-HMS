const sharp=require('../hotel/node_modules/sharp'),fs=require('node:fs')
;(async()=>{
const result={}
for(const size of [375,1440]){
 result[size]=[]
 for(const key of ['original','live']){
  const input='evidence/'+key+'-full-'+size+'.png'
  result[size].push('data:image/webp;base64,'+(await sharp(input).webp({quality:90}).toBuffer()).toString('base64'))
 }
}
const html=fs.readFileSync('compare-template.html','utf8').replace('/*images*/',JSON.stringify(result))
fs.writeFileSync('Compare-Naamoq.html',html)
})()
