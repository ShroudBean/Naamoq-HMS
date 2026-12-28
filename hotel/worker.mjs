import {base32,counter,recapKey,checkRecaps,inactive,statusOf,reviewDocument} from "./assurance8.mjs"
import {initialize,evidence,health,redact,fiscalReview} from "./controls.mjs"
import {clock} from "./src/domain.ts"
import {Records,schema} from "./records.mjs"
import { DurableObject } from "cloudflare:workers";
import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { staff, username, project, initialHotel, editHotel, updated } from "./shared.mjs";
import assets from "./cloud/assets.json";

const headers={
  'Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'self'; connect-src 'self' wss://naamoq-hotels.adventurepoke2.workers.dev; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
  'Strict-Transport-Security':'max-age=15552000',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Robots-Tag':'noindex, nofollow'
}
const reply=(status,data={},id)=>Response.json(data,{status,headers:id===undefined?headers:{...headers,'Set-Cookie':'__Host-hms='+id+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+(id?28800:0)}})
const sha=value=>createHash('sha256').update(value).digest('hex')
const random=()=>Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("hex")
const same=(a,b)=>typeof b==="string" && a.length===b.length && timingSafeEqual(Buffer.from(a),Buffer.from(b))
async function derive(pass,salt){
  const key=await crypto.subtle.importKey("raw",Buffer.from(pass),"PBKDF2",false,["deriveBits"])
  const out=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:Buffer.from(salt,"hex"),iterations:100000},key,256)
  return Buffer.from(out).toString("hex")
}
export default {
 async fetch(req,env){
  const url=new URL(req.url),path=url.pathname
  if(url.protocol!=="https:" && url.hostname!=="127.0.0.1")return reply(403)
  if(req.method==="GET" && Object.hasOwn(assets,path)){
    const [type,gz]=assets[path]
    return new Response(Buffer.from(gz,"base64"),{encodeBody:"manual",headers:{...headers,"Content-Type":type+"; charset=utf-8","Content-Encoding":"gzip","Cache-Control":path==="/"?"no-store":"private, max-age=86400"}})
  }
  if(req.headers.get("Origin")!==url.origin)return reply(403)
  const cookie=req.headers.get("Cookie")?.match(/(?:^|;\s*)__Host-hms=([a-f0-9]{64})(?:;|$)/)?.[1]
  const key=cookie?sha(cookie):"-"
  const workspace=url.searchParams.get("workspace")??"first-hotel"
  const outlet=url.searchParams.get("outlet")??"main"
  if(!/^[a-z0-9-]{3,40}$/.test(workspace)||!/^(main|[a-f0-9]{16})$/.test(outlet))return reply(400)
  const config=JSON.parse(env.WORKSPACE_HASHES||"{}")
  const sandbox=env.SELF_ENROLL==="local-only"&&url.hostname==="127.0.0.1"
  if(workspace!=="first-hotel"&&!Object.hasOwn(config,workspace)&&!(sandbox&&/^trial-[a-f0-9]{24}$/.test(workspace)))return reply(403)
  const desk=env.HOTELS.getByName(workspace)
  if(path==="/events" && req.method==="GET" && req.headers.get("Upgrade")?.toLowerCase()==="websocket"){
    return desk.fetch(new Request(url.origin+"/events",{headers:{Upgrade:"websocket","X-Session":key,"X-Outlet":outlet,"X-Grant":url.searchParams.get("grant")||""}}))
  }
  if(req.method!=="POST"||req.headers.get("Content-Type")!=="application/json")return reply(403)
  const size=Number(req.headers.get("Content-Length"))
  if(size<2||size>(["/save","/command"].includes(path)?6000000:200000))return reply(413)
  let body
  try {body=await req.json()} catch{return reply(400)}
  if(!body||typeof body!=="object")return reply(400)
  const ip=req.headers.get("CF-Connecting-IP")||"local"
  if(path==="/trial"){
    if(!sandbox||workspace!=="first-hotel"||outlet!=="main")return reply(403)
    const id="trial-"+random().slice(0,24)
    return env.HOTELS.getByName(id).handle("/enroll",body,"-",sha(ip),id,"main",null,true)
  }
  return desk.handle(path,body,key,sha(ip),workspace,outlet,req.headers.get("X-Grant"),false,sandbox)
 }
}

export class HotelDesk extends DurableObject {
 constructor(ctx,env){
   super(ctx,env)
   this.kv=ctx.storage.kv
   this.sql=ctx.storage.sql
   schema(this.sql)
 }
 session(key){
   if(key==="-")return
   const s=this.kv.get("session:"+key)
   if(!s||s.until<=Date.now()||!s.grant||s.epoch!==(this.env.SESSION_EPOCH||"v8")||s.role!=="owner"&&this.kv.get("plan")?.state==="paused")return
   const r=new Records(this.ctx.storage,s.outlet)
   const user=s.role==="owner"?this.kv.get("user:owner"):r.get("user:"+s.account)
   if(user&&sha(user.grant+s.outlet)===s.grant)return s
 }
 end(key){
   if(key==="-")return
   this.kv.delete("session:"+key)
   for(const socket of this.ctx.getWebSockets(key))try{socket.close(4001,"Signed out")}catch{}
 }
 prune(account,outlet){
   for(const [id,s] of this.kv.list({prefix:"session:"})){
     if(s.until<=Date.now()||(s.account===account&&(!outlet||s.outlet===outlet)))this.end(id.slice(8))
   }
 }
 async fetch(req){
   const key=req.headers.get("X-Session")
   const s=this.session(key)
   if(!s||s.outlet!==req.headers.get("X-Outlet")||s.grant!==req.headers.get("X-Grant"))return reply(401)
   const pair=new WebSocketPair()
   this.ctx.acceptWebSocket(pair[1],[key])
   pair[1].send(String(new Records(this.ctx.storage,s.outlet).get("latest")))
   return new Response(null,{status:101,webSocket:pair[0]})
 }
 webSocketMessage(ws){ws.close(1008,"Read only")}
 webSocketClose(ws,code){try{ws.close(code)}catch{}}
 webSocketError(ws){try{ws.close(1011)}catch{}}
 notify(version,outlet){
   for(const ws of this.ctx.getWebSockets()){
     try{
       const s=this.session(this.ctx.getTags(ws)[0]);if(s){if(s.outlet===outlet)ws.send(String(version))}
       else ws.close(4001,"Signed out")
     }catch{}
   }
 }
 async handle(path,body,key,ip,workspace,outlet,grant,enrolling=false,sandbox=false){
  try{
   const r=new Records(this.ctx.storage,outlet),latest=r.get("latest")
   const active=this.session(key),current=active?.outlet===outlet?active:null
   const role=current?.role,actor=current?.account
   const atomic=fn=>this.ctx.storage.transactionSync(fn)
   const info=s=>({device:s.device,recap:recapKey(r,s.grant),role:s.role,account:s.account,until:s.until,grant:s.grant,offlineKey:s.offlineKey,outlet,workspace,setup:false})
   if(path==="/status")return reply(200,current?info(current):{setup:outlet==="main"&&!latest,protectedSetup:true,trial:sandbox&&workspace==="first-hotel"})
   const issue=(account,user,where=outlet)=>{
     const id=random(),s={device:random().slice(0,24),epoch:this.env.SESSION_EPOCH||"v8",role:account.split(":")[0],account,outlet:where,until:Date.now()+28800000,
       grant:sha(user.grant+where),offlineKey:sha(user.grant+"offline/"+where)}
     this.end(key);this.prune()
     this.kv.put("session:"+sha(id),s)
     return s.outlet===outlet?reply(200,info(s),id):reply(200,{outlet:where},id)
   }
   if(enrolling&&path==="/enroll")path="/setup"
   if(path==="/setup"||path==="/login"||path==="/recover"||path==="/claim"){
     const now=Date.now(),bucket=this.kv.get("attempt:"+ip)
     if(bucket?.until>now&&bucket.count>=12)return reply(429)
     if(!bucket||bucket.until<=now)for(const [id,b] of this.kv.list({prefix:"attempt:"}))if(b.until<=now)this.kv.delete(id)
     this.kv.put("attempt:"+ip,bucket?.until>now?{...bucket,count:bucket.count+1}:{count:1,until:now+60000})
     if(!["owner",...staff].includes(body.role)||typeof body.pass!=="string"||body.pass.length<12||body.pass.length>160)return reply(400)
     const account=username(body.role,body.username)
     if(account!=="owner"&&!account.includes(":"))return reply(401)
     if(path==="/claim"){
       if(!latest||!staff.includes(body.role)||typeof body.invite!=="string"||body.invite.length!==64)return reply(403)
       const valid=()=>{
         const ticket=r.get("invite:"+account)
         return ticket?.epoch===(this.kv.get("inviteEpoch")||"initial")&&ticket?.until>Date.now()&&same(sha(body.invite),ticket.digest)&&!r.get("user:"+account)&&this.kv.get("plan")?.state!=="paused"
       }
       if(!valid())return reply(403)
       const salt=random(),digest=await derive(body.pass,salt)
       if(!valid())return reply(409)
       atomic(()=>{
          r.del("invite:"+account)
          r.put("user:"+account,{salt,digest,grant:random()})
          r.audit(account,"accepted invitation")
       })
       return reply(200)
     }
     if(path==="/recover"){
       if(account!=="owner"||outlet!=="main"||!latest||typeof body.recovery!=="string"||!same(sha(body.recovery),r.get("recovery")))return reply(403)
       const salt=random(),digest=await derive(body.pass,salt)
       if(!same(sha(body.recovery),r.get("recovery")))return reply(409)
       atomic(()=>{
         r.del("recovery")
         r.del("factor");r.del("candidate-factor")
         this.kv.put("inviteEpoch",random())
         r.put("user:owner",{salt,digest,grant:random()})
         r.audit("owner","recovery consumed")
       })
       this.prune("owner")
       return reply(200,{},"")
     }
     if(path==="/setup"){
       const configs=JSON.parse(this.env.WORKSPACE_HASHES||"{}")
       const expected=workspace==="first-hotel"?this.env.SETUP_HASH:Object.hasOwn(configs,workspace)?configs[workspace]:null
       if(outlet!=="main"||latest||account!=="owner"||(!enrolling&&(typeof body.code!=="string"||!same(sha(body.code.trim()),expected))))return reply(403)
       const n=Number(body.count)
       if(!Number.isInteger(n)||n<1||n>80||!body.property?.trim())return reply(400)
       const salt=random(),digest=await derive(body.pass,salt)
       if(r.get("latest"))return reply(409)
       atomic(()=>{
         r.persist(initialHotel(body,n),"owner","setup")
         r.put("user:owner",{salt,digest,grant:random()})
       })
     }else{
       if(!latest)return reply(401)
       const get=()=>account==="owner"?this.kv.get("user:owner"):r.get("user:"+account)
       const digest=await derive(body.pass,get()?.salt||random())
       const user=get()
       if(!same(digest,user?.digest))return reply(401)
       if(this.kv.get("plan")?.state==="paused"&&account!=="owner")return reply(403)
       if(account==="owner"){
         const mfa=this.kv.get("factor")
         if(mfa){
           const step=counter(mfa.secret,body.otp,mfa.last)
           if(step===null)return reply(401)
           this.kv.put("factor",{...mfa,last:step})
         }
       }
       atomic(()=>initialize(r))
       if(!user.grant){user.grant=random();this.kv.put((account==="owner"?"":r.prefix)+"user:"+account,user)}
     }
     return issue(account,account==="owner"?this.kv.get("user:owner"):r.get("user:"+account))
   }
   // Every endpoint below is bound to the cookie, live account grant, URL outlet and role.
   if(!current||body.role!==role||grant!==current.grant||body.scope!==current.grant)return reply(401)
   if(r.get("format")!==7)atomic(()=>initialize(r))
   if(path==="/logout"){this.end(key);return reply(200,{},"")}
   const owner=role==="owner"
   const deny=(code=403)=>{
     if(["/export","/restore","/staff","/revoke","/adjust","/command","/work","/save"].includes(path))
       r.audit(actor,path,latest,"denied "+code)
     return reply(code)
   }
   if(path==="/read")return reply(200,body.version===latest?null:project(role,r.load(latest)))
   if(path==="/export"){
     const allowed=owner?["register","registerPrint","inventory","period","backup","bill","tasks","cash","report"]:role==="desk"?["bill"]:role==="tasks"?["tasks"]:[]
     if(!allowed.includes(body.kind))return deny()
     if(body.version!==latest)return deny(409)
     r.audit(actor,"export "+body.kind)
     return reply(200,body.kind==="backup"?r.load(latest):{allowed:true})
   }
   if(owner){
     if(path==="/security")return reply(200,{enabled:!!this.kv.get("factor"),hasRecovery:!!this.kv.get("recovery")})
     if(path==="/reconcile-status")return reply(200,statusOf(r,body.ids))
     if(path==="/billing-preview"){
       const draft=reviewDocument(r,r.load(latest),body.reference,workspace)
       r.audit(actor,"internal statement review")
       return reply(200,draft)
     }
     if(path==="/invite"&&staff.includes(body.staff)){
       const name=username(body.staff,body.username)
       if(!name.includes(":")||r.get("user:"+name))return deny(409)
       if(body.cancel===true){r.del("invite:"+name);r.audit(actor,"cancel invitation "+name);return reply(200)}
       const invite=random()
       atomic(()=>{
         r.put("invite:"+name,{digest:sha(invite),until:Date.now()+900000,epoch:this.kv.get("inviteEpoch")||"initial"})
         r.audit(actor,"invite "+name)
       })
       return reply(200,{invite})
     }
     if(path==="/plan")return reply(200,this.kv.get("plan")||{state:"pilot"})
     if(path==="/subscription"&&["pilot","paused","requested"].includes(body.state)){
       const prior=this.kv.get("plan")||{state:"pilot",version:0}
       if(body.requestId!==undefined){
         if(typeof body.requestId!=="string"||!/^[-a-f0-9]{36}$/.test(body.requestId))return deny(400)
         const known=this.kv.get("plan-event:"+body.requestId)
         if(known)return known.state===body.state&&known.outlet===outlet?reply(200,prior):deny(409)
       }
       if(body.version!==undefined&&body.version!==(prior.version||0))return deny(409)
       const next={state:body.state,at:new Date().toISOString(),billing:"simulation",version:(prior.version||0)+1}
       atomic(()=>{
         this.kv.put("plan",next)
         if(body.requestId)this.kv.put("plan-event:"+body.requestId,{state:body.state,outlet})
         r.audit(actor,"plan "+prior.state+" to "+next.state)
       })
       if(next.state==="paused")for(const [id,s] of this.kv.list({prefix:"session:"}))if(s.role!=="owner")this.end(id.slice(8))
       return reply(200,next)
     }
     if(path==="/devices"){
       const devices=[]
       for(const [id,s] of this.kv.list({prefix:"session:"}))if(s.outlet===outlet&&this.session(id.slice(8)))
         devices.push({device:s.device,account:s.account,until:s.until,here:id.slice(8)===key})
       return reply(200,devices)
     }
     if(path==="/disconnect"){
       if(!body.device||body.device===current.device)return deny()
       for(const [id,s] of this.kv.list({prefix:"session:"})){
         if(s.outlet===outlet&&s.device===body.device){
           this.end(id.slice(8));r.audit(actor,"ended session "+s.account);return reply(200)
         }
       }
       return deny()
     }
     if(path==="/health")return reply(200,{...health(r),fiscal:fiscalReview(r.load(latest),r)})
     if(path==="/evidence"&&["journal","audit"].includes(body.channel)){
       if(body.after===0)r.audit(actor,"export evidence "+body.channel)
       return reply(200,evidence(r,body.after,body.channel))
     }
     if(["/recovery-code","/redact","/factor-start","/factor-finish","/retired-drafts","/lost","/hold"].includes(path)){
       const user=this.kv.get("user:owner")
       const tries=this.kv.get("proof-attempts")
       if(tries?.until>Date.now()&&tries.count>=5)return reply(429)
       const reservation=tries?.until>Date.now()?{...tries,count:tries.count+1}:{until:Date.now()+60000,count:1}
       this.kv.put("proof-attempts",reservation)
       if(typeof body.proof!=="string"||body.proof.length>160||!same(await derive(body.proof,user.salt),user.digest)||!this.session(key))return deny()
       // Charge failures, including in-flight verifications, without locking out successful operators.
       const live=this.kv.get("proof-attempts")
       if(live?.until===reservation.until)this.kv.put("proof-attempts",{...live,count:Math.max(0,live.count-1)})
       if(path==="/factor-start"){
         if(this.kv.get("factor")||!this.kv.get("recovery"))return deny(409)
         const secret=random().slice(0,40)
         this.kv.put("candidate-factor",{secret,until:Date.now()+300000,device:current.device})
         return reply(200,{secret:base32(secret)})
       }
       if(path==="/factor-finish"){
         const pending=this.kv.get("candidate-factor")
         if(this.kv.get("factor")||!pending||pending.until<=Date.now()||pending.device!==current.device||!this.kv.get("recovery"))return deny()
         const step=counter(pending.secret,body.otp)
         if(step===null){
           if((pending.failures||0)>=4)this.kv.delete("candidate-factor")
           else this.kv.put("candidate-factor",{...pending,failures:(pending.failures||0)+1})
           return deny()
         }
         atomic(()=>{
           this.kv.put("factor",{secret:pending.secret,last:step})
           this.kv.delete("candidate-factor")
           r.audit(actor,"authenticator activated")
         })
         for(const [id,s] of this.kv.list({prefix:"session:"}))if(s.account==="owner"&&s.device!==current.device)this.end(id.slice(8))
         return reply(200)
       }
       if(path==="/lost"){
         if(!r.users().includes(body.account))return deny()
         const name=body.account,prior=r.get("user:"+name)
         atomic(()=>{
           if(prior.grant)inactive(r,name,sha(prior.grant+outlet))
           r.del("user:"+name);r.del("invite:"+name)
           r.audit(actor,"lost device suspended "+name)
         })
         this.prune(name,outlet)
         return reply(200)
       }
       if(path==="/retired-drafts"){
         const summaries=checkRecaps(r,body.grants)
         r.audit(actor,"retired draft review")
         return reply(200,summaries)
       }
       if(path==="/hold"){
         if(typeof body.hold!=="boolean"||!r.load(r.get("latest")).stays.some(x=>x.id===body.reference&&!x.redacted))return deny(400)
         const holds=r.get("legalHolds")||[]
         const next=holds.filter(x=>x!==body.reference)
         if(body.hold)next.push(body.reference)
         r.put("legalHolds",next);r.audit(actor,body.hold?"retention hold added":"retention hold released")
         return reply(200,{count:next.length})
       }
       if(path==="/recovery-code"){
         const secret=random()
         atomic(()=>{this.kv.put("recovery",sha(secret));r.audit(actor,"recovery issued")})
         return reply(200,{secret})
       }
       if(r.get("legalHolds")?.length)return deny(409)
       if(body.confirm!=="REMOVE"||body.version!==latest||r.get("latest")!==latest)return deny(409)
       const h=r.load(latest)
       redact(h,body.reference)
       h.version++
       atomic(()=>{
         r.persist(h,actor,"guest redaction")
         r.clearHistoryBefore(h.version)
       })
       this.notify(h.version,outlet)
       return reply(200)
     }
     if(path==="/password"){
       const tries=this.kv.get("owner-attempts")
       if(tries?.until>Date.now()&&tries.count>=5)return reply(429)
       this.kv.put("owner-attempts",tries?.until>Date.now()?{...tries,count:tries.count+1}:{until:Date.now()+60000,count:1})
       const user=this.kv.get("user:owner")
       if(![body.oldPass,body.newPass].every(p=>typeof p==="string"&&p.length>=12&&p.length<=160)||body.oldPass===body.newPass||
          !same(await derive(body.oldPass,user.salt),user.digest)){
         r.audit(actor,"password change",latest,"denied")
         return reply(403)
       }
       const salt=random(),digest=await derive(body.newPass,salt)
       if(!this.session(key))return reply(401)
       atomic(()=>{
         this.kv.delete("recovery")
         this.kv.put("user:owner",{salt,digest,grant:random()})
         r.audit(actor,"password change")
       })
       this.prune("owner")
       return reply(200,{},"")
     }
     const outlets=()=>["main",...this.kv.get("outlets")||[]]
     if(path==="/outlets")return reply(200,outlets().map(id=>{
       const o=new Records(this.ctx.storage,id)
       return {id,name:o.get("label")||o.load(o.get("latest")).property}
     }))
     if(path==="/create"){
       const n=Number(body.count),ids=outlets()
       if(!Number.isInteger(n)||n<1||n>80||typeof body.property!=="string"||!body.property.trim()||ids.length>=40)return deny(400)
       const id=random().slice(0,16),o=new Records(this.ctx.storage,id)
       if(ids.includes(id))return reply(409)
       atomic(()=>{
         this.kv.put("outlets",[...ids.slice(1),id])
         o.persist(initialHotel(body,n),actor,"setup")
         r.audit(actor,"create outlet "+id)
       })
       return reply(200,{id})
     }
     if(path==="/switch"&&outlets().includes(body.target)){
       r.audit(actor,"switch "+body.target)
       return issue(actor,this.kv.get("user:owner"),body.target)
     }
     if(path==="/users")return reply(200,r.users())
     if(path==="/staff"&&staff.includes(body.staff)){
       const account=username(body.staff,body.username),old=body.previous||account
       if(!account.includes(":")||typeof body.pass!=="string"||body.pass.length<12||body.pass.length>160)return deny(400)
       const prior=r.get("user:"+old)
       if(body.previous&&(!r.users().includes(old)||(old!==account&&r.get("user:"+account))))return deny(409)
       const salt=random(),digest=await derive(body.pass,salt)
       if(!this.session(key))return reply(401)
       if(r.get("user:"+old)?.digest!==prior?.digest||(old!==account&&r.get("user:"+account)))return deny(409)
       atomic(()=>{
         if(prior?.grant)inactive(r,old,sha(prior.grant+outlet))
         r.del("invite:"+account)
         if(old!==account)r.del("user:"+old)
         r.put("user:"+account,{salt,digest,grant:random()})
         r.audit(actor,(prior?"replace "+old+" with ":"grant ")+account)
       })
       this.prune(old,outlet)
       return reply(200)
     }
     if(path==="/revoke"&&r.users().includes(body.account)){
       atomic(()=>{const u=r.get("user:"+body.account);if(u?.grant)inactive(r,body.account,sha(u.grant+outlet));r.del("user:"+body.account);r.del("invite:"+body.account);r.audit(actor,"revoke "+body.account)})
       this.prune(body.account,outlet)
       return reply(200)
     }
     if(path==="/history")return reply(200,r.history())
     if(path==="/audit")return reply(200,r.report(body.before))
     if(path==="/ledger")return reply(200,r.ledger(body.shift,body.before))
   }
   if(!(owner&&["/restore","/adjust","/save"].includes(path)||path==="/command"&&["owner","desk"].includes(role)||path==="/work"&&["kitchen","tasks"].includes(role)))return deny()
   const retry=r.check(body.requestId,[workspace,outlet,grant,path,body])
   r.requestId=body.requestId
   if(retry.prior){
     if(!retry.match)return deny(409)
     r.audit(actor,path,latest,"duplicate")
     return reply(200,{...project(role,r.load(latest)),acceptedRevision:retry.prior.revision})
   }
   if(body.version!==latest||body.businessDay!==undefined&&body.businessDay!==clock().day)return deny(409)
   const restore=path==="/restore"
   if(restore&&r.get("legalHolds")?.length)return deny(409)
   if(restore&&(!Number.isSafeInteger(body.target)||body.target>=latest||body.target<(r.get("barrier")||r.get("legacyFloor")||latest)||!r.history().some(x=>x.version===body.target)))return deny(409)
   const before=r.load(latest),h=restore?r.load(body.target):structuredClone(before)
   let action
   try{action=restore?"restore #"+body.target:path==="/adjust"?"adjust":editHotel(h,role,path,body)}catch{return deny(400)}
   if(!action)return deny()
   h.version=latest+1
   const result=updated(h,role,path,action,body)
   try{atomic(()=>{
     if(!r.get("legacyFloor"))r.put("legacyFloor",latest)
     if(path==="/adjust")r.adjust(actor,h,body)
     else if(!restore)r.changes(before,h,actor)
     r.persist(h,actor,action)
     retry.record(h.version)
   })}catch{return deny(400)}
   this.notify(h.version,outlet)
   return reply(200,result)
  }catch{return reply(400)}
 }
}
