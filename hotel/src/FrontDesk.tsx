import { useRef, useState, type ReactNode } from "react"
import { CalendarPlus, Search, ChevronRight, ChevronDown, Plus, LogIn, LogOut, Brush,
  CircleAlert, CircleCheck, Utensils, ReceiptText, BedDouble } from "lucide-react"
import { Button } from "./components/ui/button"
import { active, admit, balance, due, meals, nights, readyRoom, received, state, type Stay } from "./model"
import { getNepaliDate } from "./naamoq/nepaliDate"
import { Sheet } from "./mobile"
import type { Tools } from "./operations"

const statuses = ["all", "available", "occupied", "reserved", "cleaning"]
const ad = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")
const nepaliAD = "जनवरी फेब्रुअरी मार्च अप्रिल मे जुन जुलाई अगस्ट सेप्टेम्बर अक्टोबर नोभेम्बर डिसेम्बर".split(" ")
const nepaliBS = "वैशाख जेठ असार साउन भदौ असोज कात्तिक मंसिर पुस माघ फागुन चैत".split(" ")

export function deskDate(iso:string, lang:number, d:Tools["d"]) {
  const [y,m,n] = iso.split("-").map(Number)
  const bs = getNepaliDate(new Date(y,m-1,n))
  return d(n)+" "+(lang===1?nepaliAD:ad)[m-1]+" "+d(y)+" · "+
    d(bs.day)+" "+(lang===1?nepaliBS[bs.month-1]:bs.monthName)+" "+d(bs.year)
}

// The hotel stores a room number, not a separate floor. Never guess for names.
function normalizeDigits(value:string) {
  return value.replace(/[०-९]/g, digit=>String(digit.charCodeAt(0)-0x0966))
}
function floor(number:string) {
  const no=normalizeDigits(number)
  return /^\d{3,4}$/.test(no) ? no.slice(0,-2) : ""
}

type Props = Tools & {
  lang:number; phone:boolean; selected:string; sheet:boolean; error:string
  pick:(no:string)=>void; close:()=>void; clearError:()=>void
  filter:string; query:string; changeFilter:(s:string)=>void; changeQuery:(s:string)=>void
  open:(action:string,no:string)=>void; view:(s:Stay)=>void; manage:(s:Stay)=>void; food:()=>void
}

export function FrontDesk({h,day,t,d,money,lang,phone,busy,save,selected,pick,close,sheet,filter,query,
  changeFilter,changeQuery,open,view,manage,food,error,clearError}:Props) {
  const date = (iso:string) => deskDate(iso,lang,d)
  const [showOccupancy,setOccupancy] = useState(false)
  const [choices,choose] = useState<Record<string,string>>({})
  const [retry,setRetry] = useState<{version:number; day:string; room:string; hold?:Stay} | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const rooms = h.rooms.map(room => ({
    room, status:state(h,room,day), stay:active(h,room.no) || due(h,room.no,day)
  })).sort((a,b)=>normalizeDigits(a.room.no).localeCompare(normalizeDigits(b.room.no),"en",{numeric:true}))
  const counts = (k:string) => rooms.filter(r=>k==="all" || r.status===k).length
  const ready = rooms.find(r=>r.status==="available")
  const byNo = (n:string) => rooms.find(r=>r.room.no===n)
  const current = byNo(selected)
  let visibleSelection = false
  const match = normalizeDigits(query.trim()).toLowerCase()
  const groups = new Map<string,typeof rooms>()
  for(const item of rooms) {
    const {room,stay,status} = item
    if(filter!=="all" && status!==filter)continue
    if(match && !normalizeDigits([room.no,t(room.type),...(stay?.people.map(p=>p.name)??[])].join(" ")).toLowerCase().includes(match))continue
    if(room.no===selected)visibleSelection=true
    const key = floor(room.no)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(item)
  }
  const arrivals = h.stays.filter(s=>s.status==="held" && s.start<=day && s.end>day)
  const departures = h.stays.filter(s=>s.status==="in" && s.end<=day)
  const cleaning = rooms.filter(r=>r.status==="cleaning")
  function select(no:string,button:HTMLButtonElement) {
    trigger.current=button
    setRetry(null)
    pick(no)
    const keyboard=button.matches(":focus-visible")
    if(!phone)requestAnimationFrame(()=>{
      const detail=document.getElementById("detail")
      if(keyboard)detail?.focus({preventScroll:true})
      detail?.scrollIntoView({block:"nearest"})
    })
  }
  function dismiss() {
    close()
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))
  }
  // Only these guarded room transitions can be retried. Never replay payments.
  function changeRoom(no:string,hold?:Stay) {
    setRetry({version:h.version,day,room:no,hold})
    void save(a=>hold?admit(a,hold.id):readyRoom(a,no),()=>{
      setRetry(null)
      if(sheet)dismiss()
    })
  }
  const retryable = retry && retry.room===selected && retry.version===h.version && retry.day===day
  const failure = error && <div className="fdError" role="alert">
    <CircleAlert aria-hidden/><span>{t(error==="disconnected"?"offlineHelp":error)}</span>
    {retryable &&
      <Button variant="outline" disabled={busy} onClick={()=>changeRoom(retry.room,retry.hold)}>{t("fdRetry")}</Button>}
  </div>
  function task(key:string,options:{room:string;stay?:Stay}[]) {
    const target=options.find(x=>x.room===choices[key])??options[0]
    const desc=(x:typeof target)=>t("room")+" "+d(x.room)+(x.stay?" · "+x.stay.people[0].name:"")
    const departing=key==="fdDepart"
    const needsClean=key==="fdClean"
    const Icon=needsClean?Brush:departing?LogOut:LogIn
    const blocked=target && !departing && !needsClean && byNo(target.room)?.status!=="reserved"
    return <div className="fdTask" key={key} data-zero={options.length===0?"true":undefined}>
      <div className="fdTaskLabel"><Icon aria-hidden/><b>{t(key)}</b><span>{d(options.length)}</span></div>
      {target && <>
        {options.length>1 ? <select aria-label={t(key)} value={target.room}
          onChange={e=>choose({...choices,[key]:e.target.value})}>
          {options.map(x=><option key={x.room} value={x.room}>{desc(x)}</option>)}
        </select> : <span>{desc(target)}</span>}
        <Button variant="ghost" size="sm" disabled={busy} onClick={e=>{
          if(departing)open("checkout",target.room)
          else {
            changeFilter("all")
            changeQuery("")
            select(target.room,e.currentTarget)
          }
        }}>{t(departing?"checkout":needsClean||blocked?"fdReview":"checkin")}<ChevronRight aria-hidden/></Button>
      </>}
    </div>
  }
  function detail({room:r,status,stay:s}:typeof rooms[number]) {
    const occupied=s?.status==="in"
    const planned=s?balance(r,s,s.end):0
    const paid=s?received(s):0
    const amount=(occupied?balance(r,s,day):planned)-paid
    const row=(key:string,value:ReactNode)=><div><dt>{t(key)}</dt><dd>{value}</dd></div>
    const roomName=t("room")+" "+d(r.no)
    return <div id="detail" className="fdPanel" role="region" aria-label={roomName} tabIndex={-1}
      onKeyDown={e=>{if(!phone && e.key==="Escape")trigger.current?.focus()}}>
      <div className="fdPanelTop">
        {!phone && <h2>{roomName}</h2>}
        <span className="fdState" data-status={status}>{t(status)}</span>
        <span><BedDouble aria-hidden/>{t(r.type)}{floor(r.no) && " · "+t("floor")+" "+d(floor(r.no))}</span>
      </div>
      {failure}
      {busy && <p role="status" className="fdSaving">{t("fdSaving")}</p>}
      {s && <div className="fdGuest">
        <strong>{s.people.map(g=>g.name).join(", ")}</strong>
        <div className="fdBalance"><span>{t(amount<0?"refund":occupied?"dueToday":"fdEstimate")}</span>
        <strong>{money(Math.abs(amount))}</strong></div>
      </div>}
      <dl>
        {s && row("arrival",date(s.start))}
        {s && row("departure",date(s.end))}
        {row("rate",money(s?.rate??r.rate)+" / "+t("night"))}
      </dl>
      {!s && <p>{t(r.dirty?"clean":"free")}</p>}
      <div className="fdActions tw:grid tw:gap-[8px]">
        {occupied ? <>
          <Button className="fdPrimaryOut" variant="default" disabled={busy} onClick={()=>open("checkout",r.no)}><LogOut aria-hidden/>{t("checkout")}</Button>
          <div className="fdSubActions">
            <Button variant="outline" disabled={busy} onClick={food}><Utensils aria-hidden/>{t("fdFood")}</Button>
            <Button variant="outline" onClick={()=>manage(s)}><ReceiptText aria-hidden/>{t("folio")}</Button>
          </div>
        </> : error && retryable ? null : r.dirty ?
          <Button variant="outline" disabled={busy} onClick={()=>changeRoom(r.no)}><Brush aria-hidden/>{t("fdMark")}</Button> : s ?
          <Button variant={phone?"default":"outline"} disabled={busy} onClick={()=>changeRoom(r.no,s)}>{t("checkin")}</Button> : <>
          <Button variant={phone?"default":"outline"} disabled={busy} onClick={()=>open("checkin",r.no)}>{t("checkin")}</Button>
          <Button variant="outline" onClick={()=>open("reserve",r.no)}>{t("reserve")}</Button>
        </>}
        {s && <Button variant="ghost" onClick={()=>view(s)}>{t("roomDetails")}<ChevronRight size={16}/></Button>}
      </div>
      {s && <details key={s.id}>
        <summary>{t("estimate")} · {money(planned)}</summary>
        <dl>
          {row("nights",d(nights(s.start,s.end)))}
          {row("meal",money(meals(s)))}
          {s.extras?.map((x,i)=><div key={i}><dt>{x.description}</dt><dd>{money(x.amount)}</dd></div>)}
          {row("paid",money(paid))}
          {row(planned<paid?"refund":"fdEstimate",money(Math.abs(planned-paid)))}
        </dl>
      </details>}
    </div>
  }
  return <div className="fd">
    <div className="fdHead">
      <h1>{t("desk")}</h1>
      <time dateTime={day}>{date(day)}</time>
      <div className="tw:flex tw:gap-[8px]">
        <Button variant="outline" disabled={!rooms.length||busy} onClick={()=>open("reserve",ready?.room.no??current?.room.no??rooms[0].room.no)}>
          <CalendarPlus size={16}/>{t("reserve")}
        </Button>
        <Button variant={phone && sheet?"outline":"default"} disabled={!ready||busy} onClick={()=>ready && open("checkin",visibleSelection && current?.status==="available"?selected:ready.room.no)}>
          <Plus size={16}/>{t("checkin")}
        </Button>
      </div>
    </div>
    <div className="fdSummary">{["available","occupied","cleaning"].map(k=>
      <span key={k}>{k==="occupied" ?
        <button type="button" aria-expanded={showOccupancy} onClick={()=>setOccupancy(!showOccupancy)}>
          <strong>{d(counts(k))}</strong>{t(k)}<ChevronDown size={16}/>
        </button> : <><strong>{d(counts(k))}</strong> {t(k)}</>}</span>)}</div>
    {showOccupancy && <p className="fdOccupancy">
      {t("occupancy")} {d(Math.round(100*counts("occupied")/rooms.length))}% · {t("inhouse")} {d(rooms.reduce((count,r)=>count+(r.status==="occupied"?r.stay?.people.length??0:0),0))}
    </p>}
    {(!current || (phone?!sheet:!visibleSelection)) && failure}
    {busy && (phone?!sheet:!visibleSelection) && <p className="fdSaving" role="status">{t("fdSaving")}</p>}
    <div className="fdLayout">
      <div className="tw:min-w-0">
        <h2>{t("today")}</h2>
        <div className="fdTasks">
          {arrivals.length+departures.length+cleaning.length===0?<p role="status"><CircleCheck aria-hidden/>{t("fdClear")}</p>:<>
            {task("arrivalsTab",arrivals.map(stay=>({room:stay.room,stay})))}
            {task("fdDepart",departures.map(stay=>({room:stay.room,stay})))}
            {task("fdClean",cleaning.map(({room})=>({room:room.no})))}
          </>}
        </div>
        <div className="fdRooms">
          <h2>{t("roomNav")} <span>{d(rooms.length)}</span></h2>
          <select aria-label={t("filterRooms")} value={filter} onChange={e=>changeFilter(e.target.value)}>
            {statuses.map(k=><option key={k} value={k}>{t(k)}{phone && k===filter ? "" : " ("+d(counts(k))+")"}</option>)}
          </select>
          <label><Search aria-hidden size={16}/><input type="search" aria-label={t("search")} placeholder={t(phone?"fdSearch":"search")}
            value={query} onChange={e=>changeQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")changeQuery("")}}/></label>
        </div>
        {[...groups].map(([key,items])=><div key={key} className="fdFloor">
          <h3>{key?t("floor")+" "+d(key):t("fdOther")}</h3>
          <div className="fdTiles">{items.map(({room:r,status,stay:s})=>
            <button key={r.no} className="fdTile" data-state={status} data-number={r.no}
              aria-pressed={r.no===selected && (!phone||sheet)} aria-haspopup={phone?"dialog":undefined}
              onClick={e=>select(r.no,e.currentTarget)}>
              <strong>{d(r.no)}</strong>
              <small>{t(status)}</small>
              <span>{s?s.people[0].name+(s.people.length>1?" +"+d(s.people.length-1):""):t(r.type)}</span>
            </button>)}</div>
        </div>)}
        {!rooms.length ? <p role="status" className="fdEmpty">{t("fdEmptyHotel")}</p> : !groups.size && <div className="fdEmpty" role="status"><p>{t("fdNoRooms")}</p>
          <Button variant="outline" onClick={()=>{changeFilter("all");changeQuery("")}}>{t("fdClearFilters")}</Button>
        </div>}
      </div>
      {phone ? sheet && current && <Sheet title={t("room")+" "+d(selected)} t={t}
        close={()=>{clearError();dismiss()}}>{detail(current)}</Sheet>
        :current&&visibleSelection?detail(current):<p className="fdPrompt">{t("fdSelect")}</p>}
    </div>
  </div>
}
