// Serve only the packaged comparison files. No write routes or hotel service.
const http = require("node:http")
const fs = require("node:fs")
const path = require("node:path")
const files = new Map()
for (const file of ["index.html", "ui.js", "desk.js", "Inter-license.txt", "Noto-Sans-Devanagari-license.txt","shadcn-LICENSE.txt","redesign/review/index.html","redesign/desktop.png","redesign/mobile.png"]) {
  files.set("/"+file, fs.readFileSync(path.join(__dirname,file)))
}
for (const id of ["previous","redesign"]) {
  const page = fs.readFileSync(path.join(__dirname,id,"index.html"))
  files.set("/"+id+"/index.html",page)
  for(const [url] of page.toString().matchAll(/\/(?:previous|redesign)\/assets\/[\w.-]+\.(?:css|js)/g)){
    files.set(url,fs.readFileSync(path.join(__dirname,url)))
  }
}
if(files.size!==15) throw Error("Missing comparison files")
const types={".png":"image/png",".js":"text/javascript",".html":"text/html",".css":"text/css",".txt":"text/plain"}
const headers={
  "Content-Security-Policy":"default-src 'none'; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; img-src 'self' data: blob:; font-src data:; script-src 'self'; style-src 'self' 'unsafe-inline'",
  "X-Content-Type-Options":"nosniff","X-Frame-Options":"SAMEORIGIN",
  "Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, noarchive",
  "Permissions-Policy":"camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security":"max-age=86400","Cache-Control":"no-cache"
}
http.createServer((req,res)=>{
  if(!["GET","HEAD"].includes(req.method))return res.writeHead(405,{...headers,Allow:"GET, HEAD"}).end()
  let url=req.url.split("?")[0]
  if(url==="/previous"||url==="/redesign"||url==="/redesign/review")url+="/"
  if(url.endsWith("/"))url+="index.html"
  const data=files.get(url)
  if(!data)return res.writeHead(404,headers).end()
  res.writeHead(200,{...headers,"Content-Type":types[path.extname(url)]+(url.endsWith(".png")?"":"; charset=utf-8"),"Content-Length":data.length})
  res.end(req.method==="GET"?data:undefined)
}).listen(Number(process.env.PORT||8080),"0.0.0.0")

