import {usePhone} from "./mobile"
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BedDouble,
  Eye,
  EyeOff,
  NotebookPen,
  ReceiptText,
  Utensils,
  Users,
  CalendarDays,
  Clock,
  ArrowRight,
  Plus,
  ChevronRight,
  ChevronDown,
  List,
} from "lucide-react";
import { balance, nights, received, type Stay, type Room } from "./model";
import type { Tools } from "./operations";
type Props = Tools & {
  sync?: string;
  lang: number;
  room: Room;
  s: Stay;
  back: () => void;
  edit: () => void;
  account: () => void;
  food: () => void;
  checkout: () => void;
  charge: () => void;
  admit: () => void;
};
export function RoomView({
  s,
  room,
  t,
  d,
  h,
  money,
  day,
  back,
  edit,
  account,
  food,
  checkout,
  charge,
  admit,
  busy,
  sync,
  lang,
}: Props) {
  const mobile = usePhone();
  const [show, reveal] = useState(false);
  useEffect(() => {
    if (!show) return;
    const hide = () => reveal(false);
    const timer = setTimeout(hide, 30000);
    window.addEventListener("blur", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("blur", hide);
    };
  }, [show]);
  const active = s.status === "in",
    closed = s.status === "out",
    live = active ? day : s.end;
  const rate = s.rate ?? room.rate,
    paid = received(s),
    total = balance(room, s, live),
    due = total - paid;
  const tickets = h.tickets?.filter((v) => v.stay === s.id) ?? [];
  const projected = balance(room, s, s.end);
  const line = (k: string, v: string) => (
    <div className="line">
      <span>{k}</span>
      <b>{v}</b>
    </div>
  );
  const period = (
          <article className="periodRow">
            <div>
              <small>
                <CalendarDays />
                {t("arrival")}
              </small>
              <b>{d(s.start)}</b>
              {s.time && (
                <small>
                  <Clock />
                  {d(s.time)}
                </small>
              )}
            </div>
            <ArrowRight />
            <div>
              <small>
                <CalendarDays />
                {t("departure")}
              </small>
              <b>{d(s.end)}</b>
              <small>{closed ? d(s.leftTime || "—") : t("planned")}</small>
            </div>
            <div>
              <small>{t("nights")}</small>
              <b>{d(nights(s.start, s.end))}</b>
            </div>
          </article>
  );
  const guests = (
    <>
          <div className="title">
            <h2>
              <Users />
              {t("occupants")} · {d(s.people.length)}
            </h2>
            {!closed && (
              <button onClick={edit}>
                <NotebookPen />
                {t("editPeople")}
              </button>
            )}
          </div>
          <button
            className="privacy"
            aria-pressed={show}
            onClick={() => reveal(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
            {t(show ? "mask" : "reveal")}
          </button>
          {s.people.map((g, i) => (
            <article className="guestBox" key={g.sn ?? i}>
              <div className="identity">
                <span>{Array.from(g.name.trim())[0]}</span>
                <div>
                  <h3>{g.name}</h3>
                  <small>
                    {t(g.foreign ? "foreign" : "domestic")} ·{" "}
                    {d(g.joined ?? s.start)} {d(g.joinedTime ?? s.time)}
                  </small>
                </div>
                <small>{g.sn ? "#" + d(g.sn) : ""}</small>
              </div>
              <dl>
                {(
                  [
                    "phone",
                    "doc",
                    "age",
                    "nation",
                    "address",
                    "origin",
                    "relation",
                  ] as const
                ).map((k) => (
                  <div key={k}>
                    <dt>{t(k)}</dt>
                    <dd>
                      {!g[k]
                        ? "—"
                        : !show && (k === "phone" || k === "doc")
                          ? "••••••"
                          : g[k]}
                    </dd>
                  </div>
                ))}
                {g.foreign && (
                  <div>
                    <dt>{t("review")}</dt>
                    <dd>{t(g.arrival ? "reviewed" : "pending")}</dd>
                  </div>
                )}
              </dl>
              {g.signature&&<div className="signatureStored"><small>{t("sign")} ✓</small>{show&&<img className="ink" src={g.signature} alt={t("sign")}/>}</div>}
              {g.notes && (
                <div className="guestNotes">
                  <b>{t("notes")}</b>
                  <div>{g.notes}</div>
                </div>
              )}
            </article>
          ))}
    </>
  );
  const activity = (
s.moves?.length || s.updates?.length || tickets.length ? (
            <article className="pad">
              <h2>{t("events")}</h2>
              {[
                ...(s.moves ?? []).map((m) => ({
                  at: m.at,
                  label: m.from + " → " + m.to,
                })),
                ...(s.updates ?? []).map((u) => ({
                  at: u.at,
                  label: u.reason,
                })),
                ...tickets.map((v) => ({
                  at: v.created,
                  label:
                    "#" +
                    v.id +
                    " · " +
                    t(v.stage) +
                    " · " +
                    v.items.map((x) => t(x.item) + " × " + x.qty).join(", "),
                })),
              ]
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((v, i) => (
                  <div className="event" key={i}>
                    <small>{d(v.at)}</small>
                    {v.label}
                  </div>
                ))}
            </article>
          ) : null
  );
  const bill = (
    <>
          {active && (
            <small>
              {d(day)} · {d(nights(s.start, day))}{" "}
              {t(nights(s.start, day) === 1 ? "night" : "nights")}
            </small>
          )}
          <hr />
          {line(
            t("room") + " · " + d(nights(s.start, live)) + " × " + money(rate),
            money(rate * nights(s.start, live)),
          )}
          {s.charges.map((c, i) => (
            <div key={i}>
              {line(
                t(c.item) + " · " + d(c.qty) + " × " + money(c.price),
                money(c.qty * c.price),
              )}
            </div>
          ))}
          {s.extras?.map((c, i) => (
            <div key={i}>
              {line(c.description, money(c.amount))}
              <small>{d(c.at)}</small>
            </div>
          ))}
          <hr />
          {line(t("amount"), money(total))}
          {s.payments?.map((p, i) => (
            <div key={i}>
              {line(
                t(p.method) + " · " + d(p.day + " " + p.time),
                money(p.amount),
              )}
            </div>
          ))}
          {line(t("paid"), money(paid))}
          {active && (
            <div className="forecast">
              {line(t("plannedTotal"), money(projected))}
              {line(t("plannedDue"), money(projected - paid))}
            </div>
          )}
    </>
  );
  if (mobile) {
    const duration = nights(s.start, s.end);
    const differentYears = s.start.slice(0,4) !== s.end.slice(0,4);
    const shortDate = (iso:string) => {
      const date = new Date(iso+"T00:00:00Z")
      return d(date.toLocaleDateString(lang===1?"ne-NP":"en-GB", {
        timeZone:"UTC", day:"numeric",month:"short",year:differentYears?"numeric":undefined,
      }))
    }
    const names = s.people.length > 2 ? s.people[0].name + " +" + d(s.people.length - 1) : s.people.map(g=>g.name).join(", ");
    const first = Array.from(s.people[0]?.name.trim()||"")[0];
    const hasNotes = s.people.some(g=>g.notes?.trim());
    return (
      <div className="stay pocket" id="detail">
        <div className="roomBar">
          <button aria-label={t("rooms")} onClick={back}><ArrowLeft /></button>
          <h1>{t("room")} {d(room.no)}</h1>
          <span className={"badge "+(active?"occupied":closed?"available":"reserved")}>
            <i />{t(active?"occupied":closed?"closed":"reserved")}
          </span>
        </div>
        {sync && sync!=="live" && <span className={"sync "+sync} aria-live="polite">{t(sync)}</span>}
        <div className="roomSheet">
          <details className="peopleSheet" onToggle={e=>{if(!e.currentTarget.open)reveal(false)}}>
            <summary>
              <span className="initial">{first}</span>
              <span className="lead"><b>{names}</b>
                <small>{t("guestInfo")}{hasNotes && " · "+t("hasNotes")}</small>
              </span>
              <ChevronDown/>
            </summary>
            {guests}
          </details>
          <details className="datesSheet">
            <summary>
              <CalendarDays/>
              <span>{shortDate(s.start)} – {shortDate(s.end)} · {d(duration)} {t(duration===1?"night":"nights")}</span>
              <ChevronDown/>
            </summary>
            <p>{t(room.type)} · {money(rate)} / {t("night")}</p>
            {period}
          </details>
        </div>
        {active&&<article className="chargePeek">
          <div><span>{t("room")} · {d(nights(s.start,day))} × {money(rate)}</span><b>{money(rate*nights(s.start,day))}</b></div>
          {s.charges.map((c,i)=><div key={i}><span>{t(c.item)} × {d(c.qty)}</span><b>{money(c.price*c.qty)}</b></div>)}
          {s.extras?.map((c,i)=><div key={"x"+i}><span>{c.description}</span><b>{money(c.amount)}</b></div>)}
          {paid>0&&<div><span>{t("paid")}</span><b>− {money(paid)}</b></div>}
        </article>}
        <div className="roomSheet choices">
          <button onClick={account}><ReceiptText/>{t("folio")}<ChevronRight/></button>
          {active && <>
            <button onClick={food}><Utensils/>{t("add")}<ChevronRight/></button>
            <button onClick={charge}><Plus/>{t("extra")}<ChevronRight/></button>
          </>}
          <details className="billSheet">
            <summary><List/><span>{t("itemized")}</span><ChevronDown/></summary>
            <div className="billBody">{bill}<p>{t("draft")}</p></div>
          </details>
          {activity && <details>
            <summary><Clock/><span>{t("events")}</span><ChevronDown/></summary>
            {activity}
          </details>}
        </div>
        <div className="roomPay">
          <div>
            <small>{t(due<0?"refund":active?"todayBalance":closed?"dueNow":"plannedDue")}</small>
            <strong>{money(Math.abs(due))}</strong>
          </div>
          {active&&<button className="primary" disabled={busy} onClick={checkout}>{t("checkout")}<ChevronRight/></button>}
          {s.status==="held"&&<button className="primary" disabled={busy||day<s.start||day>=s.end||room.dirty} onClick={admit}>{t("checkin")}</button>}
        </div>
      </div>
    )
  }
  return (
    <div className="stay" id="detail">
      <div className="title">
        <button className="return" onClick={back}>
          <ArrowLeft />
          {t("rooms")}
        </button>
        <span
          className={
            "badge " + (active ? "occupied" : closed ? "available" : "reserved")
          }
        >
          <i />
          {t(active ? "occupied" : closed ? "closed" : "reserved")}
        </span>
      </div>
      <div className="stayHead">
        <div className="roomIcon">
          <BedDouble />
        </div>
        <div>
          <h1>
            {t("room")} {d(room.no)}
          </h1>
          <small>
            {t(room.type)} · {money(rate)} / {t("night")}
          </small>
        </div>
        <button onClick={account}>
          <ReceiptText />
          {t("folio")}
        </button>
      </div>
      <div className="stayGrid">
        <div className="stayLeft">
          {period}
          {guests}
          {activity}
        </div>
        <article className="checkoutCard pad">
          <small>
            {t(
              due < 0
                ? "refund"
                : active
                  ? "dueToday"
                  : closed
                    ? "dueNow"
                    : "plannedDue",
            )}
          </small>
          <strong>{money(Math.abs(due))}</strong>
          {bill}
          {active && (
            <div className="stack">
              <button onClick={food}>
                <Utensils />
                {t("add")}
              </button>
              <button onClick={charge}>
                <Plus />
                {t("extra")}
              </button>
              <button className="primary" onClick={checkout}>
                {t("checkout")}
                <ChevronRight />
              </button>
            </div>
          )}
          {s.status === "held" && (
            <button
              className="primary"
              disabled={busy || day < s.start || day >= s.end || room.dirty}
              onClick={admit}
            >
              {t("checkin")}
            </button>
          )}
          <p>{t("draft")}</p>
        </article>
      </div>
    </div>
  );
}
