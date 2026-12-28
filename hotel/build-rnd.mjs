import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MountainSnow} from 'lucide-react'

mkdirSync("cloud",{recursive:true})
const files={}
function add(url, mime, body){files[url]=[mime,gzipSync(body).toString('base64')]}
const source=readFileSync("dist/index.html","utf8")
if(source.includes("data-desk"))throw Error("Only standalone builds may be published as R&D")
const page=source.replace('<html ','<html data-rnd="true" ').replace('<title>Naamoq • Hotel desk</title>',`<title>Naamoq HMS · R&amp;D</title>
    <link rel="manifest" href="/manifest.webmanifest">
    <meta name="theme-color" content="#f6f7f9">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <link rel="apple-touch-icon" href="/icon-180.png">
    <link rel="icon" href="/icon-192.png">
    <script src="/offline.js" defer></script>`)
add('/','text/html; charset=utf-8',page)
for(const name of readdirSync('dist/assets')){
 if(!/^index-[A-Za-z0-9_-]+\.(css|js)$/.test(name))throw Error('Unexpected asset')
 add('/assets/'+name,(name.endsWith('.js')?'text/javascript':'text/css')+'; charset=utf-8',readFileSync('dist/assets/'+name))
}
const icon=renderToStaticMarkup(createElement(MountainSnow,{size:24,color:"white",strokeWidth:1.65}))
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#111827"/><g transform="translate(100 90) scale(13)">'+icon+'</g><rect x="223" y="406" width="66" height="15" rx="7" fill="#6199ff"/></svg>'
for(const size of [180,192,512])add('/icon-'+size+'.png','image/png',await sharp(Buffer.from(svg)).resize(size,size).png().toBuffer())
add('/manifest.webmanifest','application/manifest+json',JSON.stringify({
 id:'/',name:'Naamoq HMS R&D',short_name:'Naamoq R&D',start_url:'/',scope:'/',display:'standalone',background_color:'#f6f7f9',theme_color:'#f6f7f9',
 icons:[192,512].map(size=>({src:'/icon-'+size+'.png',type:'image/png',sizes:size+'x'+size,purpose:'any maskable'}))
}))
add('/offline.js','text/javascript',"if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});")
const id="rnd-"+createHash("sha256").update(JSON.stringify(files)).digest("hex").slice(0,16)
add('/sw.js','text/javascript',`
const key=${JSON.stringify(id)},files=${JSON.stringify(Object.keys(files))}
self.addEventListener("install",e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files))))
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('rnd-')&&name!==key)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=="GET"||u.origin!==self.location.origin||!files.includes(u.pathname))return
 e.respondWith(caches.open(key).then(async c=>(await c.match(u.pathname))||fetch(e.request)))
})
`)
writeFileSync('cloud/rnd.mjs',`import {Buffer} from 'node:buffer'
${readFileSync("exchange.mjs","utf8").replace("export async function exchange","async function exchange")}
const files=${JSON.stringify(files)}
export default {fetch(request,env){
 const path=new URL(request.url).pathname
 if(path==='/exchange')return exchange(request,env)
 if(!['GET','HEAD'].includes(request.method)||!Object.hasOwn(files,path))return new Response('Not found',{status:404})
 const [mime,content]=files[path]
 return new Response(request.method==='HEAD'?null:Buffer.from(content,'base64'),{encodeBody:'manual',headers:{
 'Content-Type':mime,'Content-Encoding':'gzip','Cache-Control':'no-cache',
 'Content-Security-Policy':"default-src 'self'; connect-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
 'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'
 }})
}}
`)

