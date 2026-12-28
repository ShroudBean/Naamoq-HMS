import {adminChange,apply} from "./commands.mjs"
const staff = ["kitchen", "tasks", "desk"];
function username(role, name) {
  const id = (name || "").trim().toLowerCase();
  if (!id && role !== "desk") return role;
  if (!staff.includes(role) || !/^[-a-z0-9_.]{2,40}$/.test(id)) throw Error();
  return role + ":" + id;
}
function project(role, h) {
  if (role === "owner") return h;
  const common = {
    version: h.version,
    property: h.property,
    rooms: [],
    stays: [],
    stock: [],
    seq: 0,
    storeId: "ilam-practice",
  };
  if (role === "desk") {
    const stays = h.stays.filter((s) => ["in", "held"].includes(s.status));
    const ids = new Set(stays.map((x) => x.id));
    return {
      ...common,
      brand:h.brand,
      rooms: h.rooms,
      stock: h.stock,
      stays,
      seq: h.seq,
      tickets: (h.tickets || []).filter((v) => ids.has(v.stay)),
    };
  }
  if (role === "tasks")
    return {
      ...common,
      rooms: h.rooms
        .filter((r) => r.dirty)
        .map(({ no, type, dirty }) => ({ no, type, dirty })),
      jobs: h.jobs || {},
    };
  return {
    ...common,
    stock: h.stock.filter((p) => p.name).map(({ id, name }) => ({ id, name })),
    tickets: (h.tickets || []).map((x) => ({
      ...x,
      items: x.items.map(({ item, qty }) => ({ item, qty })),
    })),
    stays: h.stays
      .filter((s) => h.tickets?.some((t) => t.stay === s.id))
      .map(({ id, room, status }) => ({ id, room, status })),
  };
}
function limitedEdit(h, role, cmd) {
  if (role === "kitchen") {
    const ticket = h.tickets?.find((v) => v.id === cmd.id);
    if (!ticket || ticket.stage === "served") throw Error();
    ticket.stage = ticket.stage === "queued" ? "cooking" : "served";
  } else if (role === "tasks") {
    const room = h.rooms.find((v) => v.no === cmd.no && v.dirty);
    if (!room) throw Error();
    const key = "room-" + room.no;
    if (cmd.ready === true) {
      room.dirty = false;
      delete h.jobs?.[key];
    } else if (typeof cmd.note === "string" && typeof cmd.staff === "string") {
      (h.jobs ??= {})[key] = {
        note: cmd.note.slice(0, 160),
        staff: cmd.staff.slice(0, 60),
      };
    } else throw Error();
  } else throw Error();
}
function initialHotel(body,count){
        return {
          property: body.property.trim().slice(0, 40),
          version: 1,
          seq: 0,
          storeId: "ilam-practice",
          rooms: Array.from({ length: count }, (_, i) => ({
            no: String(101 + i),
            rate: 1800,
            dirty: false,
            type: "standard",
          })),
          stock: ["momo", "tea", "thali", "water", "coffee", "noodles"].map(
            (id) => ({
              id,
              stockLeft: 0,
              stockSold: 0,
              status: "Out of Stock",
              updatedAt: 0,
              reorderLevel: 5,
            }),
          ),
          stays: [],
          jobs: {},
          tickets: [],
          expenses: [],
        };
}
function editHotel(h,role,path,body){
 let action=role;
    if (path === "/command" && ["owner", "desk"].includes(role)) {
      apply(h, body.operation, role);
      action = body.operation.name;
    } else if (path === "/save" && role === "owner") {
      adminChange(h, body.hotel, body.action);
      action = body.action;
    } else if (path === "/work" && ["tasks", "kitchen"].includes(role))
      limitedEdit(h, role, body);
    else return null;
 return action
}
function updated(h,role,path,action,body){
    const result = project(role, h);
    if (path === "/command" && action === "checkout" && role === "desk") {
      const v = h.stays.find((x) => x.id === body.operation.stay);
      result.receipt = {
        id:v.id, room:v.room, start:v.start, end:v.end, time:v.time, leftTime:v.leftTime,
        status:v.status, charges:v.charges, extras:v.extras, rate:v.rate, paid:v.paid,
        payments:v.payments, method:v.method, issuer:v.issuer, receiptSign:v.receiptSign,
        people: v.people.map((g) => ({ name: g.name })),
      };
    }
 return result
}
export {staff,username,project,limitedEdit,initialHotel,editHotel,updated}
