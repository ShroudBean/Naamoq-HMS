import {rolldown} from "rolldown"
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from "node:fs"
import {gzipSync} from "node:zlib"
mkdirSync("cloud",{recursive:true})
const encode=body=>gzipSync(body).toString("base64")
const html=readFileSync("dist/index.html","utf8").replace("<html ",'<html data-cloud="true" data-desk="server" ')
const assets={"/":["text/html",encode(html)]}
for(const name of readdirSync("dist/assets")){
 if(!/\.(js|css)$/.test(name))throw Error("Check asset type: "+name)
 assets["/assets/"+name]=[name.endsWith(".js")?"text/javascript":"text/css",encode(readFileSync("dist/assets/"+name))]
}
// Only the public staff app shell is cached. No credentialed API or guest responses.
const revision=Object.keys(assets).join(":")
const worker=`const name="desk-"+${JSON.stringify(revision)},urls=${JSON.stringify(Object.keys(assets))}
self.addEventListener("install",e=>e.waitUntil(caches.open(name).then(c=>c.addAll(urls)).then(()=>self.skipWaiting())))
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ids=>Promise.all(ids.filter(id=>id.startsWith("desk-")&&id!==name).map(id=>caches.delete(id)))).then(()=>clients.claim())))
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=="GET"||url.origin!==location.origin||!urls.includes(url.pathname))return
 event.respondWith(fetch(event.request).catch(()=>caches.open(name).then(cache=>cache.match(url.pathname))))
})`
assets["/staff-sw.js"]=["text/javascript",encode(worker)]
writeFileSync("cloud/assets.json",JSON.stringify(assets))
const bundle=await rolldown({input:"worker.mjs",platform:"neutral",external:[/^node:/,"cloudflare:workers"]})
await bundle.write({file:"cloud/app.mjs",format:"esm",minify:true})
await bundle.close()

