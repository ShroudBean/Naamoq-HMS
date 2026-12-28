import fs from "node:fs"
import sharp from "sharp"
import {gzipSync} from "node:zlib"
import {createElement} from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {MountainSnow} from "lucide-react"

const out="cloud/site"
fs.mkdirSync(out,{recursive:true})
for(const name of ['index.html','site.css','site.js'])fs.copyFileSync('site/'+name,out+'/'+name)
fs.copyFileSync("node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",out+"/inter.woff2")
const icon=renderToStaticMarkup(createElement(MountainSnow,{size:24,color:"white",strokeWidth:1.65}))
fs.writeFileSync(out+'/mark.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#172a21"/><g transform="translate(6 6)">'+icon+'</g></svg>')
for (const [key,name] of Object.entries({desk:"desktop",rooms:"preview-desk",food:"preview-food",register:"preview-register",bill:"room-0"})){
 await sharp("site/previews/"+key+".png").webp({quality:90}).toFile(out+'/'+key+'.webp')
}
await sharp('site/previews/ilam.png').webp({quality:88}).toFile(out+'/ilam.webp')
for(const font of ['instrument-italic.woff2','instrument-OFL.txt'])fs.copyFileSync('site/'+font,out+'/'+font)
fs.copyFileSync('Inter-license.txt',out+'/Inter-license.txt')
const files={}
for(const name of ['index.html','site.css','site.js','desk.webp','bill.webp','rooms.webp','register.webp','food.webp','mark.svg','inter.woff2','ilam.webp','instrument-italic.woff2','instrument-OFL.txt','Inter-license.txt']){
 const type={txt:"text/plain",svg:"image/svg+xml",woff2:"font/woff2",css:"text/css",js:"text/javascript",html:"text/html; charset=utf-8",webp:"image/webp"}[name.split('.').pop()]
 files[name==='index.html'?'/':'/'+name]=[type,gzipSync(fs.readFileSync(out+'/'+name)).toString('base64')]
}
fs.writeFileSync('cloud/public.mjs',`import {Buffer} from 'node:buffer'
const files=${JSON.stringify(files)}
export default {fetch(request){
 const url=new URL(request.url)
 if(!['GET','HEAD'].includes(request.method)||!Object.hasOwn(files,url.pathname))return new Response("Not found",{status:404})
 const [type,gz]=files[url.pathname]
 return new Response(request.method==='HEAD'?null:Buffer.from(gz,"base64"),{encodeBody:'manual',headers:{'Content-Type':type,'Content-Encoding':'gzip','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self';object-src 'none';frame-ancestors 'none';base-uri 'none'"}})
}}`)
