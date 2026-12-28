import "fake-indexeddb/auto"
import {expect,it} from "vitest"
import {seed, type Stay} from "./model"
import {bookedWeek,category,firstDay,weekRows} from "./deskWeek"

const day="2026-12-27"
function fixture(){
  const h=seed(day)
  const stay:Stay={...h.stays[0],id:"sample",room:h.rooms[0].no,status:"in",rate:850,
    start:"2026-12-25",end:"2026-12-28",paid:5000,
    charges:[{item:"tea",qty:3,price:60}],payments:[{day,amount:400,method:"cash",time:"09:00"}]}
  h.stays=[stay]
  return {h,stay}
}
it("uses fixed rates and departure-exclusive nights without payments or service charges",()=>{
  const {h,stay}=fixture()
  h.rooms[0].rate=3000
  h.stays.push({...stay,id:"cancelled",status:"cancel"})
  expect(bookedWeek(h,day).map(x=>x.value)).toEqual([850,850,0,0,0,0,0])
  expect(weekRows(h.stays,firstDay(day)).get(stay.room)).toEqual([stay])
})
it("includes held and minimum one-night stays, excludes next week",()=>{
  const {h,stay}=fixture()
  h.stays=[{...stay,start:day,end:day,status:"out"},{...stay,start:day,end:"2026-12-28",status:"held"},
    {...stay,start:"2027-01-02",end:"2027-01-03"}]
  expect(bookedWeek(h,day)[1]).toEqual({date:day,count:2,value:1700})
  expect(weekRows(h.stays,firstDay(day)).get(stay.room)).toHaveLength(2)
  expect(category(h.stays[1],day)).toBe("arrivals")
})
it("works with an empty week and across calendar years",()=>{
  const {h}=fixture()
  expect(firstDay("2027-01-01")).toBe("2026-12-31")
  expect(bookedWeek(h,"2027-01-01").every(x=>!x.value&&!x.count)).toBe(true)
})
