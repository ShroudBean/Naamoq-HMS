import { useState, useSyncExternalStore, type ReactNode } from "react"
import { ChevronDown, MountainSnow, X } from "lucide-react"
import type { Tools } from "./operations"

const phone = window.matchMedia("(max-width: 800px)")
function listen(fn: () => void) {
  phone.addEventListener("change", fn)
  return () => phone.removeEventListener("change", fn)
}
export function usePhone() {
  return useSyncExternalStore(listen, () => phone.matches)
}

type T = Tools["t"]
export function Sheet({title, t, close, children}:{
  title:string; t:T; close:()=>void; children:ReactNode
}) {
  return <dialog className="phoneSheet" aria-label={title}
    ref={el=>{ if(el && !el.open) el.showModal() }}
    onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="sheetBody">
      <div className="title">
        <h2>{title}</h2>
        <button aria-label={t("close")} onClick={close}><X/></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function PhoneHeader({title, t, status, children}:{
  title:string; t:T; status?:ReactNode; children:ReactNode
}) {
  const [opened,set]=useState(false)
  return <header className="phoneHead">
    <button className="propertyMenu" aria-label={t("hotelMenu")} aria-haspopup="dialog" onClick={()=>set(true)}>
      <span className="mark"><MountainSnow/></span>
      <span className="hotelLabel">
        <span><b>{title}</b><ChevronDown/></span>
        <small>{t("shortPilot")}</small>
      </span>
    </button>
    {status}
    {opened && <Sheet title={title} close={()=>set(false)} t={t}>
      <div className="phonePreferences">{children}</div>
    </Sheet>}
  </header>
}

type Kind = "bookings"|"register"|"stock"|"rates"|"history"|"cash"
export function Records({heads,rows,kind}:{heads:string[];rows:ReactNode[][];kind:Kind}) {
  const phone=usePhone()
  const main=kind==="register"?2:kind==="bookings"?1:0
  const secondary=kind==="register"?1:kind==="bookings"?2:kind==="cash"?-1:1
  const side=kind==="register"?13:kind==="bookings"?0:kind==="stock"?2:kind==="history"?3:kind==="cash"?heads.length-1:-1
  return <>
    {phone&&<div className={"recordList "+kind+"List"}>
      {rows.map((row,i)=>{
        const id=kind==="register"?String(row[0]):kind==="rates"?String(row[0]):kind==="bookings"?[row[0],row[1],row[2]].join("-"):i
        return <details key={id}>
          <summary>
            <span>
              <b>{kind==="rates"||kind==="history"?heads[0]+" ":null}{row[main]}</b>
              {secondary>=0&&<small>{row[secondary]}</small>}
            </span>
            {side>=0&&<span className="recordValue">
              {kind==="stock"||kind==="register"||kind==="bookings"||kind==="cash"?<small>{heads[side]}</small>:null}
              {row[side]}
            </span>}
            <ChevronDown/>
          </summary>
          <div className="recordDetails">
            {row.map((value,j)=>{
              if(j===main)return null
              const control=typeof value==="object" && value!==null
              if(!control&&j===side&&kind!=="cash")return null
              return control?<div className="recordAction" key={j}>{value}</div>:
                <div className="recordPair" key={j}><span>{heads[j]}</span><b>{value||"—"}</b></div>
            })}
          </div>
        </details>
      })}
    </div>}
    {(!phone || ["register","cash","history"].includes(kind))&&
      <div className="scroll recordTable">
        <table>
          <thead><tr>{heads.map((x,i)=><th key={i}>{x}</th>)}</tr></thead>
          <tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>}
  </>
}


export function PhoneGroup({title,children}:{title:string; children:ReactNode}){
  const phone=usePhone()
  return phone?<details className="phoneGroup"><summary>{title}<ChevronDown/></summary>{children}</details>:<>{children}</>
}

