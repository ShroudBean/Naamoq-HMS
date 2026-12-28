import {useMemo, useState} from "react"
import {ArrowUpRight,BedDouble,CalendarDays,ChevronLeft,ChevronRight,LogIn,LogOut,Plus,Search,X} from "lucide-react"
import {active,nights,offset,state,type Room,type Stay} from "./model"
import {bookedWeek,category,firstDay,nightEnd,week,weekRows} from "./deskWeek"
import type {Tools} from "./operations"

type Panel=Tools & {lang:number,limited:boolean,manage:(s:Stay)=>void}
type RoomAction={openRoom:(r:Room)=>void}
const figures=[["houseNow",BedDouble],["arrivals",LogIn],["reserved",CalendarDays],["departed",LogOut]] as const
function stamp(date:string,lang:number,opts:Intl.DateTimeFormatOptions){
  return new Intl.DateTimeFormat(lang===1?"ne-NP":"en-GB",{...opts,timeZone:"UTC"}).format(new Date(date+"T12:00Z"))
}
export function Overview({h,t,d,day,lang,money,manage,openRoom,limited,show}:Panel&RoomAction&{show:(key:string)=>void}){
  const [picked,setPicked]=useState(""),[count,toggle]=useState(false)
  const days=useMemo(()=>bookedWeek(h,day),[h,h.version,day])
  const point=days.find(x=>x.date===picked)??days.find(x=>x.date===day)!
  const field=count?"count":"value"
  const max=Math.max(1,...days.map(x=>x[field]))
  const value=(n:number)=>count?d(n):money(n)
  const current=h.stays.filter(s=>s.status!=="cancel"&&(s.status!=="out"||s.end===day))
  const stats=figures.map(([key])=>current.filter(s=>category(s,day)===key))
  const arriving=stats[1]
  const rooms=h.rooms.map(r=>({r,key:state(h,r,day)}))
  const available=rooms.filter(x=>x.key==="available").length
  return <div className="overviewGrid">
    <div className="figures">{figures.map(([key,Icon],i)=>limited&&key==="departed"?
      <button key="available" onClick={()=>show("available")} className="metric available"><i><BedDouble/></i><ArrowUpRight/><strong>{d(available)}</strong><span>{t("available")}</span></button>:
      <button key={key} onClick={()=>show(key)} className={"metric "+key}><i><Icon/></i><ArrowUpRight/><strong>{d(stats[i].length)}</strong><span>{t(key)}</span></button>)}</div>
    <article className="nightGraph">
      <div className="cap"><h2>{t(count?"bookedCount":"bookedValue")}</h2>
        <select aria-label={t("bookedValue")} value={field} onChange={e=>toggle(e.target.value==="count")}>
          <option value="value">{t("roomValue")}</option><option value="count">{t("bookedCount")}</option>
        </select>
      </div>
      <div aria-live="polite"><strong>{value(point[field])}</strong>
        <small>{stamp(point.date,lang,{weekday:"short",day:"numeric",month:"long"})}</small></div>
      <div className="bars">{days.map(x=><button key={x.date} aria-pressed={x===point}
        aria-label={d(x.date)+" · "+value(x[field])} onClick={()=>setPicked(x.date)}>
        <span><i style={{height:100*x[field]/max+"%",visibility:x[field]?"visible":"hidden"}}/></span>
        {stamp(x.date,lang,{weekday:"short"})}
      </button>)}</div>
      <small className="chartNote">{t(limited?"deskRateNote":"rateNote")}</small>
    </article>
    <article className="arriving"><div className="cap"><h2>{t("arrivingNow")}</h2>
      <button onClick={()=>show("arrivals")}>{t("seeList")}<ChevronRight/></button></div>
      {arriving.slice(0,4).map(s=>{
        const name=s.people[0]?.name||t("guest")
        return <button className="arrivalRow" key={s.id} onClick={()=>manage(s)}>
          <i aria-hidden="true">{name.split(/\s+/).slice(0,2).map(v=>Array.from(v)[0]).join("").toUpperCase()}</i>
          <span><b>{name}</b><small>{t("room")} {d(s.room)} · {t(h.rooms.find(r=>r.no===s.room)?.type??"")}</small></span>
          <small>{d(nights(s.start,s.end))} {t("nights")}</small><ChevronRight/></button>
      })}
      {!arriving.length&&<p>{t("noArrivals")}</p>}
    </article>
    <article className="availability"><div className="cap"><h2>{t("seeRoom")}</h2>
      <button onClick={()=>show("rooms")}>{t("roomNav")}<ChevronRight/></button></div>
      <strong>{d(available)}</strong><small>{t("availableNow")} · {d(rooms.length)} {t("roomNav")}</small>
      <div className="roomTiles">{rooms.map(({r,key})=><button key={r.no} data-room={r.no} data-state={key}
        title={t(key)} aria-label={t("room")+" "+d(r.no)+" · "+t(key)} onClick={()=>openRoom(r)}>{d(r.no)}</button>)}</div>
      <div className="roomLegend">{["occupied","reserved","available","cleaning"].map(key=><span key={key} data-state={key}><i/>{t(key)} <b>{d(rooms.filter(x=>x.key===key).length)}</b></span>)}</div>
    </article>
  </div>
}

export function Finder({h,t,d,day,manage,openRoom,close}:Tools&RoomAction&{manage:(s:Stay)=>void,close:()=>void}){
  const [query,set]=useState("")
  const q=query.trim().toLocaleLowerCase()
  const hits=h.rooms.filter(r=>(r.no+" "+d(r.no)+" "+t(r.type)).toLowerCase().includes(q))
  const guests=q?h.stays.filter(s=>s.status!=="cancel"&&s.people.some(p=>p.name.toLocaleLowerCase().includes(q))):[]
  return <dialog className="finder" aria-label={t("deskLookup")} ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={close}>
    <div><Search/><input autoFocus onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();close()}}} type="search" value={query} onChange={e=>set(e.target.value)} placeholder={t("deskLookup")} aria-label={t("deskLookup")}/>
    <button onClick={close} aria-label={t("close")}><X/></button></div>
    {guests.map(s=><button key={s.id} onClick={()=>{close();manage(s)}}><span>{s.people.find(p=>p.name.toLocaleLowerCase().includes(q))?.name}<small>{d(s.start)} · {t(category(s,day))}</small></span>{d(s.room)}<ChevronRight/></button>)}
    {hits.map(r=><button key={r.no} onClick={()=>{close();openRoom(r)}}><span>{t("room")} {d(r.no)} · {t(r.type)}</span>{t(state(h,r,day))}<ChevronRight/></button>)}
    {!hits.length&&!guests.length&&<p>{t("noMatching")}</p>}
  </dialog>
}

export function Planner({h,t,d,day,manage,reserve,lang,limited,filter,choose,start,set}:Panel&{
  reserve:(n:string,date:string)=>void, filter:string,choose:(k:string)=>void,start:string,set:(s:string)=>void
}){
  const [choosing,expand]=useState("")
  const dates=week(start)
  const rows=weekRows(h.stays,start)
  const groups=new Map<string,Room[]>()
  const types=["all", "houseNow","arrivals","reserved",...limited?[]:["departed"]]
  const matches=(s:Stay,k:string)=>k==="all"||category(s,day)===k
  const all=[...rows.values()].flat()
  for(const r of h.rooms){
    if(filter!=="all"&&!rows.get(r.no)?.some(s=>matches(s,filter)))continue
    const group=groups.get(r.type)??[]
    group.push(r)
    groups.set(r.type,group)
  }
  const short=(v:string)=>stamp(v,lang,{day:"numeric",month:"short"})
  return <div className="plannerWeek">
    <div className="weekTools">
      <div className="weekFilter">{types.map(k=><button key={k} aria-pressed={filter===k} onClick={()=>choose(k)}>
        {t(k==="arrivals"?"arrivalsTab":k)} {d(k==="all"?h.rooms.length:all.filter(s=>matches(s,k)).length)}
      </button>)}</div>
      <div className="weekMove">
        <button disabled={start<"2000-01-08"} aria-label={t("prev")} onClick={()=>set(offset(start,-7))}><ChevronLeft/></button>
        <input type="date" aria-label={t("date")} min="2000-01-01" max="2099-12-31" value={start} onChange={e=>{const v=e.target.value;if(e.target.validity.valid&&/^\d{4}-\d\d-\d\d$/.test(v))set(v)}}/>
        <button disabled={start>"2099-12-24"} aria-label={t("next")} onClick={()=>set(offset(start,7))}><ChevronRight/></button>
        <button onClick={()=>set(firstDay(day))}>{t("today")}</button>
      </div>
    </div>
    <div className="weekTable">
      <div className="weekHead"><b>{stamp(start,lang,{month:"short"})}{start.slice(0,7)!==dates[6].slice(0,7)&&" / "+stamp(dates[6],lang,{month:"short"})}</b>
        {dates.map(v=><span key={v} className={v===day?"today":""}>{stamp(v,lang,{weekday:"short",day:"numeric"})}</span>)}</div>
      {[...groups].map(([type,list])=><section key={type}>
        <h3>{t(type)}</h3>
        {list.map(r=>{
          const stays=rows.get(r.no)??[]
          const slots=dates.filter(v=>v>=day&&!(v===day&&(r.dirty||active(h,r.no)))&&!stays.some(s=>s.status!=="out"&&s.start<=v&&nightEnd(s)>v))
          const shown=stays.filter(s=>matches(s,filter))
          const lanes:number[]=[]
          const pick=slots.length>0&&filter==="all"
          const opened=choosing===r.no+":"+start
          return <div key={r.no} className="weekRow"><b>
            {pick&&<button className="slotPick" aria-label={t("openDays")+" · "+d(r.no)} aria-expanded={opened}
              onClick={()=>expand(opened?"":r.no+":"+start)}>{d(r.no)}{opened?<X/>:<Plus/>}</button>}
            <span>{d(r.no)}</span>
          </b>
            <div className="calendarTrack">
              {dates.map((v,i)=><button key={v} className={"vacancy"+(v===day?" today":"")} style={{gridColumn:i+1,gridRow:1}}
                aria-label={t("reserve")+" "+d(r.no)+" "+d(v)} disabled={!slots.includes(v)}
                onClick={()=>reserve(r.no,v)}><Plus/></button>)}
              {shown.map(s=>{
                const first=Math.max(0,dates.indexOf(s.start))
                const next=dates.findIndex(v=>v>=nightEnd(s))
                const end=next<0?7:next
                let lane=lanes.findIndex(v=>v<=first)
                if(lane===-1)lane=lanes.length
                lanes[lane]=end
                const label=category(s,day)
                const name=s.people[0]?.name||t("guest")
                const range=short(s.start)+" – "+short(s.end)
                return <button key={s.id} className={"ribbon "+label+(end-first<2?" short":"")}
                  title={name+" · "+range} aria-label={[t("room")+" "+d(r.no),name,range,t(label)].join(" · ")}
                  style={{gridColumn:(first+1)+" / "+(end+1),gridRow:lane+1}} onClick={()=>manage(s)}>
                  <span><b>{name}</b><small>{range}</small></span><span>{t(label==="arrivals"?"arrival":label)}</span>
                </button>
              })}
              {pick&&opened&&<div className="phoneVacancy">
                {slots.map(v=><button key={v} onClick={()=>reserve(r.no,v)}>{short(v)} <Plus/></button>)}
              </div>}
              {pick&&!shown.length&&!opened&&<button className="freeDates" onClick={()=>expand(r.no+":"+start)}>{t("openDays")}<ChevronRight/></button>}
              {!shown.length&&!slots.length&&<span className="blockedRoom">{r.dirty?t("cleaning"):"—"}</span>}
            </div></div>
        })}
      </section>)}
      {!groups.size&&<p>{t("noMatching")}</p>}
    </div>
  </div>
}
