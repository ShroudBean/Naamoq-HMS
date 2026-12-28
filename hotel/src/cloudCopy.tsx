import {useEffect,useState} from "react"
import {useLiveQuery} from "dexie-react-hooks"
import {Cloud,RefreshCw} from "lucide-react"
import {db,hotels,links,copies,storeId,type Hotel,type Link} from "./model"

const endpoint="https://naamoq-rnd.adventurepoke2.workers.dev/exchange"
const enabled=document.documentElement.dataset.rnd==="true"
const id="active"
type Answer={rev:number;id?:string;blob?:string}
const encode=(a:Uint8Array)=>{
 let s=""
 for(let i=0;i<a.length;i+=10000)s+=String.fromCharCode(...a.subarray(i,i+10000))
 return btoa(s)
}
const decode=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const bytes=(s:string)=>new TextEncoder().encode(s)
async function keys(code:string){
 const secret=decode(code)
 if(secret.length!==32)throw Error("invalid")
 const hash=await crypto.subtle.digest("SHA-256",secret)
 const key=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("")
 const cipher=await crypto.subtle.importKey("raw",secret,"AES-GCM",false,["encrypt","decrypt"])
 return {key,cipher}
}
async function request(link:Link,data?:Hotel){
 const {key,cipher}=await keys(link.code)
 let blob
 if(data){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:bytes(String(link.rev+1))},cipher,bytes(JSON.stringify(data)))
   blob=encode(iv)+encode(new Uint8Array(encrypted))
   if(blob.length>5500000)throw Error("tooMuch")
 }
 const response=await fetch(endpoint,{method:"POST",credentials:"omit",redirect:"error",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({key,rev:link.rev,id:link.pending?.id,blob}),signal:AbortSignal.timeout(16000)})
 if(!response.ok)throw Error("connection")
 const res:Answer=await response.json()
 let remote:Hotel|undefined
 if(res.blob){
   const payload=decode(res.blob)
   const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:payload.slice(0,12),additionalData:bytes(String(res.rev))},cipher,payload.slice(12))
   remote=JSON.parse(new TextDecoder().decode(raw))
   if(!remote||remote.storeId!==storeId||!Array.isArray(remote.rooms)||!remote.rooms.length||!Array.isArray(remote.stays)||!Array.isArray(remote.stock))throw Error("invalid")
 }
 return {res,remote}
}
async function sync(){
 const l=await links.get(id)
 if(!l)return "localOnly"
 const local=await hotels.get(storeId)
 if(!local)return "localOnly"
 const dirty=l.ack!==local.version
 if(dirty&&!l.pending){
   const wrote=await db.transaction("rw",links,async()=>{
     const old=await links.get(id)
     if(!old||old.code!==l.code||old.rev!==l.rev||old.pending)return false
     l.pending={version:local.version,id:crypto.randomUUID()}
     await links.put(l,id);return true
   })
   if(!wrote)return "syncing"
 }
 // If a newer edit followed a lost response, check the last committed ID first.
 const sending=dirty&&l.pending?.version===local.version
 const {res,remote}=await request(l,sending?local:undefined)
 return db.transaction("rw",links,hotels,async()=>{
   const current=await links.get(id),latest=await hotels.get(storeId)
   if(!current||!latest||current.code!==l.code||current.rev!==l.rev||current.pending?.id!==l.pending?.id)return "syncing"
   if(l.pending&&res.id===l.pending.id){
     await links.put({code:l.code,rev:res.rev,ack:l.pending.version},id)
     return latest.version===l.pending.version?"synced":"queuedLocal"
   }
   if(res.rev===l.rev){
     if(l.pending&&!sending)await links.put({...l,pending:undefined},id)
     return latest.version===l.ack?"synced":"queuedLocal"
   }
   if(latest.version!==l.ack||!remote)return "diverged"
   remote.version=latest.version+1
   await hotels.put(remote)
   await links.put({code:l.code,rev:res.rev,ack:remote.version},id)
   return "synced"
 })
}
let running=false
export function useCopy(version:number){
 const [status,show]=useState("localOnly")
 useEffect(()=>{
   if(!enabled)return
   let disposed=false
   async function refresh(){
     if(running||disposed)return
     running=true
     try{
       const state=await sync()
       if(!disposed)show(state)
     }catch(e){if(!disposed)show(e instanceof Error&&e.message==="tooMuch"?"tooMuch":"queuedLocal")}
     finally{running=false}
   }
   const timer=setTimeout(refresh,250)
   const interval=setInterval(refresh,12000)
   window.addEventListener("online",refresh)
   window.addEventListener("focus",refresh)
   window.addEventListener("practiceSync",refresh)
   return ()=>{disposed=true;clearTimeout(timer);clearInterval(interval);window.removeEventListener("online",refresh);window.removeEventListener("focus",refresh);window.removeEventListener("practiceSync",refresh)}
 },[version])
 return status
}
export function CloudCopy({status,t}:{status:string;t:(key:string)=>string}){
 const link=useLiveQuery(()=>links.get(id),[])
 const prior=useLiveQuery(()=>copies.get("previous"),[])
 const [error,setError]=useState(""),[working,setWorking]=useState(false),[visible,reveal]=useState(false)
 const refresh=()=>window.dispatchEvent(new Event("practiceSync"))
 async function act(fn:()=>Promise<void>){
   setWorking(true);setError("")
   try{await fn();refresh()}catch{setError("copyError")}finally{setWorking(false)}
 }
 async function join(code:string){
    const {res,remote}=await request({code,rev:0,ack:0})
    if(!remote||!res.rev)throw Error()
    if(!confirm(t("connectAsk")+" "+remote.property+"?"))return
    await db.transaction("rw",hotels,links,copies,async()=>{
      const local=(await hotels.get(storeId))!
      await copies.put(local,"previous")
      remote.version=local.version+1
      await hotels.put(remote)
      await links.put({code,rev:res.rev,ack:remote.version},id)
    })
 }
 return <article className="pad pairing">
   <h2><Cloud/>{t("deviceSync")}</h2>
   <p>{t("connectHelp")}</p>
   {link?<><b role="note">{t(status)}</b>
    <div className="actions">
      <button disabled={working} onClick={refresh}><RefreshCw/>{t("retrySync")}</button>
      <button onClick={()=>reveal(!visible)}>{t(visible?"mask":"deviceCode")}</button>
    </div>
    {visible&&<label>{t("deviceSecret")}<input aria-label={t("deviceCode")} readOnly value={link.code} onFocus={e=>e.target.select()}/></label>}
    {status==="diverged"&&<><p>{t("resolveCopy")}</p><button disabled={working} onClick={()=>act(()=>join(link.code))}>{t("useCloud")}</button></>}
    <button disabled={working} onClick={()=>act(async()=>{if(confirm(t("detachAsk"))){reveal(false);await links.delete(id)}})}>{t("unlink")}</button>
   </>:<>
    <button className="primary" disabled={working} onClick={()=>act(async()=>{
      if(confirm(t("allowSync")))await links.add({code:encode(crypto.getRandomValues(new Uint8Array(32))),rev:0,ack:0},id)
    })}>{t("startSync")}</button>
    <form className="stack" onSubmit={e=>{
      e.preventDefault();const code=String(new FormData(e.currentTarget).get("deviceCode")).trim()
      void act(()=>join(code))
    }}><label>{t("deviceCode")}<input type="password" name="deviceCode" autoComplete="off" required minLength={44} maxLength={44}/></label>
    <button disabled={working}>{t("connectHotel")}</button></form>
    {prior&&<button disabled={working} onClick={()=>act(async()=>{
      if(confirm(t("swapLocal")))await db.transaction("rw",hotels,copies,links,async()=>{
        if(await links.get(id))throw Error()
        const current=(await hotels.get(storeId))!
        await copies.put(current,"previous")
        await hotels.put({...prior,version:current.version+1})
      })
    })}>{t("recoverLocal")} · {prior.property}</button>}
   </>}
   {error&&<p role="alert">{t(error)}</p>}
 </article>
}
