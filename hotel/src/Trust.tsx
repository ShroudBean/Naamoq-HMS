import {useEffect,useState,type FormEvent} from "react"
import {api,reviewRetired,type Review} from "./staffDesk"

type T=(key:string)=>string
function StaffFields({t}:{t:T}){
 return <><label>{t("role")}<select name="inviteRole"><option value="desk">{t("desk")}</option><option value="kitchen">{t("kitchen")}</option><option value="tasks">{t("tasks")}</option></select></label>
 <label>{t("username")}<input required name="inviteName" autoComplete="off" pattern="[-a-zA-Z0-9_.]{2,40}"/></label></>
}
export function InvitationClaim({t}:{t:T}){
 const [message,M]=useState("")
 return <details className="routeChoice"><summary>{t("joinInvite")}</summary>
 <form className="stack" onSubmit={async e=>{
  e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f))
  if(d.secret!==d.match){M(t("mismatch"));return}
  try{await api("claim",{username:d.inviteName,role:d.inviteRole,pass:d.secret,invite:d.ticket});f.reset();M(t("claimed"))}catch{M(t("failure"))}
 }}>
  <StaffFields t={t}/>
  <label>{t("inviteToken")}<input required name="ticket" type="password" minLength={64} maxLength={64} autoComplete="off"/></label>
  <label>{t("newOwnerPass")}<input type="password" name="secret" required minLength={12} maxLength={160} autoComplete="new-password"/></label>
  <label>{t("againOwnerPass")}<input type="password" name="match" required minLength={12} maxLength={160} autoComplete="new-password"/></label>
  <button>{t("joinInvite")}</button>
  {message&&<p aria-live="polite">{message}</p>}
 </form></details>
}
type Preview={ref:string,dateAD:string,gross:number,net:number,settled:number,refunds:number,owed:number,matches:boolean,rows:{kind:string,quantity:number,totalPaisa:number}[],credits:{number:string,paisa:number}[]}
export function Trust({t}:{t:T}){
 const [enabled,setEnabled]=useState(false),[msg,M]=useState(""),[busy,B]=useState(false)
 const [visible,V]=useState(""),[code,C]=useState(""),[entries,R]=useState<Review[]>(),[preview,P]=useState<Preview>()
 useEffect(()=>{if(visible||code){const id=setTimeout(()=>{V("");C("")},60000);return ()=>clearTimeout(id)}},[visible,code])
 function handle(run:(d:Record<string,string>)=>Promise<void>){
   return async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(busy)return
    const f=e.currentTarget,d=Object.fromEntries(new FormData(f)) as Record<string,string>
    f.reset();B(true);M("")
    try{await run(d)}catch{M(t("failure"))}finally{B(false)}
   }
 }
 const proof=<label>{t("password")}<input name="proof" required autoComplete="current-password" type="password"/></label>
 const reference=<label>{t("statementRef")}<input name="reference" required/></label>
 const money=(p:number)=>"NPR "+(p/100).toFixed(2)
 return <>
  <details onToggle={e=>{if(!e.currentTarget.open){V("");R(undefined);return}
   void api<{enabled:boolean}>("security").then(x=>setEnabled(x.enabled)).catch(()=>M(t("failure")))}}>
   <summary>{t("accessCenter")}</summary>
   {enabled?<p>{t("mfaActive")}</p>:<>
    <p>{t("otpHelp")}</p>
    {visible&&<label>{t("authSecret")}<input value={visible} readOnly onFocus={e=>e.currentTarget.select()}/></label>}
    <form className="stack" onSubmit={handle(async d=>{
      if(!visible)V((await api<{secret:string}>("factor-start",{proof:d.proof})).secret)
      else {await api("factor-finish",d);V("");setEnabled(true)}
    })}>
     {proof}
     {visible&&<label>{t("authOtp")}<input name="otp" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}"/></label>}
     <button disabled={busy}>{t(visible?"confirm":"startFactor")}</button>
    </form></>}
    <h3>{t("lostDevice")}</h3>
    <form className="stack" onSubmit={handle(async d=>{
      if(!confirm(t("lostAsk")))return
      await api("lost",{account:d.inviteRole+":"+d.inviteName.trim().toLowerCase(),proof:d.proof});location.reload()
    })}>
     <StaffFields t={t}/>{proof}<button disabled={busy}>{t("suspendAccount")}</button>
    </form>
    <h3>{t("retiredReview")}</h3>
    <p>{t("reviewHelp")}</p>
    <form className="stack" onSubmit={handle(async d=>R(await reviewRetired(d.proof)))}>
      {proof}<button disabled={busy}>{t("retiredReview")}</button>
    </form>
    {entries?.length===0&&<p>{t("empty")}</p>}
    {entries?.map(x=><div className="journalRow" key={x.request}>
      <b>{x.account} · {x.action} · {x.day}</b>
      <span>{x.amount!==undefined?"NPR "+x.amount+" · ":""}{x.revision?t("postedAt")+" "+x.revision:t("unconfirmed")}</span>
      <small>{x.request}</small>
    </div>)}
  </details>
  <details onToggle={e=>{if(!e.currentTarget.open)C("")}}>
   <summary>{t("inviteTeam")}</summary><p>{t("inviteHelp")}</p>
   <form className="stack" onSubmit={handle(async d=>{
     const result=await api<{invite?:string}>("invite",{staff:d.inviteRole,username:d.inviteName,cancel:d.mode==="cancel"})
     C(result.invite||"");M(t("saved"))
   })}>
    <StaffFields t={t}/>
    <label>{t("modeLabel")}<select name="mode"><option value="invite">{t("inviteTeam")}</option><option value="cancel">{t("cancel")}</option></select></label>
    <button disabled={busy}>{t("confirm")}</button>
   </form>
   {code&&<label>{t("inviteToken")}<input readOnly value={code} onFocus={e=>e.currentTarget.select()}/></label>}
  </details>
  <details>
   <summary>{t("billingReview")}</summary><p>{t("fiscalWarning")}</p>
   <form className="stack" onSubmit={handle(async d=>{P(undefined);P(await api("billing-preview",d))})}>
    {reference}<button disabled={busy}>{t("billingReview")}</button>
   </form>
   {preview&&<div className="journalRow">
     <b>{preview.ref}</b><small>{preview.dateAD}</small>
     {preview.rows.map((x,i)=><div key={i}>{t("item_"+x.kind)} × {x.quantity} · {money(x.totalPaisa)}</div>)}
     {preview.credits.map(c=><small key={c.number}>{c.number} · −{money(c.paisa)}</small>)}
     <b>{t("netStatements")} · {money(preview.net)}</b>
     <span>{t("refund")} · {money(preview.owed)}</span>
     <span>{t(preview.matches?"ledgerOK":"ledgerMismatch")}</span>
   </div>}
   <h3>{t("holdTitle")}</h3><p>{t("holdHelp")}</p>
   <form className="stack" onSubmit={handle(async d=>{
     if(!confirm(t("holdHelp")))return
     const result=await api<{count:number}>("hold",{proof:d.proof,reference:d.reference,hold:d.mode==="on"})
     M(t("holdTitle")+" · "+result.count)
   })}>{reference}{proof}
     <label>{t("modeLabel")}<select name="mode"><option value="on">{t("holdTitle")}</option><option value="off">{t("releaseHold")}</option></select></label>
     <button disabled={busy}>{t("confirm")}</button>
   </form>
  </details>
  {msg&&<p role="alert">{msg}</p>}
 </>
}
