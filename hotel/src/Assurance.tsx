import {Trust} from "./Trust"
import {useEffect,useState} from "react"
import {api,cached,outlet,workspace} from "./staffDesk"
type T=(s:string)=>string
type Device={device:string,account:string,here:boolean,until:number}
type Health={balanced:boolean,revision:number,clock:string,size:number,denied:number,capacity:string,journal:{n:number},opening?:{net:Record<string,number>},fiscal:{netNPR:number,grossNPR:number,creditsNPR:number,statements:number}}
type Row={seq:number}
export function EntryOptions({t,trial}:{t:T,trial?:boolean}){
 const [message,set]=useState(""),[busy,B]=useState(false)
 return <div className="entryOptions">{[...(trial?["trial"]:[]),...(outlet==="main"?["recover"]:[])].map(path=>
  <details key={path} onToggle={()=>set("")}><summary>{t(path==="trial"?"startTrial":"recoverAccount")}</summary>
   <form className="stack" onSubmit={async e=>{
    e.preventDefault()
    const form=e.currentTarget,data=Object.fromEntries(new FormData(form))
    if(data.secret!==data.match){set(t("mismatch"));return}
    B(true)
    try{
      const response=await api<{workspace:string}>(path,{...data,role:"owner",pass:data.secret,secret:undefined,match:undefined})
      form.reset()
      if(path==="trial")location.assign("/?workspace="+response.workspace+"&outlet=main")
      else set(t("recovered"))
    }catch{set(t("failure"))}finally{B(false)}
   }}>
    {path==="trial"?<>
     <p>{t("testOnly")}</p>
     <label>{t("property")}<input required name="property" maxLength={40}/></label>
     <label>{t("roomCountNew")}<input required name="count" defaultValue={4} type="number" min={1} max={80}/></label>
    </>:<label>{t("rescue")}<input name="recovery" required autoComplete="off" minLength={64} maxLength={64} type="password"/></label>}
    <label>{t("newOwnerPass")}<input name="secret" type="password" minLength={12} maxLength={160} autoComplete="new-password" required/></label>
    <label>{t("againOwnerPass")}<input name="match" type="password" minLength={12} maxLength={160} autoComplete="new-password" required/></label>
    <button disabled={busy}>{t("confirm")}</button>
   </form>
  </details>)}
  {message&&<p role="alert">{message}</p>}</div>
}
export function Assurance({version,t}:{version:number,t:T}){
 const [devices,D]=useState<Device[]>([]),[busy,B]=useState(false),[error,E]=useState("")
 const [planVersion,versionOf]=useState(0)
 const [health,H]=useState<Health>(),[plan,P]=useState(""),[secret,S]=useState("")
 useEffect(()=>{if(secret){const timer=setTimeout(()=>S(""),60000);return ()=>clearTimeout(timer)}},[secret])
 const run=async(fn:()=>Promise<void>)=>{
   B(true);E("")
   try{await fn()}catch{E(t("failure"))}finally{B(false)}
 }
 const load=async()=>D(await api("devices"))
 async function proofFile(){
    if(!confirm(t("privateProof")))return
    const read=async(channel:string)=>{
      const rows:Row[]=[]
      for(;;){
        const page=await api<Row[]>("evidence",{channel,after:rows.at(-1)?.seq||0})
        rows.push(...page)
        if(page.length<100)return rows
      }
    }
    const before=await api<Health>("health")
    const journal=await read("journal"),audit=await read("audit")
    const after=await api<Health>("health")
    if(before.revision!==after.revision||after.journal.n!==journal.length)throw Error()
    const a=document.createElement("a")
    a.download="evidence-"+outlet+"-"+after.clock+".json"
    a.href=URL.createObjectURL(new Blob([JSON.stringify({workspace,outlet,audit,journal})],{type:"application/json"}))
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 return <>
  <details onToggle={e=>{if(e.currentTarget.open)void run(async()=>{const data=await api<{state:string,version?:number}>("plan");P(data.state);versionOf(data.version||0)})}}>
    <summary>{t("planTitle")}</summary>
    <p>{t("testOnly")}</p>
    {plan&&<><b>{t("plan_"+plan)}</b><div className="actions">
    {["pilot","requested","paused"].filter(x=>x!==plan).map(state=>
     <button key={state} disabled={busy} onClick={()=>run(async()=>{
       if(state==="paused"&&!confirm(t("pauseAsk")))return
       const data=await api<{state:string,version:number}>("subscription",{state,version:planVersion,requestId:crypto.randomUUID()});P(data.state);versionOf(data.version)
     })}>{t("set_"+state)}</button>)}
    </div></>}
  </details>
  <details onToggle={e=>{if(e.currentTarget.open)void run(load);else S("")}}>
   <summary>{t("devicesTitle")}</summary>
   {devices.map(d=><div className="line" key={d.device}>
     <div><b>{d.account}</b><small>{t("expires")} · {new Date(d.until).toLocaleString()}</small></div>
     {d.here?<small>{t("thisDevice")}</small>:<button disabled={busy} onClick={()=>run(async()=>{
       if(confirm(t("endSession")+"?")){await api("disconnect",{device:d.device});await load()}
     })}>{t("endSession")}</button>}
   </div>)}
   <p>{t("rescueHelp")}</p>
   <form className="stack" onSubmit={e=>{
     e.preventDefault();const f=e.currentTarget,proof=new FormData(f).get("verifyOwner")
     f.reset();void run(async()=>S((await api<{secret:string}>("recovery-code",{proof})).secret))
   }}>
    <label>{t("password")}<input name="verifyOwner" type="password" autoComplete="current-password" required/></label>
    <button disabled={busy}>{t("makeCode")}</button>
   </form>
   {secret&&<label>{t("rescue")}<input readOnly value={secret} onFocus={e=>e.currentTarget.select()}/><button onClick={()=>S("")}>{t("mask")}</button></label>}
  </details>
  <Trust t={t}/>
  <details onToggle={e=>{if(e.currentTarget.open)void run(async()=>H(await api("health")))}}>
    <summary>{t("monitorTitle")}</summary>
    {health&&<>
      {[[t("capacityLabel"),Math.ceil(health.size/50000)+"%"],[t("denials"),health.denied],[t("postedRows"),health.journal.n],
        [t("gross"),health.fiscal.grossNPR],[t("credit"),health.fiscal.creditsNPR],[t("netStatements"),health.fiscal.netNPR]].map(([label,value])=><div key={label} className="line">{label}<b>{value}</b></div>)}
      <p role={health.balanced?undefined:"alert"}>{t(health.balanced?"ledgerOK":"ledgerMismatch")}</p>
      {health.denied>=10&&<p role="alert">{t("denialSpike")}</p>}
      {health.capacity==="warning"&&<p role="alert">{t("storageWarning")}</p>}
      {health.opening&&<p>{t("openingReview")} · {Object.entries(health.opening.net).map(([k,n])=>k+" "+n).join(" · ")}</p>}
      <p>{t("fiscalWarning")}</p>
      <button disabled={busy} onClick={()=>run(proofFile)}>{t("proofFile")}</button>
    </>}
  </details>
  <details>
    <summary>{t("eraseTitle")}</summary>
    <p>{t("eraseHelp")}</p>
    <form className="stack" onSubmit={e=>{
     e.preventDefault();const form=e.currentTarget,data=Object.fromEntries(new FormData(form));form.reset()
     if(!confirm(t("eraseHelp")))return
     void run(async()=>{
       if((await cached())?.queue.length)throw Error()
       await api("redact",{version,reference:data.reference,proof:data.verifyOwner,confirm:data.confirm})
       location.reload()
     })
    }}>
      <label>{t("statementRef")}<input required name="reference"/></label>
      <label>{t("password")}<input required type="password" autoComplete="current-password" name="verifyOwner"/></label>
      <label>{t("confirm")} · REMOVE<input required name="confirm" pattern="REMOVE" autoComplete="off"/></label>
      <button disabled={busy}>{t("eraseTitle")}</button>
    </form>
  </details>
  {error&&<p role="alert">{error}</p>}
 </>
}
