import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import {
  active,
  admit,
  blank,
  book,
  change,
  checkout,
  clock,
  hotels,
  init,
  order,
  seed,
  storeId,
} from "./model";
import { sanitizeCSVValue } from "./naamoq/csv";
const day = "2026-12-24",
  now = { day, time: "11:00" },
  guest = { ...blank, name: "नमुना" };
it("uses Nepal business day even on a foreign desk", () => {
  expect(clock(new Date("2026-12-23T18:15:00Z"))).toEqual({
    day,
    time: "00:00",
  });
});
it("prevents overlapping bookings, allows adjacent nights and rejects unclean rooms", () => {
  const h = seed(day);
  expect(() => book(h, "202", [guest], day, "2026-12-27", true, now)).toThrow(
    "conflict",
  );
  book(h, "202", [guest], "2026-12-28", "2026-12-29", true, now);
  expect(() => book(h, "104", [guest], day, "2026-12-26", false, now)).toThrow(
    "conflict",
  );
});
it("admits only current reservations and numbers register rows", () => {
  const h = seed(day);
  expect(() =>
    admit(h, h.stays.find((s) => s.room === "202")!.id, now),
  ).toThrow("invalid");
  admit(h, h.stays.find((s) => s.room === "204")!.id, now);
  expect(active(h, "204")!.people[0].sn).toBe(7);
});
it("charges the stay once and releases room to housekeeping", () => {
  const h = seed(day);
  book(h, "102", [guest, guest], day, "2026-12-25", false, now);
  const s = active(h, "102")!;
  order(h, s.id, { tea: 2 });
  checkout(h, "102", "cash", day);
  expect(s.paid).toBe(1940);
  expect(h.rooms[1].dirty).toBe(true);
  expect(h.stock[1].stockLeft).toBe(18);
  expect(() => order(h, s.id, { tea: 1 })).toThrow("conflict");
});
it("quotes csv and guards formulas", () => {
  expect(sanitizeCSVValue("=1+1")).toBe('"\'=1+1"');
  expect(sanitizeCSVValue('नाम, "A"')).toBe('"नाम, ""A"""');
});
it("rejects stale tabs and rolls back an entire ticket on insufficient stock", async () => {
  await init();
  const h = (await hotels.get(storeId))!;
  const writes = await Promise.allSettled(
    [1, 2].map(() =>
      change(h.version, (a) => {
        a.rooms[0].rate++;
      }),
    ),
  );
  expect(writes.filter((w) => w.status === "fulfilled")).toHaveLength(1);
  await expect(
    change(h.version + 1, (a) => order(a, h.stays[0].id, { tea: 1, momo: 21 })),
  ).rejects.toThrow("stockError");
  const result = (await hotels.get(storeId))!;
  expect(result.stock[1].stockLeft).toBe(20);
  expect(result.stays[0].charges).toHaveLength(0);
});
import { deposit, received, revise, cancel, shift, nextTicket } from "./model";
it("keeps a deposit when a booking arrives, then records only the remainder", () => {
  const h = seed(day),
    s = h.stays.find((v) => v.room === "204")!;
  deposit(h, s.id, 900, "QR", now);
  admit(h, s.id, now);
  expect(received(active(h, "204")!)).toBe(900);
  checkout(h, "204", "cash", "2026-12-25");
  expect(shift(h, day)[2].total).toBe(900);
  expect(shift(h, "2026-12-25")[0].total).toBe(900);
});
it("preserves original rate on transfer, blocks overlapping extensions and cleans the old room", () => {
  const h = seed(day),
    s = active(h, "101")!;
  expect(() => revise(h, s.id, "202", s.start, "2026-12-29", now)).toThrow(
    "conflict",
  );
  revise(h, s.id, "102", s.start, "2026-12-28", now);
  expect(h.rooms[0].dirty).toBe(true);
  checkout(h, "102", "cash", day);
  expect(s.paid).toBe(3200);
});
it("refunds a cancelled booking once in the original tender", () => {
  const h = seed(day),
    s = h.stays.find((v) => v.room === "204")!;
  deposit(h, s.id, 1000, "card", now);
  cancel(h, s.id, { ...now, day: "2026-12-25" });
  expect(shift(h, "2026-12-25")[1].net).toBe(-1000);
  expect(() => cancel(h, s.id, now)).toThrow();
});
it("records a refund on early departure and disallows excess prepayment", () => {
  const h = seed(day),
    s = active(h, "101")!;
  expect(() => deposit(h, s.id, 99999, "QR", now)).toThrow();
  deposit(h, s.id, 8000, "cash", now);
  checkout(h, "101", "cash", day);
  expect(s.payments?.at(-1)?.amount).toBe(-4800);
  expect(shift(h, day)[0].net).toBe(3200);
});
it("tracks preparation without double charging or consuming more stock", () => {
  const h = seed(day),
    s = active(h, "101")!;
  order(h, s.id, { momo: 2, tea: 1 });
  nextTicket(h, 1);
  nextTicket(h, 1);
  expect(() => nextTicket(h, 1)).toThrow();
  expect(h.stock[0].stockLeft).toBe(18);
  expect(s.charges.length).toBe(2);
});
import { parseProducts, unique, insert } from "./products";
it("reads Naamoq exports with Unicode, escaped quotes, multiline fields and duplicates", () => {
  const file =
    '\ufeffid,sku,name,finalPrice,stockLeft,details\r\n1,CT,"चिया, ""special""",90,20,"hot\nonly"\r\n2,ct,duplicate,90,1,';
  const h = seed(day),
    items = unique(h.stock, parseProducts(file));
  expect(items.length).toBe(1);
  expect(items[0].name).toBe('चिया, "special"');
  insert(h, items);
  expect(unique(h.stock, items)).toHaveLength(0);
  const s = active(h, "101")!;
  order(h, s.id, { "naamoq:1": 2 });
  expect(h.stock.at(-1)!.stockLeft).toBe(18);
  expect(s.charges[0].price).toBe(90);
  expect(() => parseProducts(file.replace("90,20", "90,-1"))).toThrow();
});
import { period } from "./model";
it("counts individual overnight guests and room nights once across a report boundary", () => {
  const h = seed(day);
  h.stays = [];
  book(
    h,
    "101",
    [guest, { ...guest, foreign: true }],
    day,
    "2026-12-27",
    false,
    now,
  );
  checkout(h, "101", "cash", "2026-12-26");
  book(h, "102", [guest], day, "2026-12-25", false, now);
  checkout(h, "102", "cash", day);
  const a = period(h, day, day, "2026-12-26")!;
  expect(a.roomNights).toBe(1);
  expect(a.rows[0]).toEqual({
    group: "domestic",
    arrivals: 2,
    departures: 1,
    nights: 1,
  });
  expect(a.rows[1].nights).toBe(1);
  expect(
    period(h, "2026-12-25", "2026-12-26", "2026-12-26")!.rows[1].departures,
  ).toBe(1);
});
import { amendGuests, extra, reviewGuest, readyRoom } from "./model";
it("numbers late companions when they arrive and counts their own guest nights", () => {
  const h = seed(day);
  h.stays = [];
  book(h, "102", [guest], day, "2026-12-27", false, now);
  const s = h.stays[0];
  amendGuests(
    h,
    s.id,
    [...s.people, { ...guest, foreign: true, nation: "Other" }],
    "companion",
    { day: "2026-12-25", time: "13:00" },
  );
  expect(s.people[1].joined).toBe("2026-12-25");
  expect(s.people[1].sn).toBe(s.people[0].sn! + 1);
  expect(period(h, day, "2026-12-26", "2026-12-26")!.rows[1].nights).toBe(1);
  expect(() => amendGuests(h, s.id, [guest], "drop row")).toThrow();
  reviewGuest(h, s.id, s.people[1].sn!, "arrival");
  expect(s.people[1].arrival).toBeTruthy();
  amendGuests(h, s.id, [s.people[0], { ...s.people[1], doc: "new" }], "new ID");
  expect(s.people[1].arrival).toBeUndefined();
});
it("uses the agreed rate, services, food and advances in final settlement", () => {
  const h = seed(day),
    s = active(h, "101")!;
  deposit(h, s.id, 800, "cash", now);
  extra(h, s.id, "Laundry", 250, now);
  order(h, s.id, { tea: 2 });
  expect(() => extra(h, s.id, "", 1, now)).toThrow();
  checkout(h, "101", "card", day);
  expect(s.paid).toBe(3590);
  expect(s.payments?.at(-1)?.amount).toBe(2790);
  expect(() => extra(h, s.id, "Late", 300, now)).toThrow();
  readyRoom(h, "101");
  expect(h.rooms[0].dirty).toBe(false);
});
