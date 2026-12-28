import {clock} from "./domain"
import Dexie, {type Table} from "dexie"
import type {Hotel,Stay} from "./domain"
export type Role="desk"|"owner"|"kitchen"|"tasks"
export type Session={role?:Role,trial?:boolean,setup:boolean,protectedSetup?:boolean,grant?:string,device?:string,recap?:string,offlineKey?:string,until?:number,account?:string,workspace?:string,outlet?:string}
export const cloud=document.documentElement.dataset.cloud==="true"
const query=new URLSearchParams(location.search)
export const workspace=query.get("workspace")??"first-hotel",outlet=query.get("outlet")??"main"
export const route="?"+new URLSearchParams({workspace,outlet})
let current:Session={setup:false}
const slot="staff:"+route
const lockedSlot="locked:"+route
const paused=(s:Session)=>Boolean(s.device&&localStorage.getItem(lockedSlot)===s.device)
export function lockDesk(){
 if(current.device)localStorage.setItem(lockedSlot,current.device)
 document.documentElement.style.visibility="hidden"
 sessionStorage.removeItem(slot)
 channel?.postMessage("end")
 if(!navigator.onLine){forget();return}
 void api("logout").catch(()=>{}).finally(forget)
}
const channel=cloud?new BroadcastChannel("naamoq-staff"):null
function forget(){
 sessionStorage.removeItem(slot)
 current={setup:false}
 document.documentElement.style.visibility="hidden"
 location.reload()
}
channel?.addEventListener("message",()=>{if(current.role)forget()})
export function terminate(){
 channel?.postMessage("end");forget()
}
export function bind(s:Session){
 current=s
 if(cloud){
   if(s.role){sessionStorage.setItem(slot,JSON.stringify(s));if(!paused(s))localStorage.removeItem(lockedSlot)}
   else sessionStorage.removeItem(slot)
 }
 return s
}
function usable(s:Session){return !paused(s)&&s.role&&s.workspace===workspace&&s.outlet===outlet&&s.grant&&s.offlineKey&&(s.until||0)>Date.now()}
export async function openSession(){
 try{
   const status=await api<Session>("status")
   if(cloud&&paused(status)){
     current=status
     await api("logout")
     return bind({setup:false})
   }
   return bind(status)
 }
 catch(e){
  const s=JSON.parse(sessionStorage.getItem(slot)||"{}")
  if(cloud&&(e as Error).message==="disconnected"&&usable(s))return bind(s)
  throw e
 }
}
export async function api<T>(path:string,params:object={}):Promise<T>{
 const body=cloud&&current.role?{...params,role:current.role,scope:current.grant}:params
 let res:Response
 try{
   res=await fetch("/"+path+(cloud?route:""),{method:"POST",headers:{"Content-Type":"application/json",...(current.grant?{"X-Grant":current.grant}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})
 }catch{throw Error("disconnected")}
 if(res.status===401&&path!=="login"){forget();throw Error("badLogin")}
 if(!res.ok)throw Error(res.status===409?"stale":res.status===429?"wait":res.status===401?"badLogin":res.status>=500?"disconnected":"failure")
 return res.json()
}
export async function authorize(kind:string,version:number){
 if(!cloud)return true
 try{if((await cached())?.queue.length)throw Error();await api("export",{kind,version});return true}
 catch{alert("Cannot export. Reconnect and check access and pending changes.");return false}
}
export async function printDesk(kind:string,version:number,paper="A4"){
 if(!await authorize(kind,version))return
 const root=document.documentElement
 root.dataset.print=kind
 root.dataset.paper=paper
 try{window.print()}finally{delete root.dataset.print;delete root.dataset.paper}
}

type Item={path:string,params:Record<string,unknown>}
export function pendingSummary(item:Item){
 const operation=item.params.operation as {name:string,args:unknown[],total?:number}|undefined
 const n=operation?.name
 return {action:n||String(item.params.action||item.path),day:String(item.params.businessDay||"—"),
 amount:n==="deposit"?Number(operation?.args[1]):n==="checkout"?operation?.total:undefined,
 id:String(item.params.requestId).slice(0,8)}
}
type Device={hotel:Hotel,queue:Item[],blocked?:boolean,receipt?:Stay}
type Box={iv:Uint8Array<ArrayBuffer>,bytes:ArrayBuffer}
const db=new Dexie("Naamoq-Staff-v1")
db.version(1).stores({sealed:""})
const sealed:Table<Box,string>=db.table("sealed")
async function vault(){
 const s=current
 if(!usable(s))throw Error("badLogin")
 const grant=s.grant!,additionalData=new TextEncoder().encode(slot+grant)
 const raw=Uint8Array.from(s.offlineKey!.match(/../g)!,v=>parseInt(v,16))
 const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"])
 return {
  async read():Promise<Device|undefined>{
   const box=await sealed.get(grant)
   if(!box)return
   const decoded=await crypto.subtle.decrypt({name:"AES-GCM",iv:box.iv,additionalData},key,box.bytes)
   return JSON.parse(new TextDecoder().decode(decoded))
  },
  async write(value:Device){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const bytes=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData},key,new TextEncoder().encode(JSON.stringify(value)))
   const digest=value.queue.length&&s.recap?await sealSummary(s.recap,grant,value.queue):undefined
   await db.transaction("rw",sealed,async()=>{
     await sealed.put({iv,bytes},grant)
     if(digest)await sealed.put(digest,"review/"+grant)
     else if(!value.queue.length)await sealed.delete("review/"+grant)
   })
  }
 }
}
export const locked=<T,>(run:()=>Promise<T>)=>navigator.locks.request(slot+current.grant,run)
export async function cached(){return (await vault()).read()}
export async function queue(path:string,params:object,hotel:Hotel,version:number,receipt?:Stay){
 const store=await vault(),v=await store.read()
 if(v?.blocked||v?.hotel.version!==version)throw Error("stale")
 v.hotel={...hotel,version:version+1}
 v.receipt=receipt
 v.queue.push({path,params:{...params,businessDay:clock().day,requestId:crypto.randomUUID(),scope:current.grant}})
 const estimate=await navigator.storage?.estimate?.().catch(()=>undefined)
 if(estimate?.quota&&estimate.quota-(estimate.usage||0)<new TextEncoder().encode(JSON.stringify(v)).length+65536)throw Error("storageWarning")
 try{await store.write(v)}catch{throw Error("storageWarning")}
}
// Never replace a base revision on replay. Reuse the same request ID through lost responses.
export async function reconcile(discard=false){
 const store=await vault()
 let v=await store.read()
 if(v?.blocked&&!discard){
   // Keep verifying the live grant even while local changes await review.
   try{await api("read",{version:v.hotel.version})}catch(e){if((e as Error).message==="badLogin")throw e}
   return {...v,state:"stale"}
 }
 if(discard&&!v?.blocked)throw Error("stale")
 if(discard)v=undefined
 try{
   let receipt:Stay|undefined
   while(v?.queue.length){
     const item=v.queue[0]
     if(item.params.scope!==current.grant)throw Error("failure")
     const result=await api<Hotel & {receipt?:Stay,acceptedRevision?:number}>(item.path,item.params)
     receipt=result.receipt??v.receipt
     delete result.receipt;delete result.acceptedRevision
     v.queue.shift()
     if(!v.queue.length){v.hotel=result;delete v.receipt}
     await store.write(v)
   }
   const h=await api<Hotel|null>("read",{version:v?.hotel.version})
   if(h){v={hotel:h,queue:[]};await store.write(v)}
   return {...v!,receipt,state:"live"}
 }catch(e){
   if(!v)throw e
   if(v.queue.length&&["stale","failure"].includes((e as Error).message)){
     v.blocked=true;await store.write(v)
   }
   return {...v,state:v.blocked?"stale":v.queue.length?"queuedLocal":"disconnected"}
 }
}

type DigestRow=ReturnType<typeof pendingSummary>&{request:string}
type Retired={grant:string,account:string,secret:string}
type Decision={id:string,revision:number|null}
const summaryKey=(secret:string)=>crypto.subtle.importKey("raw",Uint8Array.from(secret.match(/../g)!,x=>parseInt(x,16)),"AES-GCM",false,["encrypt","decrypt"])
const scopeBytes=(grant:string)=>new TextEncoder().encode("exceptions/v1"+slot+grant)
async function sealSummary(secret:string,grant:string,queue:Item[]):Promise<Box>{
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const rows=queue.map(x=>({...pendingSummary(x),request:String(x.params.requestId)}))
 const bytes=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:scopeBytes(grant)},await summaryKey(secret),new TextEncoder().encode(JSON.stringify(rows)))
 return {iv,bytes}
}
export type Review=DigestRow & {account:string,revision:number|null}
export async function reviewRetired(proof:string){
 if(!cloud||current.role!=="owner")throw Error()
 const grants=(await sealed.toCollection().primaryKeys()).filter(x=>x.startsWith("review/")).map(x=>x.slice(7))
 const reviewed:Review[]=[]
 for(let i=0;i<Math.max(grants.length,1);i+=100){
   const keys=await api<Retired[]>("retired-drafts",{proof,grants:grants.slice(i,i+100)})
   for(const {account,grant,secret} of keys){
     const box=await sealed.get("review/"+grant)
     if(!box)continue
     const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:box.iv,additionalData:scopeBytes(grant)},await summaryKey(secret),box.bytes)
     const rows:DigestRow[]=JSON.parse(new TextDecoder().decode(plain))
     for(let j=0;j<rows.length;j+=200){
       const set=rows.slice(j,j+200)
       const result=await api<Decision[]>("reconcile-status",{ids:set.map(x=>x.request)})
       set.forEach((row,index)=>reviewed.push({...row,account,revision:result[index].revision}))
     }
   }
 }
 return reviewed
}
