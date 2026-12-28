import {createHmac,timingSafeEqual} from "node:crypto"
import {Buffer} from "node:buffer"
import {nights} from "./src/domain.ts"

// RFC 6238 compatible six-digit tokens. Keep consumed counters across owner sessions.
export function base32(hex){
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
 let output="",v=0,bits=0
 for(const byte of Buffer.from(hex,"hex")){
   v=(v<<8)|byte;bits+=8
   while(bits>=5){bits-=5;output+=alphabet[(v>>>bits)&31]}
 }
 if(bits)output+=alphabet[(v<<(5-bits))&31]
 return output
}
export function counter(secret,input,last=-1,now=Date.now()){
 if(typeof input!=="string"||!/^\d{6}$/.test(input))return null
 const step=Math.floor(now/30000)
 for(const c of [step,step-1,step+1]){
   if(c<=last)continue
   const bytes=Buffer.alloc(8)
   bytes.writeBigUInt64BE(BigInt(c))
   const digest=createHmac("sha1",Buffer.from(secret,"hex")).update(bytes).digest()
   const token=(digest.readUInt32BE(digest[19]&15)&0x7fffffff)%1000000
   if(timingSafeEqual(Buffer.from(input),Buffer.from(String(token).padStart(6,"0"))))return c
 }
 return null
}
export function recapKey(r,grant){
 let master=r.get("reconciliation-secret")
 if(!master){master=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("hex");r.put("reconciliation-secret",master)}
 return createHmac("sha256",Buffer.from(master,"hex")).update("summary/1/"+grant).digest("hex")
}
export function checkRecaps(r,grants){
 if(!Array.isArray(grants)||grants.length>100)throw Error()
 return grants.flatMap(grant=>{
   if(typeof grant!=="string"||!/^[a-f0-9]{64}$/.test(grant))return []
   const lost=r.get("retired:"+grant)
   return lost?[{grant,account:lost.account,at:lost.at,secret:recapKey(r,grant)}]:[]
 })
}
export function inactive(r,account,grant){
 if(!account||!grant)return
 r.put("retired:"+grant,{account,at:new Date().toISOString()})
}
export function statusOf(r,ids){
 if(!Array.isArray(ids)||ids.length>200)throw Error()
 return ids.map(id=>{
   if(typeof id!=="string"||!/^[-a-f0-9]{36}$/.test(id))throw Error()
   return {id,revision:r.sql.exec("SELECT revision FROM applied WHERE outlet=? AND identity=?",r.outlet,id).toArray()[0]?.revision??null}
 })
}

// All identifiers are internal. No fiscal sequences, legal tax rates or credentials are inferred.
export function reviewDocument(r,h,id,workspace){
 const stay=h.stays.find(x=>x.id===id&&x.status==="out")
 if(!stay)throw Error()
 const entries=r.sql.exec("SELECT seq,kind,amount FROM journal WHERE outlet=? AND reference=? ORDER BY seq",r.outlet,id).toArray()
 const invoice=entries.find(e=>e.kind==="statement")
 if(!invoice)throw Error("unmigrated")
 const money=n=>{if(!Number.isSafeInteger(n)||!Number.isSafeInteger(n*100))throw Error();return n*100}
 const rows=[
   ["night",nights(stay.start,stay.end),stay.rate],
   ...stay.charges.map(c=>["service",c.qty,c.price]),
   ...(stay.extras||[]).map(c=>["extra",1,c.amount])
 ].map(([kind,quantity,unit])=>({kind,quantity,unitPaisa:money(unit),totalPaisa:money(unit*quantity)}))
 const ref="TEST/"+workspace+"/"+r.outlet+"/S"+invoice.seq
 const credits=entries.filter(e=>e.kind==="credit").map(e=>({reference:ref,number:"TEST/"+workspace+"/"+r.outlet+"/C"+e.seq,paisa:-money(e.amount)}))
 const gross=rows.reduce((a,x)=>a+x.totalPaisa,0)
 const credited=credits.reduce((a,x)=>a+x.paisa,0)
 const settled=money((stay.payments||[]).reduce((sum,p)=>sum+p.amount,0))
 const refunds=money(-(h.refunds||[]).filter(p=>p.stay===id).reduce((sum,p)=>sum+p.amount,0))
 const matches=gross===money(invoice.amount)&&gross===settled&&credited<=gross&&refunds<=credited
 return {mode:"internal",submit:false,currency:"NPR",dateAD:stay.end,ref,rows,gross,credits,net:gross-credited,refunds,owed:credited-refunds,settled,matches,
   vatPaisa:null,blockers:["verified_tax_categories","fiscal_numbering","registration","taxpayer_authorization","enlistment"]}
}
