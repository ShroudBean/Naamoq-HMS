import {statementRows} from "./controls.mjs"
import {clock} from "./src/domain.ts"
import {Buffer} from 'node:buffer'
import {createHash} from 'node:crypto'
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex")
const one=cursor=>cursor.toArray()[0]
export function schema(sql){
 sql.exec("CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY, outlet TEXT, at TEXT, actor TEXT, action TEXT, revision INTEGER, previous TEXT, requestId TEXT, outcome TEXT, digest TEXT)")
 sql.exec("CREATE INDEX IF NOT EXISTS audit_scope ON audit(outlet,seq)")
 sql.exec("CREATE TABLE IF NOT EXISTS applied(outlet TEXT, identity TEXT, fingerprint TEXT, revision INTEGER, PRIMARY KEY(outlet,identity))")
 sql.exec("CREATE TABLE IF NOT EXISTS journal(seq INTEGER PRIMARY KEY, outlet TEXT, shift INTEGER, at TEXT, actor TEXT, kind TEXT, reference TEXT, method TEXT, amount INTEGER, reason TEXT, revision INTEGER)")
 sql.exec("CREATE INDEX IF NOT EXISTS journal_scope ON journal(outlet,shift,seq)")
}
// Request-local view. The existing main outlet retains its original keys and revision table.
export class Records {
 constructor(storage,outlet){
   if(!/^(main|[a-f0-9]{16})$/.test(outlet))throw Error()
   this.outlet=outlet;this.requestId=crypto.randomUUID()
   this.prefix=outlet==="main"?"":"outlet:"+outlet+":"
   this.table=outlet==="main"?"revisions":"rev_"+outlet
   this.kv=storage.kv;this.sql=storage.sql
 }
 get(key){return this.kv.get(this.prefix+key)}
 put(key,value){this.kv.put(this.prefix+key,value)}
 del(key){this.kv.delete(this.prefix+key)}
 users(){const prefix=this.prefix+"user:";return Array.from(this.kv.list({prefix}),([k])=>k.slice(prefix.length)).filter(k=>k!=="owner")}
 persist(h,actor,action){
   const data=Buffer.from(JSON.stringify(h))
   if(data.length>5000000)throw Error("capacity")
   const n=Math.ceil(data.length/500000),v=h.version
   this.sql.exec("CREATE TABLE IF NOT EXISTS "+this.table+"(version INTEGER PRIMARY KEY, at TEXT, role TEXT, action TEXT, chunks INTEGER)")
   for(let i=0;i<n;i++)this.put("part:"+v+":"+i,Uint8Array.from(data.subarray(i*500000,(i+1)*500000)))
   this.sql.exec("INSERT INTO "+this.table+" VALUES(?,?,?,?,?)",v,new Date().toISOString(),actor,action,n)
   this.put("latest",v)
   this.put("label",h.property)
   this.put("bytes",data.length)
   this.put("format",7)
   const old=one(this.sql.exec("SELECT chunks FROM "+this.table+" WHERE version=?",v-100))
   if(old){
     for(let i=0;i<old.chunks;i++)this.del("part:"+(v-100)+":"+i)
     this.sql.exec("DELETE FROM "+this.table+" WHERE version=?",v-100)
   }
   this.audit(actor,action,v)
 }
 load(v){
   const row=this.sql.exec("SELECT chunks FROM "+this.table+" WHERE version=?",v).one()
   return JSON.parse(Buffer.concat(Array.from({length:row.chunks},(_,i)=>this.get("part:"+v+":"+i))).toString())
 }
 history(){return this.sql.exec("SELECT version,at,role,action FROM "+this.table+" ORDER BY version DESC").toArray()}
 audit(actor,action,revision=this.get("latest")||0,outcome="accepted"){
   const previous=one(this.sql.exec("SELECT digest FROM audit WHERE outlet=? ORDER BY seq DESC LIMIT 1",this.outlet))?.digest||"origin"
   const entry=[this.outlet,new Date().toISOString(),actor,action,revision,previous,this.requestId,outcome]
   this.sql.exec("INSERT INTO audit(outlet,at,actor,action,revision,previous,requestId,outcome,digest) VALUES(?,?,?,?,?,?,?,?,?)",...entry,hash(entry))
 }
 report(before){
   return this.sql.exec("SELECT * FROM audit WHERE outlet=? AND seq<? ORDER BY seq DESC LIMIT 100",this.outlet,before||Number.MAX_SAFE_INTEGER).toArray()
 }
 check(id,body){
   if(typeof id!=="string"||!/^[-a-f0-9]{36}$/.test(id))throw Error()
   const fingerprint=hash(body)
   const prior=one(this.sql.exec("SELECT * FROM applied WHERE outlet=? AND identity=?",this.outlet,id))
   return {prior,match:prior?.fingerprint===fingerprint,record:revision=>this.sql.exec("INSERT INTO applied VALUES(?,?,?,?)",this.outlet,id,fingerprint,revision)}
 }
 post(actor,kind,reference,method,amount,reason,revision){
   if(!Number.isSafeInteger(amount))throw Error()
   const entry=[this.outlet,this.get("shift")||1,new Date().toISOString(),actor,kind,reference,method,amount,reason,revision]
   this.sql.exec("INSERT INTO journal(outlet,shift,at,actor,kind,reference,method,amount,reason,revision) VALUES(?,?,?,?,?,?,?,?,?,?)",...entry)
   this.put("barrier",revision)
   this.audit(actor,"journal "+kind+" "+hash(entry),revision)
 }
 changes(before,h,actor){
   const byId=new Map(before.stays.map(s=>[s.id,s]))
   for(const stay of h.stays){
     const old=byId.get(stay.id)
     for(const p of (stay.payments||[]).slice(old?.payments?.length||0))
       this.post(actor,p.amount<0?"refund":"payment",stay.id,p.method,p.amount,"",h.version)
     if(stay.status==="out"&&old?.status!=="out")
       this.post(actor,"statement",stay.id,"",stay.paid,"",h.version)
   }
   for(const p of (h.expenses||[]).slice(before.expenses?.length||0))
     this.post(actor,"expense","",p.method,-p.amount,"",h.version)
 }
 clearHistoryBefore(version){
   for(const x of this.sql.exec("SELECT version,chunks FROM "+this.table+" WHERE version<?",version).toArray()){
     for(let i=0;i<x.chunks;i++)this.del("part:"+x.version+":"+i)
   }
   this.sql.exec("DELETE FROM "+this.table+" WHERE version<?",version)
   this.put("barrier",version)
 }
 ledger(shift,before=Number.MAX_SAFE_INTEGER){
   const current=this.get("shift")||1
   shift=shift||current
   if(!Number.isSafeInteger(shift)||shift<1||shift>current)throw Error()
   if(!Number.isSafeInteger(before)||before<=0)throw Error()
   const entries=this.sql.exec("SELECT * FROM journal WHERE outlet=? AND shift=? AND seq<? ORDER BY seq DESC LIMIT 100",this.outlet,shift,before).toArray()
   const totals={cash:0,card:0,QR:0}
   for(const e of this.sql.exec("SELECT method,SUM(amount) n FROM journal WHERE outlet=? AND shift=? GROUP BY method",this.outlet,shift))if(e.method)totals[e.method]=e.n
   return {current,shift,entries:statementRows(entries),totals,closed:this.get("closed:"+shift)}
 }
 adjust(actor,h,body){
   const {kind,amount,reference,method,reason}=body
   if(!Number.isSafeInteger(amount)||Math.abs(amount)>9999999999||typeof reason!=="string"||!reason.trim()||reason.length>140)throw Error()
   if(kind==="closeShift"){
     const {current,totals}=this.ledger()
     if(body.shift!==current)throw Error()
     this.post(actor,kind,"","",amount,reason,h.version)
     this.put("closed:"+current,{counted:amount,variance:amount-totals.cash,actor})
     this.put("shift",current+1)
     return
   }
   if(amount<=0||!["credit","refund"].includes(kind)||!h.stays.some(s=>s.id===reference&&s.status==="out"))throw Error()
   const sums=this.sql.exec("SELECT kind,SUM(amount) total FROM journal WHERE outlet=? AND reference=? GROUP BY kind",this.outlet,reference)
   const amounts=Object.fromEntries(Array.from(sums,x=>[x.kind,x.total]))
   if(!amounts.statement)throw Error()
   const paidCredits=this.sql.exec("SELECT COALESCE(SUM(amount),0) amount FROM journal WHERE outlet=? AND reference=? AND kind='refund' AND reason<>''",this.outlet,reference).one().amount
   if(kind==="credit" ? amount>amounts.statement+(amounts.credit||0) :
      !["cash","card","QR"].includes(method)||amount>-(amounts.credit||0)+paidCredits)throw Error()
   if(kind==="refund"){
     const stay=h.stays.find(x=>x.id===reference)
     ;(h.refunds??=[]).push({...clock(),method,amount:-amount,room:stay.room,stay:reference})
   }
   this.post(actor,kind,reference,kind==="refund"?method:"",-amount,reason.trim(),h.version)
 }
}
