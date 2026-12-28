import {useState} from "react"
import type {Hotel} from "./model"

// Export the owner's hotel data only. The passphrase stays in this browser.
export function Archive({t,load}:{t:(s:string)=>string;load:()=>Promise<Hotel>}) {
 const [busy,setBusy]=useState(false),[result,setResult]=useState("")
 return <details className="archive">
  <summary>{t("archive")}</summary>
  <p>{t("archiveHelp")}</p>
  <form className="stack" onSubmit={async e=>{
    e.preventDefault()
    const form=e.currentTarget
    const data=new FormData(form)
    const password=String(data.get('backupKey'))
    if(password!==data.get('backupAgain')){setResult("mismatch");return}
    setBusy(true);setResult("")
    try{
      const hotel=await load()
      const enc=new TextEncoder()
      const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12))
      const base=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"])
      const key=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:600000},base,{name:"AES-GCM",length:256},false,["encrypt"])
      const prefix=enc.encode("Naamoq01")
      const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:prefix},key,enc.encode(JSON.stringify(hotel)))
      const link=document.createElement("a")
      link.href=URL.createObjectURL(new Blob([prefix,salt,iv,ciphertext],{type:"application/octet-stream"}))
      link.download="Naamoq-"+new Date().toISOString().slice(0,10)+"-v"+hotel.version+".hms"
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      form.reset()
      setResult("downloadStarted")
    }catch{setResult("failure")}finally{setBusy(false)}
  }}>
   <label>{t("backupKey")}<input type="password" required minLength={16} maxLength={160} autoComplete="new-password" name="backupKey"/></label>
   <label>{t("again")}<input type="password" required minLength={16} maxLength={160} autoComplete="new-password" name="backupAgain"/></label>
   <button className="primary" disabled={busy}>{t("downloadBackup")}</button>
   {result&&<p role="status">{t(result)}</p>}
  </form>
 </details>
}

