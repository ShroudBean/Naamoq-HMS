import {offset, type Hotel, type Stay} from "./domain"

export const firstDay = (day:string) => offset(day,-1)
export const week = (start:string) => Array.from({length:7},(_,i)=>offset(start,i))
export function category(s:Stay,day:string) {
  if (s.status==="held") return s.start===day ? "arrivals" : "reserved"
  return s.status==="in"?"houseNow":"departed"
}
// The domain charges at least one night, even for a same-day departure.
// A stay occupies dates up to (but excluding) its departure. Never use paid or meals.
export const nightEnd=(s:Stay)=>s.start===s.end?offset(s.end,1):s.end
export function bookedWeek(h:Hotel,day:string) {
  const rates=new Map(h.rooms.map(r=>[r.no,r.rate]))
  const days=week(firstDay(day)).map(date=>({date,value:0,count:0}))
  for(const s of h.stays){
    if(s.status==="cancel")continue
    const end=nightEnd(s)
    for(const row of days) if(s.start<=row.date&&row.date<end){
      row.value+=s.rate??rates.get(s.room)??0
      row.count++
    }
  }
  return days
}
export function weekRows(stays:Stay[],start:string) {
  const end=offset(start,7)
  const rooms=new Map<string,Stay[]>()
  for(const s of stays){
    if(s.status==="cancel"||s.start>=end||nightEnd(s)<=start)continue
    const row=rooms.get(s.room)??[]
    row.push(s)
    rooms.set(s.room,row)
  }
  for(const row of rooms.values())row.sort((a,b)=>a.start.localeCompare(b.start))
  return rooms
}
