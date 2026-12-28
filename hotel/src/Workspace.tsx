import {Assurance} from "./Assurance"
import {useEffect,useState} from "react"
import {api,cached,workspace,outlet,route,terminate} from "./staffDesk"
type Outlet={id:string,name:string}
type Event={seq:number,at:string,actor:string,action:string,revision:number,outcome:string,requestId:string}
type Entry={seq:number,reference:string,amount:number,method:string,kind:string,reason:string,actor:string,accounts?:{debit:string,credit:string}}
type Ledger={entries:Entry[],totals:Record<string,number>,shift:number,current:number,closed?:{counted:number,variance:number}}
export function Workspace({version,t}:{version:number,t:(k:string)=>string}){
 const [places,list]=useState<Outlet[]>([]),[events,log]=useState<Event[]>([]),[ledger,show]=useState<Ledger>()
 const [error,warn]=useState(""),[busy,setBusy]=useState(false),[kind,choose]=useState("credit")
 const request=async(fn:()=>Promise<void>)=>{
   setBusy(true);warn("")
   try{await fn()}catch{warn(t("failure"))}finally{setBusy(false)}
 }
 const load=async()=>{list(await api("outlets"));log(await api("audit"));show(await api("ledger"))}
 useEffect(()=>{void request(load)},[version])
 const money=(n:number)=>"Rs. "+n.toLocaleString("en-IN")
 return <div className="workspace">
  <div className="accountInfo"><b>{t("owner")} · {workspace}</b><small>{places.find(x=>x.id===outlet)?.name} · {outlet}</small></div>
  <details><summary>{t("places")} · {places.length}</summary>
   <p>{t("inviteHint")}</p>
   <input readOnly aria-label={t("join")} onFocus={e=>e.currentTarget.select()} value={location.origin+"/"+route}/>
   {places.map(x=><div className="line" key={x.id}><b>{x.name}</b><button disabled={busy||x.id===outlet} onClick={()=>request(async()=>{
     if((await cached())?.queue.length)throw Error()
     await api("switch",{target:x.id})
     sessionStorage.removeItem("staff:"+route)
     location.assign("/?"+new URLSearchParams({workspace,outlet:x.id}))
   })}>{x.id===outlet?"✓":t("switchOutlet")}</button></div>)}
   <form className="stack" onSubmit={e=>{
    e.preventDefault();const form=e.currentTarget
    void request(async()=>{await api("create",Object.fromEntries(new FormData(form)));form.reset();await load()})
   }}>
    <label>{t("property")}<input name="property" maxLength={40} required/></label>
    <label>{t("roomCountNew")}<input name="count" type="number" min="1" max="80" defaultValue="5" required/></label>
    <button disabled={busy}>{t("addOutlet")}</button>
   </form>
  </details>
  <Assurance version={version} t={t}/>
  <details><summary>{t("changePass")}</summary>
   <form className="stack" onSubmit={e=>{
     e.preventDefault()
     const data=Object.fromEntries(new FormData(e.currentTarget))
     if(data.newPass!==data.repeatPass){warn(t("mismatch"));return}
     if(!confirm(t("ownerPassWarn")))return
     void request(async()=>{
       if((await cached())?.queue.length)throw Error()
       await api("password",{oldPass:data.oldPass,newPass:data.newPass})
       terminate()
     })
   }}>
    <label>{t("password")}<input type="password" required name="oldPass" autoComplete="current-password" minLength={12} maxLength={160}/></label>
    <label>{t("newOwnerPass")}<input type="password" required name="newPass" autoComplete="new-password" minLength={12} maxLength={160}/></label>
    <label>{t("againOwnerPass")}<input type="password" required name="repeatPass" autoComplete="new-password" minLength={12} maxLength={160}/></label>
    <button disabled={busy}>{t("changePass")}</button>
   </form>
  </details>
  <details><summary>{t("reconcile")}</summary>
   {ledger&&<>
    <div className="line"><button aria-label={t("previousShift")} disabled={busy||ledger.shift===1} onClick={()=>request(async()=>show(await api("ledger",{shift:ledger.shift-1})))}>←</button>
     <b>{t("shift")} #{ledger.shift}</b><button aria-label={t("nextShift")} disabled={busy||ledger.shift===ledger.current} onClick={()=>request(async()=>show(await api("ledger",{shift:ledger.shift+1})))}>→</button></div>
    {Object.entries(ledger.totals).map(([key,n])=><div key={key} className="line">{key}<b>{money(n)}</b></div>)}
    {ledger.closed&&<p>{t("variance")} · {money(ledger.closed.variance)}</p>}
    {ledger.entries.map(e=><div className="journalRow" key={e.seq}><b>#{e.seq} {t(e.kind)} · {money(e.amount)} {e.method}</b>
     <small>{e.actor} · {e.reason}</small>{e.accounts&&<small>{t("debitLabel")} {e.accounts.debit} · {t("creditLabel")} {e.accounts.credit}</small>}{e.reference&&<input aria-label={t("statementRef")} value={e.reference} readOnly onFocus={e=>e.currentTarget.select()}/>}</div>)}
    {!!ledger.entries.length&&ledger.entries.length%100===0&&<button onClick={()=>request(async()=>{
      const page=await api<Ledger>("ledger",{shift:ledger.shift,before:ledger.entries.at(-1)?.seq})
      show({...page,entries:[...ledger.entries,...page.entries]})
    })}>{t("more")}</button>}
    {ledger.shift===ledger.current&&<form className="stack" onSubmit={e=>{
     e.preventDefault()
     const data=Object.fromEntries(new FormData(e.currentTarget))
     if(!confirm(t(kind)+" · "+money(Number(data.amount))+"?"))return
     void request(async()=>{
      if((await cached())?.queue.length)throw Error()
      await api("adjust",{...data,kind,amount:Number(data.amount),shift:ledger.current,version,requestId:crypto.randomUUID()})
      location.reload()
     })
    }}>
     <select aria-label={t("adjustmentType")} value={kind} onChange={e=>choose(e.target.value)}>{["credit","refund","closeShift"].map(x=><option key={x} value={x}>{t(x)}</option>)}</select>
     {kind!=="closeShift"&&<label>{t("statementRef")}<input name="reference" required/></label>}
     {kind==="refund"&&<select aria-label={t("payment")} name="method"><option>cash</option><option>card</option><option>QR</option></select>}
     <label>{kind==="closeShift"?t("counted"):t("amount")}<input type="number" name="amount" min={kind==="closeShift"?undefined:1} required/></label>
     <label>{t("reason")}<input name="reason" maxLength={140} required/></label>
     <button disabled={busy}>{t(kind)}</button>
    </form>}
   </>}
  </details>
  <details onToggle={e=>{if(e.currentTarget.open)void request(async()=>log(await api("audit")))}}><summary>{t("auditLog")}</summary>
   {events.map(e=><div key={e.seq} className="journalRow"><b>#{e.seq} · {e.actor} · {e.action}</b><small>{new Date(e.at).toLocaleString()} · {e.outcome} · v{e.revision}</small><small>{e.requestId}</small></div>)}
   {events.length>0&&events.length%100===0&&<button onClick={()=>request(async()=>log([...events,...await api<Event[]>("audit",{before:events.at(-1)?.seq})]))}>{t("more")}</button>}
  </details>
  {error&&<p role="alert">{error}</p>}
 </div>
}
