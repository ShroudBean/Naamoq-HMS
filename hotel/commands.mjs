import * as domain from "./src/domain.ts";
import { isDeepStrictEqual as equal } from "node:util";
function requireValue(condition) {
  if (!condition) throw Error("invalid");
}
const methods = ["cash", "card", "QR"];
function date(v) {
  requireValue(
    typeof v === "string" &&
      /^20\d\d-\d\d-\d\d$/.test(v) &&
      domain.offset(v, 0) === v,
  );
  return v;
}
function str(v, max) {
  requireValue(typeof v === "string" && v.length <= max);
  return v;
}
function image(value,max=60000){
  if(!value)return ""
  requireValue(typeof value==="string"&&value.length<=max&&/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(value))
  return value
}
function people(list, edit = false) {
  requireValue(Array.isArray(list) && list.length >= 1 && list.length <= 50);
  return list.map((x) => {
    const g = { ...domain.blank };
    for (const k of [
      "name",
      "nation",
      "age",
      "address",
      "relation",
      "phone",
      "doc",
      "origin",
    ])
      g[k] = str(x[k], 90);
    requireValue(!g.age || (/^\d{1,3}$/.test(g.age) && Number(g.age) <= 125));
    requireValue(typeof x.foreign === "boolean");
    g.foreign = x.foreign;
    if(x.signature)g.signature=image(x.signature);
    g.notes = str(x.notes ?? "", 800);
    if (edit && x.sn != null) g.sn = x.sn;
    return g;
  });
}
export function apply(h, op, role) {
  const [a, b, c, d, e] = op.args;
  const now = domain.clock();
  const s = h.stays.find((v) => v.id === a);
  if (op.name === "checkout") {
    // Bind settlement to this stay, date and quote, never just the room number.
    const stay = domain.active(h, a),
      room = h.rooms.find((r) => r.no === a);
    requireValue(
      methods.includes(b) &&
        stay &&
        stay.id === op.stay &&
        c === now.day &&
        op.total === domain.balance(room, stay, now.day),
    );
    domain.checkout(h, a, b, now.day,image(d));
  } else if (op.name === "book") {
    requireValue(typeof e === "boolean");
    if(op.bookingId!==undefined)requireValue(typeof op.bookingId==="string"&&/^[a-f0-9-]{36}$/.test(op.bookingId)&&!h.stays.some(x=>x.id===op.bookingId));
    domain.book(h, a, people(b), date(c), date(d), e, now,op.bookingId);
  } else if (op.name === "readyRoom") domain.readyRoom(h, a);
  else {
    requireValue(
      s && (["held", "in"].includes(s.status) || op.name === "reviewGuest"),
    );
    switch (op.name) {
      case "admit":
        domain.admit(h, a, now);
        break;
      case "deposit":
        requireValue(methods.includes(c));
        domain.deposit(h, a, b, c, now);
        break;
      case "revise":
        domain.revise(h, a, b, date(c), date(d), now);
        break;
      case "amendGuests":
        domain.amendGuests(h, a, people(b, true), str(c, 140), now);
        break;
      case "extra":
        domain.extra(h, a, str(b, 100), c, now);
        break;
      case "order":
        requireValue(b && typeof b === "object" && !Array.isArray(b));
        domain.order(h, a, b);
        break;
      case "cancel":
        domain.cancel(h, a, now);
        break;
      case "reviewGuest":
        requireValue(role === "owner");
        domain.reviewGuest(h, a, b, c);
        break;
      default:
        throw Error("invalid");
    }
  }
}

// Remaining owner tools may never replace guest ledgers, tickets' contents or posted payments.
export function adminChange(h, v, action) {
  requireValue(v && v.version === h.version && v.storeId === h.storeId);
  if (action === "cashier") {
    const x = v.expenses.at(-1);
    requireValue(
      v.expenses.length === (h.expenses?.length || 0) + 1 &&
        x.day === domain.clock().day &&
        methods.includes(x.method) &&
        Number.isSafeInteger(x.amount) &&
        x.amount > 0 &&
        x.amount <= 99999999 &&
        str(x.note, 90).trim(),
    );
    (h.expenses ??= []).push({
      day: x.day,
      note: x.note,
      amount: x.amount,
      method: x.method,
    });
  } else if (action === "settings") {
    requireValue(
      str(v.property, 40).trim() &&
        v.rooms.length >= h.rooms.length &&
        v.rooms.length <= h.rooms.length + 1,
    );
    if(v.brand && !equal(h.brand,v.brand)){
      const {address,phone,pan,footer,logo,qr}=v.brand
      h.brand={address:str(address,140),phone:str(phone,32),pan:str(pan,32),footer:str(footer,180),logo:image(logo,160000),qr:image(qr,200000)}
    }
    const numbers = new Set();
    for (const [i, r] of v.rooms.entries()) {
      const old = h.rooms[i];
      requireValue(
        Number.isSafeInteger(r.rate) &&
          r.rate > 0 &&
          r.rate <= 10000000 &&
          !numbers.has(r.no),
      );
      numbers.add(r.no);
      if (old) {
        requireValue(r.dirty===old.dirty)
        if(old.no!==r.no||old.type!==r.type||old.rate!==r.rate)
          domain.configureRoom(h,old.no,r.no,r.type,r.rate)
      } else {
        requireValue(
          /^[A-Za-z0-9०-९-]{1,9}$/.test(str(r.no, 9)) &&
            ["standard", "twin", "suite", "deluxe"].includes(r.type),
        );
        h.rooms.push({ no: r.no, rate: r.rate, type: r.type, dirty: false });
      }
    }
    h.property = v.property;
  } else if (action === "stock") {
    requireValue(v.stock.length >= h.stock.length);
    const ids = new Set();
    for (const [i, p] of v.stock.entries()) {
      const old = h.stock[i];
      requireValue(
        !ids.has(p.id) && Number.isSafeInteger(p.stockLeft) && p.stockLeft >= 0,
      );
      ids.add(p.id);
      if (old) {
        requireValue(old.id === p.id);
        if (old.stockLeft !== p.stockLeft)
          domain.moveStock(old, p.stockLeft - old.stockLeft, "receive");
      } else {
        requireValue(
          /^(custom|naamoq):.+/.test(str(p.id, 180)) &&
            str(p.name, 120).trim() &&
            str(p.sku, 100) !== null &&
            Number.isSafeInteger(p.price) &&
            p.price > 0 &&
            p.price <= 10000000 &&
            p.stockLeft <= 10000000,
        );
        h.stock.push({
          id: p.id,
          name: p.name,
          sku: p.sku,
          stockLeft: p.stockLeft,
          price: p.price,
          reorderLevel: 5,
          stockSold: 0,
          status: p.stockLeft ? "In Stock" : "Out of Stock",
          updatedAt: Date.now(),
        });
      }
    }
  } else if (action === "kitchen") {
    const t = v.tickets.find((x, i) => x.stage !== h.tickets?.[i]?.stage);
    domain.nextTicket(h, t.id);
  } else if (action === "tasks") {
    const r = h.rooms.find(
      (x, i) =>
        x.dirty &&
        (!v.rooms[i].dirty ||
          !equal(h.jobs?.["room-" + x.no], v.jobs?.["room-" + x.no])),
    );
    const idx = h.rooms.indexOf(r);
    if (!v.rooms[idx].dirty) domain.readyRoom(h, r.no);
    else {
      const key = "room-" + r.no,
        j = v.jobs[key];
      (h.jobs ??= {})[key] = {
        staff: str(j.staff, 60),
        note: str(j.note, 160),
      };
    }
  } else throw Error("invalid");
}
