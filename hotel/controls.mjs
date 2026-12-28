import {createHash} from 'node:crypto'
import {clock,payments} from './src/domain.ts'
const hash=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex")
const entry=(kind,method,amount)=>{
 const payment="settlement:"+method
 const pair={
  payment:[payment,"guest control"],refund:["guest control",payment],
  expense:["expenses",payment],credit:["sales returns","guest control"],
  statement:["guest control","sales"]
 }[kind]
 return pair?{debit:pair[0],credit:pair[1],npr:Math.abs(amount)}:null
}
export function opening(h){
 const net={cash:0,card:0,QR:0}
 for(const value of payments(h))net[value.method]+=value.amount
 for(const value of h.expenses||[])net[value.method]-=value.amount
 return {atRevision:h.version,net}
}
export function initialize(r){
 if(r.get("format")===7)return
 const latest=r.get("latest")
 if(!latest)return
 const h=r.load(latest)
 // Only first adoption of the journal establishes a new opening balance.
 const existing=r.sql.exec("SELECT count(*) AS n FROM journal WHERE outlet=?",r.outlet).one().n
 if(!existing){
   const base=opening(h)
   r.put("opening",base)
   r.put("legacyFloor",latest)
   r.audit("system","v7 opening "+hash(base),latest)
 }
 r.put("label",h.property)
 r.put("format",7)
}
export function statementRows(entries){
 return entries.map(e=>({...e,accounts:entry(e.kind,e.method,e.amount)}))
}
// Bounded verification pages provide independent evidence for an offline verifier.
export function evidence(r,after,channel){
 const table=channel==="journal"?"journal":"audit"
 if(!Number.isSafeInteger(after)||after<0)throw Error("cursor")
 return r.sql.exec("SELECT * FROM "+table+" WHERE outlet=? AND seq>? ORDER BY seq LIMIT 100",r.outlet,after).toArray()
}
export function health(r){
 const audit=r.sql.exec("SELECT seq,digest FROM audit WHERE outlet=? ORDER BY seq DESC LIMIT 1",r.outlet).toArray()[0]||null
 const journal=r.sql.exec("SELECT COUNT(*) n,MAX(seq) last FROM journal WHERE outlet=?",r.outlet).one()
 const denied=r.sql.exec("SELECT COUNT(*) n FROM (SELECT outcome FROM audit WHERE outlet=? ORDER BY seq DESC LIMIT 100) WHERE outcome LIKE 'denied%'",r.outlet).one().n
 const revision=r.get("latest")
 const expected=opening(r.load(revision)).net
 const actual={cash:0,card:0,QR:0,...r.get("opening")?.net}
 for(const t of r.sql.exec("SELECT method,sum(amount) n FROM journal WHERE outlet=? AND method<>'' GROUP BY method",r.outlet))actual[t.method]+=t.n
 const difference=Object.fromEntries(Object.keys(actual).map(k=>[k,expected[k]-actual[k]]))
 const balanced=Object.values(difference).every(n=>n===0)
 const size=r.get("bytes")||new TextEncoder().encode(JSON.stringify(r.load(revision))).length
 return {audit,journal,denied,revision,difference,balanced,size,capacity:size>=4000000?"warning":"normal",opening:r.get("opening")||null,clock:clock().day}
}
export function redact(h,reference){
 const stay=h.stays.find(x=>x.id===reference)
 if(!stay||stay.redacted||!["out","cancel"].includes(stay.status))throw Error()
 // Preserve only the guest counts and fields needed for occupancy aggregates.
 stay.people=stay.people.map(p=>({name:"—",nation:"—",address:"",age:"",origin:"",relation:"",phone:"",doc:"",foreign:!!p.foreign,sn:p.sn,joined:p.joined,joinedTime:p.joinedTime}))
 delete stay.receiptSign
 delete stay.updates
 for(const x of stay.extras||[])x.description="—"
 stay.redacted=true
}
export function fiscalReview(h,r){
 const missing=[]
 if(!/^[0-9]{9}$/.test(h.brand?.pan||""))missing.push("seller_pan")
 missing.push("legal_invoice_sequence","verified_tax_breakdown","fiscal_year","taxpayer_authorization","enlistment")
 const closed=h.stays.filter(x=>x.status==="out")
 const calculated=closed.reduce((sum,x)=>sum+(x.paid||0),0)
 const adjustments=r.sql.exec("SELECT coalesce(sum(amount),0) total FROM journal WHERE outlet=? AND kind='credit'",r.outlet).one().total
 return {status:"internal_only",submissionEnabled:false,missing,statements:closed.length,grossNPR:calculated,creditsNPR:adjustments,netNPR:calculated+adjustments}
}
