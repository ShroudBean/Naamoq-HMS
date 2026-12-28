import {
  formatLocalYmd,
  parseLocalDateTimestamp,
  getNepaliDate,
} from "./naamoq/nepaliDate.ts";

// Adapted from Naamoq src/services/onlineOrderStock.ts, 308b8e2
export type Product = {
  name?: string;
  price?: number;
  sku?: string;
  id: string;
  stockLeft: number;
  stockSold: number;
  reorderLevel: number;
  status: string;
  updatedAt: number;
};
function nextStatusForStock(
  prod: Product,
  nextLeft: number,
): Product["status"] {
  if (nextLeft <= 0) return "Out of Stock";
  if (nextLeft <= (prod.reorderLevel || 5)) return "Low Stock";
  return "In Stock";
}
export function moveStock(
  prod: Product,
  qty: number,
  direction: "deduct" | "receive",
) {
  if (
    !Number.isSafeInteger(qty) ||
    qty <= 0 ||
    qty > 9999 ||
    (direction === "deduct" && qty > prod.stockLeft)
  )
    throw Error("stockError");
  const currentLeft = prod.stockLeft || 0;
  const currentSold = prod.stockSold || 0;
  const nextLeft =
    direction === "deduct" ? currentLeft - qty : currentLeft + qty;
  const nextSold = direction === "deduct" ? currentSold + qty : currentSold;
  Object.assign(prod, {
    stockLeft: nextLeft,
    stockSold: nextSold,
    status: nextStatusForStock(prod, nextLeft),
    updatedAt: Date.now(),
  });
}
export function clock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (key: string) => parts.find((p) => p.type === key)!.value;
  return {
    day: formatLocalYmd(
      new Date(+part("year"), +part("month") - 1, +part("day")),
    ),
    time: part("hour") + ":" + part("minute"),
  };
}
const local = (s: string) =>
  new Date(parseLocalDateTimestamp(s, new Date(2000, 0, 1, 12)));
export function offset(s: string, n: number) {
  const d = local(s);
  d.setDate(d.getDate() + n);
  return formatLocalYmd(d);
}
export function bs(s: string) {
  const { year, month, day } = getNepaliDate(local(s));
  return year + " · " + month + " · " + day;
}
export type Branding={address:string;phone:string;pan:string;logo:string;qr:string;footer:string}
export const defaultBrand:Branding={address:"",phone:"",pan:"",logo:"",qr:"",footer:""}
export type Guest = {
  signature?:string;
  name: string;
  age: string;
  phone: string;
  address: string;
  nation: string;
  relation: string;
  origin: string;
  doc: string;
  foreign: boolean;
  notes?: string;
  joined?: string;
  joinedTime?: string;
  sn?: number;
  arrival?: string;
  departure?: string;
};
export const blank: Guest = {
  name: "",
  age: "",
  phone: "",
  address: "",
  nation: "Nepal",
  relation: "",
  origin: "",
  doc: "",
  foreign: false,
};
export type Stay = {
  receiptSign?:string;
  issuer?:Branding & {name:string};
  id: string;
  room: string;
  people: Guest[];
  start: string;
  end: string;
  time: string;
  status: "held" | "in" | "out" | "cancel";
  charges: { item: string; qty: number; price: number }[];
  leftTime?: string;
  extras?: { description: string; amount: number; at: string }[];
  updates?: { at: string; reason: string }[];
  rate?: number;
  payments?: Payment[];
  moves?: { at: string; from: string; to: string }[];
  paid?: number;
  method?: string;
  reviewed?: boolean;
};
export type Room = { no: string; type: string; rate: number; dirty: boolean };
export type Payment = {
  day: string;
  time: string;
  method: string;
  amount: number;
};
export type Ticket = {
  id: number;
  room: string;
  stay: string;
  created: string;
  items: { item: string; qty: number; price: number }[];
  stage: "queued" | "cooking" | "served";
};
export type Hotel = {
  refunds?: (Payment & {room:string;stay:string})[];
  tickets?: Ticket[];
  expenses?: { day: string; method: string; amount: number; note: string }[];
  jobs?: Record<string, { staff: string; note: string }>;

  property?: string;
  brand?:Branding;
  storeId: string;
  version: number;
  rooms: Room[];
  stays: Stay[];
  seq: number;
  stock: Product[];
};
export const menu: Record<string, number> = {
  momo: 220,
  tea: 70,
  thali: 380,
  water: 40,
  coffee: 140,
  noodles: 180,
};
export const active = (h: Hotel, no: string) =>
  h.stays.find((s) => s.room === no && s.status === "in");
export const due = (h: Hotel, no: string, day: string) =>
  h.stays.find(
    (s) =>
      s.room === no && s.status === "held" && s.start <= day && s.end > day,
  );
export const state = (h: Hotel, r: Room, day: string) =>
  active(h, r.no)
    ? "occupied"
    : r.dirty
      ? "cleaning"
      : due(h, r.no, day)
        ? "reserved"
        : "available";
export const meals = (s: Stay) =>
  s.charges.reduce((sum, c) => sum + c.qty * c.price, 0);
export const nights = (a: string, b: string) =>
  Math.max(1, Math.round((+local(b) - +local(a)) / 86400000));
export const balance = (r: Room, s: Stay, end: string) =>
  (s.rate ?? r.rate) * nights(s.start, end) + meals(s) + extras(s);
export function book(
  h: Hotel,
  no: string,
  people: Guest[],
  start: string,
  end: string,
  hold: boolean,
  now = clock(),
  id: string = crypto.randomUUID(),
) {
  const room = h.rooms.find((r) => r.no === no);
  if (
    !room ||
    !people.length ||
    people.some((g) => !g.name.trim() || !g.nation.trim()) ||
    !start ||
    !end ||
    start < now.day ||
    start >= end ||
    (!hold && start !== now.day)
  )
    throw Error("invalid");
  if (
    (!hold && (room.dirty || active(h, no))) ||
    h.stays.some(
      (s) =>
        s.room === no &&
        ["in", "held"].includes(s.status) &&
        s.start < end &&
        start < s.end,
    )
  )
    throw Error("conflict");
  h.stays.push({
    room: no,
    rate: room.rate,
    people: people.map((g) => ({ ...g, sn: hold ? undefined : ++h.seq })),
    start,
    end,
    status: hold ? "held" : "in",
    time: hold ? "" : now.time,
    id,
    charges: [],
  });
}
export function admit(h: Hotel, id: string, now = clock()) {
  const s = h.stays.find((s) => s.id === id && s.status === "held");
  if (!s || s.start > now.day || s.end <= now.day) throw Error("invalid");
  const r = h.rooms.find((r) => r.no === s.room);
  if (!r || r.dirty || active(h, s.room)) throw Error("conflict");
  s.start = now.day;
  s.time = now.time;
  s.status = "in";
  s.rate ??= r.rate;
  for (const guest of s.people) guest.sn = ++h.seq;
}
export function order(h: Hotel, id: string, cart: Record<string, number>) {
  const s = h.stays.find((s) => s.id === id && s.status === "in");
  if (!s) throw Error("conflict");
  const items: Ticket["items"] = [];
  for (const [item, qty] of Object.entries(cart)) {
    if (!qty) continue;
    const p = h.stock.find((p) => p.id === item);
    if (!p) throw Error("stockError");
    moveStock(p, qty, "deduct");
    items.push({ item, qty, price: p.price ?? menu[item] });
  }
  if (!items.length) throw Error("stockError");
  s.charges.push(...items);
  const tickets = (h.tickets ??= []);
  const now = clock();
  tickets.push({
    id: tickets.length + 1,
    room: s.room,
    stay: id,
    created: now.day + " " + now.time,
    items,
    stage: "queued",
  });
}
export function checkout(
  h: Hotel,
  no: string,
  method: string,
  day = clock().day,
  signature?:string,
) {
  const r = h.rooms.find((r) => r.no === no),
    s = active(h, no);
  if (!r || !s || day < s.start) throw Error("conflict");
  if(signature)s.receiptSign=signature
  s.issuer={...(h.brand??defaultBrand),logo:"",qr:"",name:h.property??"Naamoq"}
  s.reviewed = false;
  s.paid = balance(r, s, day);
  s.rate ??= r.rate;
  const remainder = s.paid - received(s);
  if (remainder)
    (s.payments ??= []).push({
      day,
      time: clock().time,
      amount: remainder,
      method,
    });
  s.method = method;
  s.leftTime = clock().time;
  s.end = day;
  s.status = "out";
  r.dirty = true;
}
export function configureRoom(h:Hotel,oldNo:string,no:string,type:string,rate:number){
  const r=h.rooms.find(x=>x.no===oldNo)
  if(!r||!/^[-A-Za-z0-9०-९]{1,9}$/.test(no)||!["standard","deluxe","suite","twin"].includes(type)||!Number.isSafeInteger(rate)||rate<1||rate>10000000) throw Error("invalid")
  if(h.rooms.some(x=>x!==r&&x.no===no))throw Error("duplicate")
  if(h.stays.some(x=>x.room===oldNo&&["in","held"].includes(x.status)))throw Error("conflict")
  if(oldNo!==no){
    if(h.stays.some(x=>x.room===oldNo||x.room===no)||r.dirty)throw Error("conflict")
    r.no=no
  }
  r.rate=rate;r.type=type
}
export const storeId = "ilam-practice";
export function seed(day: string): Hotel {
  const h: Hotel = {
    tickets: [],
    expenses: [],
    jobs: {},
    property: "Ilam Heights",
    storeId,
    version: 1,
    seq: 0,
    rooms: [],
    stays: [],
    stock: Object.keys(menu).map((id) => ({
      id,
      stockLeft: 20,
      stockSold: 0,
      reorderLevel: 5,
      status: "In Stock",
      updatedAt: 0,
    })),
  };
  const guests = [
    "Anish Rai",
    "",
    "Meera Shah",
    "",
    "Aarav Joshi",
    "Sita Lama",
    "",
    "",
    "Rohan Karki",
    "",
    "Tara Limbu",
    "",
  ];
  guests.forEach((name, i) => {
    const no = String(101 + Math.floor(i / 4) * 100 + (i % 4));
    h.rooms.push({
      no,
      type: ["deluxe", "standard", "twin", "standard", "suite", "deluxe"][
        i % 6
      ],
      rate: [3200, 1800, 2400, 1800, 4800, 3200][i % 6],
      dirty: [3, 9].includes(i),
    });
    if (name) {
      const start = offset(day, -((i % 2) + 1));
      book(h, no, [{ ...blank, name }], start, offset(day, 2), false, {
        day: start,
        time: "14:30",
      });
    }
  });
  book(
    h,
    "202",
    [{ ...blank, name: "Prabin Thapa" }],
    offset(day, 2),
    offset(day, 4),
    true,
    { day, time: "" },
  );
  book(
    h,
    "204",
    [{ ...blank, name: "Rina Basnet" }],
    day,
    offset(day, 1),
    true,
    { day, time: "" },
  );
  return h;
}
export const received = (s: Stay) =>
  s.payments?.reduce((sum, p) => sum + p.amount, 0) ??
  (s.status === "out" ? (s.paid ?? 0) : 0);
export function payments(h: Hotel) {
  const receipts=h.stays.flatMap((s) =>
    (
      s.payments ??
      (s.status === "out"
        ? [{ day: s.end, time: "", method: s.method!, amount: s.paid! }]
        : [])
    ).map((p) => ({ ...p, room: s.room, stay: s.id })),
  );
  return [...receipts,...(h.refunds??[])];
}
export function deposit(
  h: Hotel,
  id: string,
  amount: number,
  method: string,
  now = clock(),
) {
  const s = h.stays.find((v) => v.id === id);
  if (
    !s ||
    !["in", "held"].includes(s.status) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("invalid");
  const r = h.rooms.find((v) => v.no === s.room)!;
  if (received(s) + amount > balance(r, s, s.end)) throw Error("tooMuch");
  (s.payments ??= []).push({ ...now, method, amount });
}
export function cancel(h: Hotel, id: string, now = clock()) {
  const s = h.stays.find((v) => v.id === id && v.status === "held");
  if (!s) throw Error("conflict");
  const refunds = (s.payments || []).map((p) => ({
    ...now,
    method: p.method,
    amount: -p.amount,
  }));
  s.payments?.push(...refunds);
  s.status = "cancel";
}
export function revise(
  h: Hotel,
  id: string,
  no: string,
  start: string,
  end: string,
  now = clock(),
) {
  const s = h.stays.find((v) => v.id === id),
    r = h.rooms.find((v) => v.no === no);
  if (
    !s ||
    !r ||
    !["in", "held"].includes(s.status) ||
    !start ||
    !end ||
    end <= start ||
    end <= now.day ||
    (s.status === "in" ? start !== s.start : start < now.day)
  )
    throw Error("invalid");
  const move = s.room !== no,
    live = s.status === "in";
  const first = live ? now.day : start;
  if (
    (move && live && (r.dirty || active(h, no))) ||
    h.stays.some(
      (v) =>
        v.id !== id &&
        v.room === no &&
        ["in", "held"].includes(v.status) &&
        v.start < end &&
        v.end > first,
    )
  )
    throw Error("conflict");
  const old = h.rooms.find((v) => v.no === s.room)!;
  s.rate ??= old.rate;
  if (move) {
    if (live) old.dirty = true;
    (s.moves ??= []).push({
      at: now.day + " " + now.time,
      from: s.room,
      to: no,
    });
    s.room = no;
  }
  s.end = end;
  s.start = start;
}
export function nextTicket(h: Hotel, id: number) {
  const ticket = h.tickets?.find((v) => v.id === id);
  if (!ticket || ticket.stage === "served") throw Error("invalid");
  ticket.stage = ticket.stage === "queued" ? "cooking" : "served";
}
export function shift(h: Hotel, day: string) {
  const entries = payments(h).filter((p) => p.day === day);
  const costs = (h.expenses || []).filter((p) => p.day === day);
  return ["cash", "card", "QR"].map((method) => {
    const total = entries
      .filter((p) => p.method === method)
      .reduce((v, p) => v + p.amount, 0);
    const expense = costs
      .filter((p) => p.method === method)
      .reduce((v, p) => v + p.amount, 0);
    return { method, total, expense, net: total - expense };
  });
}

export function period(h: Hotel, from: string, to: string, today: string) {
  if (!from || !to || to < from || to > today) return null;
  const within = (date: string) => from <= date && date <= to;
  const rows = ["domestic", "foreign"].map((group) => ({
    group,
    arrivals: 0,
    departures: 0,
    nights: 0,
  }));
  let roomNights = 0;
  for (const s of h.stays) {
    if (!["in", "out"].includes(s.status)) continue;
    // Completed overnight intervals only. An open stay contributes up to last night.
    const lo = s.start < from ? from : s.start;
    const end = s.status === "out" ? s.end : today;
    const hi = end <= to ? end : offset(to, 1);
    const count = lo < hi ? nights(lo, hi) : 0;
    roomNights += count;
    for (const g of s.people) {
      const row = rows[g.foreign ? 1 : 0];
      if (within(g.joined ?? s.start)) row.arrivals++;
      if (s.status === "out" && within(s.end)) row.departures++;
      const begin = g.joined && g.joined > lo ? g.joined : lo;
      row.nights += begin < hi ? nights(begin, hi) : 0;
    }
  }
  const receipts = payments(h)
    .filter((p) => within(p.day))
    .reduce((n, p) => n + p.amount, 0);
  const costs = (h.expenses ?? [])
    .filter((p) => within(p.day))
    .reduce((n, p) => n + p.amount, 0);
  return { rows, roomNights, receipts, costs };
}

export const extras = (s: Stay) =>
  (s.extras ?? []).reduce((n, c) => n + c.amount, 0);
export function extra(
  h: Hotel,
  id: string,
  description: string,
  amount: number,
  now = clock(),
) {
  const s = h.stays.find((s) => s.id === id && s.status === "in");
  if (
    !s ||
    !description.trim() ||
    description.length > 100 ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 10000000
  )
    throw Error("invalid");
  (s.extras ??= []).push({
    description: description.trim(),
    amount,
    at: now.day + " " + now.time,
  });
}
export function amendGuests(
  h: Hotel,
  id: string,
  people: Guest[],
  reason: string,
  now = clock(),
) {
  const s = h.stays.find(
    (s) => s.id === id && ["held", "in"].includes(s.status),
  );
  if (
    !s ||
    !reason.trim() ||
    people.length < s.people.length ||
    people.some(
      (g, i) => !g.name.trim() || !g.nation.trim() || g.sn !== s.people[i]?.sn,
    )
  )
    throw Error("invalid");
  s.people = people.map((g, i) => {
    const old = s.people[i];
    if (!old)
      return s.status === "held"
        ? { ...g }
        : { ...g, sn: ++h.seq, joined: now.day, joinedTime: now.time };
    const changed =
      old.foreign !== g.foreign ||
      old.nation !== g.nation ||
      old.doc !== g.doc ||
      old.name !== g.name;
    return {
      ...g,
      joined: old.joined,
      joinedTime: old.joinedTime,
      arrival: changed ? undefined : old.arrival,
    };
  });
  (s.updates ??= []).push({
    at: now.day + " " + now.time,
    reason: reason.trim(),
  });
}

export function readyRoom(h: Hotel, no: string) {
  const r = h.rooms.find((v) => v.no === no);
  if (!r || !r.dirty || active(h, no)) throw Error("conflict");
  r.dirty = false;
  delete h.jobs?.["room-" + no];
}
export function reviewGuest(
  h: Hotel,
  id: string,
  sn: number,
  k: "arrival" | "departure",
) {
  const s = h.stays.find((v) => v.id === id);
  const g = s?.people.find((v) => v.sn === sn);
  if (
    !s ||
    !s.time ||
    !g?.foreign ||
    !["arrival", "departure"].includes(k) ||
    (k === "departure" && s.status !== "out")
  )
    throw Error("invalid");
  g[k] = g[k] ? undefined : new Date().toISOString();
}
