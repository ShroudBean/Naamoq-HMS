import {printDesk} from "./staffDesk"
import { Records } from "./mobile";
import { useState, type ReactNode } from "react";
import {
  Printer,
  Plus,
  Check,
  CalendarDays,
} from "lucide-react";
import {
  type Hotel,
  type Stay,
  offset,
  balance,
  deposit,
  received,
  revise,
  nights,
  shift,
  payments,
  nextTicket,
} from "./model";
export type Tools = {
  h: Hotel;
  day: string;
  t: (s: string) => string;
  d: (v: string | number) => string;
  money: (n: number) => string;
  save: (fn: (a: Hotel) => void, after?: () => void) => Promise<void>;
  busy: boolean;
};
export function Method({ t }: { t: Tools["t"] }) {
  return (
    <label>
      {t("method")}
      <select name="method">
        <option value="cash">{t("cash")}</option>
        <option value="card">{t("card")}</option>
        <option>QR</option>
      </select>
    </label>
  );
}
function Rows({ cols, rows }: { cols: string[]; rows: ReactNode[][] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {cols.map((x, i) => (
              <th key={i}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Account({
  h,
  t,
  s,
  save,
  money,
  day,
  d,
  busy,
  moved,
}: Tools & { s: Stay; moved: (room: string) => void }) {
  const r = h.rooms.find((v) => v.no === s.room)!,
    rate = s.rate ?? r.rate,
    total = balance(r, s, s.end),
    net = total - received(s);
  const [no,N]=useState(s.room),[start,A]=useState(s.start),[end,Z]=useState(s.end)
  const [paper,setPaper]=useState("A4")
  const dirty=no!==s.room||start!==s.start||end!==s.end
  const live=s.status==="in"
  const hotel={...h.brand,name:h.property,...s.issuer,logo:h.brand?.logo,qr:s.status==="out"?undefined:h.brand?.qr}
  const availability=(num:string)=>{
    const dest=h.rooms.find(x=>x.no===num)
    if(live&&num!==s.room&&dest?.dirty)return "cleaning"
    const other=h.stays.find(v=>v.room===num&&v.id!==s.id&&["held","in"].includes(v.status)&&
      ((live&&v.status==="in")||(v.start<end&&v.end>(live?day:start))))
    return other?(other.status==="in"?"occupied":"reserved"):""
  }
  const blocked=availability(no)
  return (
    <div className="folio">
      <div className="billHead">
        {hotel.logo&&<img src={hotel.logo} alt={t("brandLogo")}/>}
        <div><h2>{hotel.name}</h2>
        {hotel.address&&<small>{hotel.address}</small>}
        {hotel.phone&&<small>{hotel.phone}</small>}
        {hotel.pan&&<small>PAN · {hotel.pan}</small>}</div>
        <button type="button" disabled={dirty} onClick={()=>printDesk("bill",h.version,paper)}><Printer/>{t("print")}</button>
      </div>
      <label className="paperSize">{t("billPaper")}<select value={paper} onChange={e=>setPaper(e.currentTarget.value)}>
        <option value="A4">A4</option><option value="80">80 mm</option>
      </select></label>
      <div className="billRef">{t(s.status==="out"?"statement":"folio")} · {t("room")} {d(s.room)} · #{s.id.slice(0,8).toUpperCase()}</div>
      <p>{s.people.map(g=>g.name).join(", ")} · {d(s.start)} {d(s.time)} → {d(s.end)} {d(s.leftTime??"")} AD</p>
      {["held","in"].includes(s.status)&&
        <form id="moveStay" className="moveStay" data-dirty={dirty} onSubmit={e=>{
          e.preventDefault()
          if(!dirty||blocked||busy)return
          void save(a=>revise(a,s.id,no,start,end),()=>moved(no))
        }}>
          <h2>{t("move")}</h2>
          <div className="inputs">
            <label>{t("room")}
              <select name="no" value={no} onChange={e=>N(e.target.value)}>
                {h.rooms.map(v=>{
                  const issue=availability(v.no)
                  return <option key={v.no} value={v.no} disabled={!!issue&&v.no!==s.room}>
                    {d(v.no)}{issue?" · "+t(issue):""}
                  </option>
                })}
              </select>
            </label>
            <label>{t("arrival")}<input type="date" name="start" readOnly={live} min={!live?day:undefined} required value={start} onChange={e=>A(e.target.value)}/></label>
            <label>{t("departure")}<input type="date" name="end" required value={end} min={offset(start>day?start:day,1)} onChange={e=>Z(e.target.value)}/></label>
          </div>
          <small>{t("keepRate")} · {money(rate)}</small>
          {blocked&&<p role="alert">{t("room")} {d(no)} · {t(blocked)}</p>}
          <button className="primary" disabled={busy||!dirty||!!blocked}>{t("confirm")}</button>
        </form>}
      <div className="chargesHeader">{t("itemized")}</div>
      <Rows
        cols={["item", "units", "amount"].map(t)}
        rows={[
          [
            t("nights") + " × " + money(rate),
            d(nights(s.start, s.end)),
            money(rate * nights(s.start, s.end)),
          ],
          ...s.charges.map((c) => [
            t(c.item),
            d(c.qty),
            money(c.price * c.qty),
          ]),
          ...(s.extras ?? []).map((x) => [x.description, 1, money(x.amount)]),
          [t("amount"), "", money(total)],
          ...(s.payments ?? []).map((p) => [
            d(p.day + " " + p.time),
            t(p.method),
            money(p.amount),
          ]),
          [t("paid"), "", money(received(s))],
          [t(net < 0 ? "refund" : "dueNow"), "", <b>{money(Math.abs(net))}</b>],
        ]}
      />

      <div className="receiptEnd">
        {hotel.qr&&<div><img className="billQR" src={hotel.qr} alt={t("paymentQR")}/><small>{t("paymentQR")}</small></div>}
        {s.receiptSign&&<div><img className="ink" alt={t("recipient")} src={s.receiptSign}/><small>{t("recipient")}</small></div>}
      </div>
      {hotel.footer&&<p>{hotel.footer}</p>}
      <p>{t("draft")}</p>
      <div className="privateAccount">
        <h2>{t("guestInfo")}</h2>
        {s.people.map((g,i)=><details key={i}>
          <summary>{g.name} · {g.nation}</summary>
          {["address","age","relation","origin"].map(k=><div className="line" key={k}><span>{t(k)}</span><b>{g[k as keyof typeof g]||"—"}</b></div>)}
          <small>{g.notes}</small>
        </details>)}
      </div>
      {s.moves?.map((m, i) => (
        <small key={i}>
          {d(m.at)} · {d(m.from)} → {d(m.to)}
        </small>
      ))}
      {["in","held"].includes(s.status)&&<>
          {net > 0 && (
            <form
              className="actions depositForm"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                save((a) =>
                  deposit(
                    a,
                    s.id,
                    Number(f.get("amount")),
                    String(f.get("method")),
                  ),
                );
              }}
            >
              <label>
                {t("deposit")}
                <input name="amount" type="number" min="1" max={net} required />
              </label>
              <Method t={t} />
              <button disabled={busy||dirty} className="primary">
                {t("save")}
              </button>
            </form>
          )}
      </>}
    </div>
  )
}
export function Kitchen({ h, t, d, save, busy }: Tools) {
  return (
    <div className="board">
      {(["queued", "cooking", "served"] as const).map((stage) => {
        const list = (h.tickets || []).filter((x) => x.stage === stage);
        return (
          <div key={stage}>
            <div className="title">
              <h2>{t(stage)}</h2>
              <b>{d(list.length)}</b>
            </div>
            {list
              .slice()
              .reverse()
              .map((v) => {
                const s = h.stays.find((s) => s.id === v.stay)!;
                return (
                  <article key={v.id} className="pad">
                    <div className="title">
                      <b>
                        #{d(v.id)} · {t("room")} {d(s.room)}
                      </b>
                      <small>{d(v.created)}</small>
                    </div>
                    {s.status === "out" && <p>{t("closed")}</p>}
                    {v.items.map((x) => (
                      <div className="line" key={x.item}>
                        {h.stock.find((p) => p.id === x.item)?.name ??
                          t(x.item)}
                        <b>× {d(x.qty)}</b>
                      </div>
                    ))}
                    {stage !== "served" && (
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() => save((a) => nextTicket(a, v.id))}
                      >
                        <Check />
                        {t(stage === "queued" ? "cook" : "serve")}
                      </button>
                    )}
                  </article>
                );
              })}
          </div>
        );
      })}
    </div>
  );
}
export function Housekeeping({ h, t, d, save, busy }: Tools) {
  const rooms = h.rooms.filter((r) => r.dirty);
  return (
    <>
      <div className="title">
        <p>
          {d(rooms.length)} · {t("cleaning")}
        </p>
        <button onClick={() => printDesk("tasks",h.version)}>
          <Printer />
          {t("print")}
        </button>
      </div>
      <div className="grid taskList">
        {rooms.map((r) => {
          const job = h.jobs?.["room-" + r.no];
          return (
            <article key={r.no} className="pad">
              <h2>
                {t("room")} {d(r.no)}
              </h2>
              <p>{t(r.type)}</p>
              <form
                key={JSON.stringify(job)}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  save((a) => {
                    (a.jobs ??= {})["room-" + r.no] = {
                      staff: String(f.get("staff")),
                      note: String(f.get("note")),
                    };
                  });
                }}
              >
                <label>
                  {t("staff")}
                  <input
                    name="staff"
                    maxLength={60}
                    defaultValue={job?.staff}
                  />
                </label>
                <label>
                  {t("note")}
                  <input name="note" maxLength={160} defaultValue={job?.note} />
                </label>
                <div className="stack">
                  <button disabled={busy}>{t("save")}</button>
                  <button
                    disabled={busy}
                    className="primary"
                    type="button"
                    onClick={() =>
                      save((a) => {
                        a.rooms.find((v) => v.no === r.no)!.dirty = false;
                        delete a.jobs?.["room-" + r.no];
                      })
                    }
                  >
                    <Check />
                    {t("ready")}
                  </button>
                </div>
              </form>
            </article>
          );
        })}
      </div>
      {!rooms.length && <p>{t("empty")}</p>}
    </>
  );
}
export function Cashier({ h, day, t, d, money, save, busy }: Tools) {
  const [date, set] = useState(day),
    [opening, O] = useState(""),
    [count, C] = useState("");
  const summary = shift(h, date),
    items = payments(h).filter((p) => p.day === date),
    costs = (h.expenses ?? []).filter((p) => p.day === date);
  const total = summary.reduce((n, p) => n + p.net, 0);
  return (
    <div className="cashier">
      <div className="title">
        <input
          aria-label={t("date")}
          type="date"
          value={date}
          max={day}
          onChange={(e) => {
            set(e.target.value || day);
            C("");
            O("");
          }}
        />
        <b>
          {h.property} · {t("net")} {money(total)}
        </b>
        <button onClick={() => printDesk("cash",h.version)}>
          <Printer />
          {t("print")}
        </button>
      </div>
      <p>{t("draft")}</p>
      <article>
        <Records kind="cash"
          heads={["method", "paid", "costs", "net"].map(t)}
          rows={summary.map((p) => [
            t(p.method),
            money(p.total),
            money(p.expense),
            money(p.net),
          ])}
        />
      </article>
      <article className="pad actions">
        <label>
          {t("opening")}
          <input
            type="number"
            min="0"
            placeholder="0"
            value={opening}
            onChange={(e) => O(e.target.value)}
          />
        </label>
        <label>
          {t("counted")}
          <input
            type="number"
            min="0"
            value={count}
            onChange={(e) => C(e.target.value)}
          />
        </label>
        <b>
          {t("variance")}{" "}
          {count ? money(+count - (+opening + summary[0].net)) : "—"}
        </b>
      </article>
      <h2>{t("paid")}</h2>
      <article>
        <Records kind="cash"
          heads={["room", "time", "method", "amount"].map(t)}
          rows={items.map((p) => [
            d(p.room),
            d(p.time),
            t(p.method),
            money(p.amount),
          ])}
        />
      </article>
      <h2>{t("costs")}</h2>
      <article>
        {date === day && (
          <form
            className="actions pad"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                f = new FormData(form),
                note = String(f.get("note")).trim(),
                amount = Number(f.get("amount"));
              save(
                (a) => {
                  if (!note || !Number.isSafeInteger(amount) || amount <= 0)
                    throw Error("invalid");
                  (a.expenses ??= []).push({
                    day,
                    amount,
                    method: String(f.get("method")),
                    note,
                  });
                },
                () => form.reset(),
              );
            }}
          >
            <label>
              {t("note")}
              <input name="note" maxLength={90} required />
            </label>
            <label>
              {t("amount")}
              <input
                name="amount"
                type="number"
                required
                min="1"
                max="99999999"
              />
            </label>
            <Method t={t} />
            <button disabled={busy} className="primary">
              {t("expense")}
            </button>
          </form>
        )}
        <Records kind="cash"
          heads={["note", "method", "amount"].map(t)}
          rows={costs.map((p) => [p.note, t(p.method), money(p.amount)])}
        />
      </article>
    </div>
  );
}
