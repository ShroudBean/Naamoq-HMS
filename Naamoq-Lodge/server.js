// Only files in the packaged public directory can be served.
const http=require('node:http')
const path=require('node:path')
const fs=require('node:fs')
const zlib=require('node:zlib')
const crypto=require('node:crypto')
const types={'.css':'text/css','.html':'text/html','.js':'text/javascript','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain'}
const root=path.join(__dirname,'public'),assets=new Map()
for(const name of fs.readdirSync(root,{recursive:true})){
  const file=path.join(root,name),type=types[path.extname(name)]
  if(!type||!fs.statSync(file).isFile())continue
  const data=fs.readFileSync(file)
  assets.set('/'+name.split(path.sep).join('/'),{data,type,gzip:type.startsWith('text/')?zlib.gzipSync(data):null,
    etag:'W/"'+crypto.createHash('sha256').update(data).digest('hex').slice(0,20)+'"'})
}
const headers={
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
 'Strict-Transport-Security':'max-age=86400','Referrer-Policy':'no-referrer',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
 'X-Robots-Tag':'noindex, noarchive'
}
http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{...headers,Allow:'GET, HEAD'}).end()
  const url=req.url.split('?')[0]
  const asset=assets.get(url==='/'?'/index.html':url)
  if(!asset)return res.writeHead(404,headers).end()
  const compressed=asset.gzip&&/\bgzip\b/.test(req.headers['accept-encoding']||'')
  const body=compressed?asset.gzip:asset.data
  const h={...headers,'Content-Type':asset.type+(asset.type.startsWith('text/')?'; charset=utf-8':''),
    'Cache-Control':url.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache',
    'ETag':asset.etag,'Vary':'Accept-Encoding'}
  if(req.headers['if-none-match']===asset.etag)return res.writeHead(304,h).end()
  if(compressed)h['Content-Encoding']='gzip'
  res.writeHead(200,{...h,'Content-Length':body.length})
  res.end(req.method==='GET'?body:undefined)
}).listen(Number(process.env.PORT||5293),process.env.PORT?'0.0.0.0':'127.0.0.1')

