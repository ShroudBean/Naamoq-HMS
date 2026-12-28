const sharp = require('../hotel/node_modules/sharp')
async function prepare(){
 for (const name of ['lodge','room','table']){
 const img=sharp('art/'+name+'.png')
 const {width,height}=await img.metadata()
 const span=Math.round(height*.94)
 const left=Math.min(width-span,Math.round(width*({lodge:.686,room:.74,table:.686}[name])-span*.5))
 await img.clone().webp({quality:86}).toFile('public/'+name+'.webp')
 await img.clone().extract({left,top:0,width:span,height}).webp({quality:84}).toFile('public/'+name+'-small.webp')
 }
}
prepare()
