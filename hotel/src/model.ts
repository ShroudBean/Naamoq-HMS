import Dexie, { type Table } from "dexie";
import * as domain from "./domain";
import { type Hotel, clock, seed, storeId } from "./domain";
export * from "./domain";

// Use the same domain functions in the browser demo and the local desk.
// Capturing only the operation lets the server use its own rates, clock and records.
export const changes = new WeakMap<Hotel, { name: string; args: unknown[] }>();
function track<A extends unknown[]>(
  name: string,
  run: (h: Hotel, ...args: A) => void,
) {
  return (h: Hotel, ...args: A) => {
    changes.set(h, { name, args });
    run(h, ...args);
  };
}
export const admit = track("admit", domain.admit);
export const amendGuests = track("amendGuests", domain.amendGuests);
export const extra = track("extra", domain.extra);
export const book = track("book", domain.book);
export const deposit = track("deposit", domain.deposit);
export const checkout = track("checkout", domain.checkout);
export const cancel = track("cancel", domain.cancel);
export const order = track("order", domain.order);
export const revise = track("revise", domain.revise);
export const readyRoom = track("readyRoom", domain.readyRoom);
export const reviewGuest = track("reviewGuest", domain.reviewGuest);
export const db = new Dexie("Naamoq-HMS-Practice");
db.version(1).stores({ hotels: "storeId" });
export type Link={code:string;rev:number;ack:number;pending?:{version:number;id:string}}
db.version(2).stores({links:"",copies:""})
export const links:Table<Link,string>=db.table("links")
export const copies:Table<Hotel,string>=db.table("copies")
export const hotels: Table<Hotel, string> = db.table("hotels");
export const init = () =>
  db.transaction("rw", hotels, async () => {
    if (!(await hotels.get(storeId))) await hotels.add(seed(clock().day));
  });
export function change(version: number, mutate: (h: Hotel) => void) {
  return db.transaction("rw", hotels, async () => {
    const h = await hotels.get(storeId);
    if (!h || h.version !== version) throw Error("stale");
    mutate(h);
    h.version++;
    await hotels.put(h);
  });
}
