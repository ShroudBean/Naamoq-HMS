import {useMemo, useState} from "react"
import {ChevronLeft,ChevronRight,Plus,Search,X} from "lucide-react"
import {active,due,nights,offset,state,type Room,type Stay} from "./model"
import {bookedWeek,category,firstDay,nightEnd,week,weekRows} from "./deskWeek"
import {deskDate} from "./FrontDesk"
import {usePhone} from "./mobile"
import type {Tools} from "./operations"

type Panel=Tools & {lang:number,limited:boolean,manage:(s:Stay)=>void}
type RoomAction={openRoom:(r:Room)=>void}
function stamp(date:string,lang:number,opts:Intl.DateTimeFormatOptions){
  return new Intl.DateTimeFormat(lang===1?"ne-NP":"en-GB",{...opts,timeZone:"UTC"}).format(new Date(date+"T12:00Z"))
}
function normalizeDigits(value:string){
  return value.replace(/[०-९]/g,digit=>String(digit.charCodeAt(0)-0x0966))
}
function roomFloor(number:string){
  const no=normalizeDigits(number)
  return /^\d{3,4}$/.test(no)?no.slice(0,-2):""
}
function stayProgress(s:Stay,day:string){
  const total=Math.max(1,nights(s.start,s.end))
  const done=Math.min(total,Math.max(0,nights(s.start,day)))
  return {done,total}
}

export function Overview({h,t,d,day,lang,money,manage,openRoom,limited,show}:Panel&RoomAction&{show:(key:string)=>void}){
  const phone=usePhone()
  const [picked,setPicked]=useState(""),[count,toggle]=useState(false),[roomFilter,setRoomFilter]=useState("all")
  const [mTab,setMTab]=useState<"today"|"rooms"|"value">("today")
  const days=useMemo(()=>bookedWeek(h,day),[h,h.version,day])
  const point=days.find(x=>x.date===picked)??days.find(x=>x.date===day)!
  const field=count?"count":"value"
  const max=Math.max(1,...days.map(x=>x[field]))
  const weekTotal=days.reduce((a,x)=>a+x[field],0)
  const value=(n:number)=>count?d(n):money(n)
  const shortBarVal=(n:number)=>count?d(n):n>=1000?d((n/1000).toFixed(n%1000===0?0:1))+"k":d(n)
  const current=h.stays.filter(s=>s.status!=="cancel"&&(s.status!=="out"||s.end===day))
  const arriving=current.filter(s=>category(s,day)==="arrivals")
  const departuresDue=h.stays.filter(s=>s.status==="in"&&s.end<=day)
  const rooms=h.rooms.map(r=>({
    r,
    key:state(h,r,day),
    stay:active(h,r.no)||due(h,r.no,day)
  })).sort((a,b)=>normalizeDigits(a.r.no).localeCompare(normalizeDigits(b.r.no),"en",{numeric:true}))
  const available=rooms.filter(x=>x.key==="available").length
  const occupiedCount=rooms.filter(x=>x.key==="occupied").length
  const reservedCount=rooms.filter(x=>x.key==="reserved").length
  const cleaningRooms=rooms.filter(x=>x.key==="cleaning")
  const cleaningCount=cleaningRooms.length
  const occupancyPct=Math.round((occupiedCount/Math.max(1,rooms.length))*100)
  const roomCounts:Record<string,number>={all:rooms.length,occupied:occupiedCount,available,reserved:reservedCount,cleaning:cleaningCount}
  const nightWord=(n:number)=>lang===0?(n===1?"night":"nights"):t("nights")
  const filteredRooms=roomFilter==="all"?rooms:rooms.filter(x=>x.key===roomFilter)
  const floorMap=new Map<string,typeof rooms>()
  for(const item of filteredRooms){
    const fl=roomFloor(item.r.no)
    if(!floorMap.has(fl))floorMap.set(fl,[])
    floorMap.get(fl)!.push(item)
  }
  const queueRows=[
    ...arriving.map(s=>({
      id:"a-"+s.id,
      room:s.room,
      status:"reserved" as const,
      title:s.people[0]?.name||t("guest"),
      meta:`${t("arrival")} · ${d(nights(s.start,s.end))} ${nightWord(nights(s.start,s.end))}`,
      right:money((s.rate??h.rooms.find(r=>r.no===s.room)?.rate??0)*nights(s.start,s.end)),
      onClick:()=>manage(s)
    })),
    ...departuresDue.map(s=>({
      id:"d-"+s.id,
      room:s.room,
      status:"occupied" as const,
      title:s.people[0]?.name||t("guest"),
      meta:t("todayDue"),
      right:t("checkout"),
      onClick:()=>manage(s)
    })),
    ...cleaningRooms.map(({r})=>({
      id:"c-"+r.no,
      room:r.no,
      status:"cleaning" as const,
      title:t("cleaning"),
      meta:t(r.type),
      right:t("fdReview"),
      onClick:()=>openRoom(r)
    }))
  ]

  if(phone){
    return <div className="hmMobile">
      <div className="hmDateRow">
        <time dateTime={day}>{deskDate(day,lang,d)}</time>
        <span>{d(occupancyPct)}% {lang===0?"occupied":t("occupancy")}</span>
      </div>

      <div className="hmStatGrid">
        <button onClick={()=>show("houseNow")}>
          <span>{t("houseNow")}</span>
          <strong>{d(occupiedCount)}</strong>
        </button>
        <button onClick={()=>show("arrivals")}>
          <span>{t("arrivals")}</span>
          <strong>{d(arriving.length)}</strong>
        </button>
        <button onClick={()=>show("available")}>
          <span>{t("freeRoom")}</span>
          <strong>{d(available)}</strong>
        </button>
        <button onClick={()=>setMTab("value")}>
          <span>{lang===0?"7-day value":t("roomValue")}</span>
          <strong>{shortBarVal(weekTotal)}</strong>
        </button>
      </div>

      <div className="hmTabs" role="tablist" aria-label={t("overview")}>
        <button role="tab" aria-selected={mTab==="today"} onClick={()=>setMTab("today")}>
          {t("today")} <em>{d(queueRows.length)}</em>
        </button>
        <button role="tab" aria-selected={mTab==="rooms"} onClick={()=>setMTab("rooms")}>
          {t("roomNav")} <em>{d(rooms.length)}</em>
        </button>
        <button role="tab" aria-selected={mTab==="value"} onClick={()=>setMTab("value")}>
          {t("roomValue")}
        </button>
      </div>

      {mTab==="today"&&<div className="hmSection">
        <div className="hmList">
          {queueRows.map(item=><button key={item.id} className="hmRow" onClick={item.onClick}>
            <span className="hmRoomNo">{d(item.room)}</span>
            <span className="hmRowText">
              <b>{item.title}</b>
              <small><i className="hmDot" data-state={item.status}/>{item.meta}</small>
            </span>
            <span className="hmRowEnd">{item.right}<ChevronRight aria-hidden="true"/></span>
          </button>)}
          {!queueRows.length&&<p className="hmEmpty">{t("fdClear")}</p>}
        </div>
        <div className="hmSubHead">
          <span>{t("houseNow")}</span>
          <span>{d(occupiedCount)} / {d(rooms.length)}</span>
        </div>
        <div className="hmList">
          {h.stays.filter(s=>s.status==="in").map(s=>{
            const pr=stayProgress(s,day)
            const rObj=h.rooms.find(r=>r.no===s.room)
            return <button key={s.id} className="hmRow" onClick={()=>manage(s)}>
              <span className="hmRoomNo">{d(s.room)}</span>
              <span className="hmRowText">
                <b>{s.people[0]?.name||t("guest")}</b>
                <small>{rObj?t(rObj.type)+" · ":""}{d(pr.done)}/{d(pr.total)} {nightWord(pr.total)}</small>
              </span>
              <span className="hmRowEnd">{money(s.rate??rObj?.rate??0)}<ChevronRight aria-hidden="true"/></span>
            </button>
          })}
        </div>
      </div>}

      {mTab==="rooms"&&<div className="hmSection">
        <div className="hmFilterRow" role="tablist" aria-label={t("filterRooms")}>
          {["all","occupied","available","reserved","cleaning"].map(k=>(
            <button key={k} role="tab" aria-selected={roomFilter===k} onClick={()=>setRoomFilter(k)}>
              {t(k)} {d(roomCounts[k])}
            </button>
          ))}
        </div>
        {[...floorMap].map(([fl,list])=><div key={fl||"other"}>
          <div className="hmSubHead">
            <span>{fl?t("floor")+" "+d(fl):t("fdOther")}</span>
            <span>{d(list.length)}</span>
          </div>
          <div className="hmList">
            {list.map(({r,key,stay:s})=><button key={r.no} className="hmRow" onClick={()=>openRoom(r)}>
              <span className="hmRoomNo">{d(r.no)}</span>
              <span className="hmRowText">
                <b>{s?s.people[0]?.name||t("guest"):t(r.type)}</b>
                <small><i className="hmDot" data-state={key}/>{t(key)}</small>
              </span>
              <span className="hmRowEnd">{s&&s.status==="in"?`${d(stayProgress(s,day).done)}/${d(stayProgress(s,day).total)}n`:money(r.rate)}<ChevronRight aria-hidden="true"/></span>
            </button>)}
          </div>
        </div>)}
      </div>}

      {mTab==="value"&&<div className="hmSection hmChartBlock">
        <div className="hmChartTop">
          <div>
            <small>{stamp(point.date,lang,{weekday:"long",day:"numeric",month:"long"})}</small>
            <strong>{value(point[field])}</strong>
          </div>
          <div className="hmUnderlineToggle" role="tablist">
            <button role="tab" aria-selected={!count} onClick={()=>toggle(false)}>{t("roomValue")}</button>
            <button role="tab" aria-selected={count} onClick={()=>toggle(true)}>{t("bookedCount")}</button>
          </div>
        </div>
        <div className="hmBars">
          {days.map(x=>{
            const pct=100*x[field]/max
            return <button key={x.date} aria-pressed={x===point} onClick={()=>setPicked(x.date)}>
              <span className="hmBarCol">
                {x[field]>0&&<em>{shortBarVal(x[field])}</em>}
                <i style={{height:`${pct}%`,visibility:x[field]?"visible":"hidden"}}/>
              </span>
              <span className="hmBarLbl">{stamp(x.date,lang,{weekday:"short"})}<small>{stamp(x.date,lang,{day:"numeric"})}</small></span>
            </button>
          })}
        </div>
        <p className="hmNote">{t(limited?"deskRateNote":"rateNote")}</p>
      </div>}
    </div>
  }

  return <div className="hmOverview">
    <div className="hmLedgerRow" role="region" aria-label={t("overview")}>
      <button onClick={()=>show("houseNow")}>
        <span>{t("houseNow")}</span>
        <strong>{d(occupiedCount)}</strong>
        <small>{d(occupancyPct)}% {lang===0?"of":"/" } {d(rooms.length)}</small>
      </button>
      <button onClick={()=>show("arrivals")}>
        <span>{t("arrivals")}</span>
        <strong>{d(arriving.length)}</strong>
        <small>{deskDate(day,lang,d)}</small>
      </button>
      <button onClick={()=>show("available")}>
        <span>{t("available")}</span>
        <strong>{d(available)}</strong>
        <small>{d(cleaningCount)} {lang===0?"cleaning":t("cleaning")}</small>
      </button>
      <button onClick={()=>show("reserved")}>
        <span>{lang===0?"Booked value (7d)":t("bookedValue")}</span>
        <strong>{money(weekTotal)}</strong>
        <small>{d(days.reduce((a,x)=>a+x.count,0))} {nightWord(days.reduce((a,x)=>a+x.count,0))}</small>
      </button>
    </div>

    <div className="hmSplit">
      <div className="hmChartPane" role="region" aria-label={t(count?"bookedCount":"bookedValue")}>
        <div className="hmPaneHead">
          <div>
            <h2>{t(count?"bookedCount":"bookedValue")}</h2>
            <small>{stamp(point.date,lang,{weekday:"long",day:"numeric",month:"long"})}</small>
          </div>
          <div className="hmUnderlineToggle" role="tablist" aria-label={t("bookedValue")}>
            <button role="tab" aria-selected={!count} onClick={()=>toggle(false)}>{t("roomValue")}</button>
            <button role="tab" aria-selected={count} onClick={()=>toggle(true)}>{t("bookedCount")}</button>
          </div>
        </div>
        <div className="hmHeroNum" aria-live="polite">
          <strong>{value(point[field])}</strong>
          <span>{d(point.count)} {nightWord(point.count)}</span>
        </div>
        <div className="hmDeskBars">
          {days.map(x=>{
            const pct=100*x[field]/max
            return <button key={x.date} aria-pressed={x===point} data-today={x.date===day?"true":undefined}
              aria-label={d(x.date)+" · "+value(x[field])} onClick={()=>setPicked(x.date)}>
              <span className="hmBarCol">
                {x[field]>0&&<em style={{bottom:`calc(${pct}% + 6px)`}}>{shortBarVal(x[field])}</em>}
                <i style={{height:`${pct}%`,visibility:x[field]?"visible":"hidden"}}/>
              </span>
              <span className="hmBarLbl"><b>{stamp(x.date,lang,{weekday:"short"})}</b><small>{stamp(x.date,lang,{day:"numeric"})}</small></span>
            </button>
          })}
        </div>
        <small className="hmNote">{t(limited?"deskRateNote":"rateNote")}</small>
      </div>

      <div className="hmQueuePane" role="region" aria-label={t("today")}>
        <div className="hmPaneHead">
          <h2>{t("today")}</h2>
          <button className="hmTextLink" onClick={()=>show("arrivals")}>{t("seeList")}</button>
        </div>
        <div className="hmTableList">
          {queueRows.map(item=><button key={item.id} className="hmQueueRow" onClick={item.onClick}>
            <span className="hmQRoom">{d(item.room)}</span>
            <span className="hmQMain">
              <b>{item.title}</b>
              <small><i className="hmDot" data-state={item.status}/>{item.meta}</small>
            </span>
            <span className="hmQEnd">{item.right}</span>
          </button>)}
          {!queueRows.length&&<p className="hmEmpty">{t("fdClear")}</p>}
        </div>
      </div>
    </div>

    <div className="hmMatrix" role="region" aria-label={t("seeRoom")}>
      <div className="hmMatrixHead">
        <div className="hmMatrixTitle">
          <h2>{t("seeRoom")}</h2>
          <span>{d(available)} {lang===0?"available of":t("availableNow")} {d(rooms.length)}</span>
        </div>
        <div className="hmFilterRow" role="tablist" aria-label={t("filterRooms")}>
          {["all","occupied","available","reserved","cleaning"].map(k=>(
            <button key={k} role="tab" aria-selected={roomFilter===k} onClick={()=>setRoomFilter(k)}>
              {k!=="all"&&<i className="hmDot" data-state={k}/>}
              {t(k)} <em>{d(roomCounts[k])}</em>
            </button>
          ))}
        </div>
      </div>

      <div className="hmFloorTable">
        {[...floorMap].map(([fl,list])=><div key={fl||"other"} className="hmFloorLine">
          <div className="hmFloorIdx">{fl?t("floor")+" "+d(fl):t("fdOther")}</div>
          <div className="hmFloorCells">
            {list.map(({r,key,stay:s})=>{
              const pr=s&&s.status==="in"?stayProgress(s,day):null
              return <button key={r.no} className="hmCell" data-room={r.no} data-state={key}
                aria-label={t("room")+" "+d(r.no)+" · "+t(key)} onClick={()=>openRoom(r)}>
                <div className="hmCellTop">
                  <b>{d(r.no)}</b>
                  <span><i className="hmDot" data-state={key}/>{t(key)}</span>
                </div>
                <div className="hmCellBody">{s?s.people[0]?.name||t("guest"):money(r.rate)}</div>
                <div className="hmCellMeta">{pr?`${d(pr.done)}/${d(pr.total)} ${nightWord(pr.total)}`:`${t(r.type)}${key==="available"?" / "+t("night"):""}`}</div>
              </button>
            })}
          </div>
        </div>)}
        {!filteredRooms.length&&<p className="hmEmpty">{t("noMatching")}</p>}
      </div>
    </div>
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
  const phone=usePhone()
  const [mDay,setMDay]=useState(day)
  const dates=week(start)
  const activeDay=dates.includes(mDay)?mDay:(dates.includes(day)?day:dates[0])
  const rows=weekRows(h.stays,start)
  const groups=new Map<string,Room[]>()
  const types=["all","houseNow","arrivals","reserved",...limited?[]:["departed"]]
  const matches=(s:Stay,k:string)=>k==="all"||category(s,day)===k
  const all=[...rows.values()].flat()
  const rates=new Map(h.rooms.map(r=>[r.no,r.rate]))
  const dayStats=dates.map(v=>{
    let count=0,rev=0
    for(const s of h.stays){
      if(s.status==="cancel")continue
      if(s.start<=v&&v<nightEnd(s)){count++;rev+=s.rate??rates.get(s.room)??0}
    }
    return {date:v,count,rev}
  })
  const weekBooked=dayStats.reduce((a,b)=>a+b.count,0)
  const weekRev=dayStats.reduce((a,b)=>a+b.rev,0)
  const moneyShort=(n:number)=>lang===1?"रु "+d(n.toLocaleString("en-IN")):"Rs. "+d(n.toLocaleString("en-IN"))
  for(const r of h.rooms){
    if(filter!=="all"&&!rows.get(r.no)?.some(s=>matches(s,filter)))continue
    const group=groups.get(r.type)??[]
    group.push(r)
    groups.set(r.type,group)
  }
  const short=(v:string)=>stamp(v,lang,{day:"numeric",month:"short"})
  const monthLabel=stamp(start,lang,{month:"short"})+(start.slice(0,7)!==dates[6].slice(0,7)?" / "+stamp(dates[6],lang,{month:"short"}):"")
  const countFor=(k:string)=>k==="all"?h.rooms.length:all.filter(s=>matches(s,k)).length

  if(phone){
    const dayItems=h.rooms.map(r=>{
      const stays=rows.get(r.no)??[]
      const s=stays.find(x=>x.status!=="out"&&x.start<=activeDay&&nightEnd(x)>activeDay)
        ??stays.find(x=>x.status==="out"&&x.start<=activeDay&&nightEnd(x)>activeDay)
      const bookable=activeDay>=day&&!(activeDay===day&&(r.dirty||active(h,r.no)))&&!stays.some(x=>x.status!=="out"&&x.start<=activeDay&&nightEnd(x)>activeDay)
      const cat=s?category(s,day):null
      return {r,stay:s,bookable,cat}
    }).filter(item=>filter==="all"||(item.stay&&item.cat===filter))
      .sort((a,b)=>normalizeDigits(a.r.no).localeCompare(normalizeDigits(b.r.no),"en",{numeric:true}))

    return <div className="hmMobile">
      <div className="hmWeekBar">
        <button disabled={start<"2000-01-08"} aria-label={t("prev")} onClick={()=>set(offset(start,-7))}><ChevronLeft/></button>
        <b>{short(dates[0])} – {short(dates[6])}</b>
        <button disabled={start>"2099-12-24"} aria-label={t("next")} onClick={()=>set(offset(start,7))}><ChevronRight/></button>
        <button className="hmTextLink" onClick={()=>{set(firstDay(day));setMDay(day)}}>{t("today")}</button>
      </div>
      <div className="hmDayStrip" role="tablist" aria-label={t("date")}>
        {dayStats.map(ds=><button key={ds.date} role="tab" aria-selected={ds.date===activeDay} data-today={ds.date===day?"true":undefined} onClick={()=>setMDay(ds.date)}>
          <span>{stamp(ds.date,lang,{weekday:"narrow"})}</span>
          <b>{stamp(ds.date,lang,{day:"numeric"})}</b>
          <small>{d(ds.count)}</small>
        </button>)}
      </div>
      <div className="hmFilterRow" role="tablist" aria-label={t("filterRooms")}>
        {types.map(k=><button key={k} role="tab" aria-selected={filter===k} onClick={()=>choose(k)}>
          {t(k==="arrivals"?"arrivalsTab":k)} {d(countFor(k))}
        </button>)}
      </div>
      <div className="hmList">
        {dayItems.map(({r,stay:s,bookable,cat})=>{
          const st=cat==="houseNow"?"occupied":(cat==="reserved"||cat==="arrivals")?"reserved":r.dirty&&activeDay===day?"cleaning":"available"
          if(s){
            return <button key={r.no} className="hmRow" onClick={()=>manage(s)}>
              <span className="hmRoomNo">{d(r.no)}</span>
              <span className="hmRowText">
                <b>{s.people[0]?.name||t("guest")}</b>
                <small><i className="hmDot" data-state={st}/>{short(s.start)} – {short(s.end)}</small>
              </span>
              <span className="hmRowEnd">{t(cat==="arrivals"?"arrival":cat!)}<ChevronRight aria-hidden="true"/></span>
            </button>
          }
          return <div key={r.no} className="hmRow hmRowStatic">
            <span className="hmRoomNo">{d(r.no)}</span>
            <span className="hmRowText">
              <b>{t(r.type)}</b>
              <small><i className="hmDot" data-state={st}/>{r.dirty&&activeDay===day?t("cleaning"):moneyShort(r.rate)+" / "+t("night")}</small>
            </span>
            {bookable?<button className="hmInlineBtn" onClick={()=>reserve(r.no,activeDay)}>{lang===0?"Reserve":t("reserve")}</button>:<span className="hmMutedDash">—</span>}
          </div>
        })}
        {!dayItems.length&&<p className="hmEmpty">{t("noMatching")}</p>}
      </div>
    </div>
  }

  return <div className="hmPlanner">
    <div className="hmPlannerTop">
      <div className="hmFilterRow" role="tablist" aria-label={t("filterRooms")}>
        {types.map(k=><button key={k} role="tab" aria-selected={filter===k} onClick={()=>choose(k)}>
          {t(k==="arrivals"?"arrivalsTab":k)} <em>{d(countFor(k))}</em>
        </button>)}
      </div>
      <div className="hmPlannerNav">
        <span className="hmPlannerMeta">{d(weekBooked)} {lang===0?"nights":"nights"} · {moneyShort(weekRev)}</span>
        <div className="hmStepper">
          <button disabled={start<"2000-01-08"} aria-label={t("prev")} onClick={()=>set(offset(start,-7))}><ChevronLeft/></button>
          <input type="date" aria-label={t("date")} min="2000-01-01" max="2099-12-31" value={start} onChange={e=>{const v=e.target.value;if(e.target.validity.valid&&/^\d{4}-\d\d-\d\d$/.test(v))set(v)}}/>
          <button disabled={start>"2099-12-24"} aria-label={t("next")} onClick={()=>set(offset(start,7))}><ChevronRight/></button>
        </div>
        <button className="hmTodayBtn" onClick={()=>set(firstDay(day))}>{t("today")}</button>
      </div>
    </div>

    <div className="hmTape">
      <div className="hmTapeHead">
        <b>{monthLabel}</b>
        {dayStats.map(ds=><span key={ds.date} data-today={ds.date===day?"true":undefined}>
          <em>{stamp(ds.date,lang,{weekday:"short"})}</em>
          <strong>{stamp(ds.date,lang,{day:"numeric"})}</strong>
          <small>{d(ds.count)}/{d(h.rooms.length)}</small>
        </span>)}
      </div>
      {[...groups].map(([type,list])=><section key={type}>
        <h3><span>{t(type)}</span><small>{moneyShort(list[0]?.rate??0)} / {t("night")}</small></h3>
        {list.map(r=>{
          const stays=rows.get(r.no)??[]
          const slots=dates.filter(v=>v>=day&&!(v===day&&(r.dirty||active(h,r.no)))&&!stays.some(s=>s.status!=="out"&&s.start<=v&&nightEnd(s)>v))
          const shown=stays.filter(s=>matches(s,filter))
          const lanes:number[]=[]
          const rState=state(h,r,day)
          return <div key={r.no} className="hmTapeRow">
            <b><i className="hmDot" data-state={rState} aria-hidden="true"/>{d(r.no)}</b>
            <div className="hmTrack">
              {dates.map((v,i)=><button key={v} className="hmSlot" data-today={v===day?"true":undefined}
                style={{gridColumn:i+1,gridRow:1}} aria-label={t("reserve")+" "+d(r.no)+" "+d(v)}
                disabled={!slots.includes(v)} onClick={()=>reserve(r.no,v)}><Plus/></button>)}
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
                return <button key={s.id} className={"hmStayBar "+label}
                  title={name+" · "+range} aria-label={[t("room")+" "+d(r.no),name,range,t(label)].join(" · ")}
                  style={{gridColumn:(first+1)+" / "+(end+1),gridRow:lane+1}} onClick={()=>manage(s)}>
                  <b>{name}</b>
                  {end-first>=2&&<span>{d(nights(s.start,s.end))}n</span>}
                </button>
              })}
            </div>
          </div>
        })}
      </section>)}
      {!groups.size&&<p className="hmEmpty">{t("noMatching")}</p>}
    </div>
  </div>
}
