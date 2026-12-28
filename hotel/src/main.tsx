import {printDesk,authorize,cloud} from "./staffDesk"
import {CloudCopy,useCopy} from "./cloudCopy"
import {Signature,Profile} from "./HotelTools"
import {configureRoom} from "./domain"
import "./hotel.css"
import { Install } from "./Install"
import { RoomView } from "./RoomView";
import { extra, amendGuests, nights } from "./model";
import { Ellipsis } from "lucide-react";
import { PeriodReport, ForeignReview } from "./Reports";
import { Inventory } from "./Inventory";
import { Fragment, useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { useLiveQuery } from "dexie-react-hooks";
import {
  UsersRound,
  ChefHat,
  Wallet,
  ClipboardList,
  LayoutGrid,
  CalendarDays,
  BookOpen,
  Utensils,
  Boxes,
  ChartNoAxesCombined,
  Languages,
  Settings,
  Plus,
  Search,
  BedDouble,
  Printer,
  X,
  MountainSnow,
  RotateCcw,
  ChevronRight,
  Minus,
  Check,
  Hotel as Building,
} from "lucide-react";
import {
  hotels,
  storeId,
  init,
  seed,
  change,
  clock,
  offset,
  bs,
  state,
  active,
  due,
  meals,
  balance,
  blank,
  book,
  checkout,
  received,
  cancel,
  payments,
  admit,
  order,
  moveStock,
  menu,
  type Hotel,
  type Guest,
  type Stay,
} from "./model";
import { digits, translate, fields } from "./text";
import { sanitizeCSVValue } from "./naamoq/csv";
import {Planner,Overview,Finder} from "./Overview"
import {firstDay} from "./deskWeek"
import { Account, Cashier, Housekeeping, Kitchen } from "./operations";
import { type Remote, Admin, ServerApp, hosted } from "./server";
import "./style.css";
import "./rooms.css";import "./naamoq.css";
import "./pocket.css";
import "./clean.css";
import "./premium.css";
import { FrontDesk, deskDate } from "./FrontDesk"
import "./front-desk.css"
import {PhoneHeader,PhoneGroup,Records,Sheet,usePhone} from "./mobile";

const research=document.documentElement.dataset.rnd==="true"&&!hosted
const pages = {
  overview: LayoutGrid,
  bookings: CalendarDays,
  register: UsersRound,
  desk: BedDouble,
  food: Utensils,
  kitchen: ChefHat,
  tasks: ClipboardList,
  stock: Boxes,
  cashier: Wallet,
  reports: ChartNoAxesCombined,
  settings: Settings,
};
type Page = keyof typeof pages;
const navGroups: Partial<Record<Page,string>> = {
  overview:"navDesk", food:"navOperations", cashier:"navManagement"
}
const langNames = ["English", "नेपाली", "Roman Nepali"];
function App({ h, remote }: { h: Hotel; remote?: Remote }) {
  const phone=usePhone()
  const copyStatus=useCopy(h.version)
  const [selection,select]=useState(false)
  const [lang, L] = useState(
    Math.max(0, langNames.indexOf(localStorage.language)),
  );
  const products = new Map(h.stock.map((p) => [p.id, p]));
  const price = (id: string) => products.get(id)?.price ?? menu[id] ?? 0;
  const t = (key: string) =>
      products.get(key)?.name ??
      translate(lang)(
        research && key==="shortPilot" ? "rndBadge" : remote && ["practice", "warning"].includes(key) ? "pilot" : key,
      ),
    d = digits(lang),
    money = (n: number) =>
      (lang === 1 ? "रु " : "Rs. ") + d(n.toLocaleString("en-IN"));
  const [day, D] = useState(clock().day),
    [page, P] = useState<Page>("overview"),
    [filter, F] = useState("all"),
    [query, Q] = useState(""),
    [no, N] = useState("101");
  const [receiptInk,sign]=useState("")
  const [askClose,ask]=useState(false)
  const dialogRef=useRef<HTMLDialogElement>(null)
  function dismissEntry(){
    if(busy)return
    if(dialogRef.current?.querySelector('form[data-dirty="true"]')){ask(true);return}
    if(onDesk)E("")
    M("")
  }
  const [modal, M] = useState(""),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [version, V] = useState(h.version),
    [notice, T] = useState(false);
  const [people, G] = useState<Guest[]>([]),
    [start, A] = useState(day),
    [end, Z] = useState(offset(day, 1)),
    [cartStay, bindCart]=useState(""),[cart, C] = useState<Record<string, number>>({});
  const [from, U] = useState(""),
    [to, W] = useState(""),
    [reveal, R] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => D(clock().day), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => T(false), 2200);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    document.documentElement.lang = ["en", "ne", "ne-Latn"][lang];
  }, [lang]);
  useEffect(() => {
    if (!reveal) return;
    const hide = () => R(false);
    const timer = setTimeout(hide, 30000);
    window.addEventListener("blur", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("blur", hide);
    };
  }, [reveal]);
  const room = h.rooms.find((r) => r.no === no) ?? h.rooms[0],
    cur = active(h, no);
  const inHouse = h.stays.filter((s) => s.status === "in"),
    outs = h.stays.filter((s) => s.status === "out"),
    holds = h.stays.filter((s) => s.status === "held");
  const ready = h.rooms.find((r) => state(h, r, day) === "available");
  const match = (v: string) =>
    v.toLowerCase().includes(query.trim().toLowerCase());
  const listPosition=useRef(0)
  const [focus, focusRoom] = useState("");
  const [finding,find]=useState(false)
  const [weekFilter,choose]=useState("all")
  const [weekStart,begin]=useState("")
  const origin=useRef<Page>("desk")
  useEffect(()=>{
    function keys(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!document.querySelector("dialog[open]")&&!modal){
        e.preventDefault();find(true)
      }
    }
    window.addEventListener("keydown",keys)
    return ()=>window.removeEventListener("keydown",keys)
  },[modal])
  const [more, setMore] = useState(false);
  useEffect(()=>{if(!phone){setMore(false);select(false)}},[phone])
  const focused = h.stays.find((s) => s.id === focus && s.status !== "cancel");
  function view(s: Stay) {
    listPosition.current=window.scrollY;
    origin.current=page;
    R(false);
    select(false);
    P("desk");
    N(s.room);
    focusRoom(s.id);
    window.scrollTo(0, 0);
  }
  function go(p: Page) {
    if(p==="bookings"){begin("");choose("all")}
    select(false);
    setMore(false);
    focusRoom("");
    window.scrollTo(0, 0);
    if (p !== "desk") {
      closed("");
      remote?.dismiss();
    }
    P(p);
    E("");
    M("");
    R(false);
    Q("");
    F("all");
    C({});bindCart("");
    if (p === "food" && !cur && inHouse.length) N(inHouse[0].room);
  }
  const [checkoutRecord, setCheckoutRecord] = useState("")
  function snapshot(n:string){
    return JSON.stringify([active(h,n),h.rooms.find(x=>x.no===n),day])
  }
  function open(which: string, n = no) {
    E("");
    select(false);
    sign("");ask(false);
    setCheckoutRecord(which==="checkout"?snapshot(n):"")
    V(h.version);
    M(which);
    N(n);
    G([{ ...blank }]);
    A(day);
    Z(offset(day, 1));
  }
  async function save(fn: (a: Hotel) => void, after?: () => void) {
    if (busy) return;
    B(true);
    E("");
    try {
      if (remote) {
        if(modal==="checkout" && snapshot(no)!==checkoutRecord)throw Error("stale")
        await remote.commit(modal && modal!=="checkout" ? version : h.version, fn, modal || page);
      }
      else await change(modal ? version : h.version, fn);
      M("");
      T(true);
      after?.();
    } catch (e) {
      E(
        e instanceof Error &&
          [
            "disconnected","invalid",
            "conflict",
            "storageWarning","stockError",
            "stale",
            "duplicate",
            "tooMuch",
          ].includes(e.message)
          ? e.message
          : "failure",
      );
    } finally {
      B(false);
    }
  }
  const [account, setAccount] = useState("");
  const [lastClosed, closed] = useState("");
  const receipt =
    remote?.receipt ??
    h.stays.find((s) => s.id === lastClosed && s.status === "out");
  const target =
    h.stays.find((v) => v.id === account) ??
    (receipt?.id === account ? receipt : undefined);
  function manage(s: Stay) {
    setAccount(s.id);
    open("folio", s.room);
  }
  const tools = { h, t, d, money, busy, save, day };
  const search = (
    <label className="search">
      <Search size={16} />
      <input
        type="search"
        placeholder={t("search")}
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
    </label>
  );
  const PageIcon=pages[page]
  const line = (key: string, value: ReactNode) => (
    <div className="line">
      <span>{t(key)}</span>
      <b>{value}</b>
    </div>
  );
  const labels = fields.map(t);
  const register = h.stays
    .filter((s) => s.time)
    .flatMap((s) =>
      s.people
        .filter(
          (g) =>
            (!from || (g.joined ?? s.start) >= from) &&
            (!to || (g.joined ?? s.start) <= to) &&
            match(g.name + " " + s.room),
        )
        .map((g) => [
          String(g.sn),
          g.joined ?? s.start,
          g.name,
          g.address,
          g.age,
          g.joinedTime ?? s.time,
          g.nation,
          "1",
          g.relation,
          reveal ? g.phone : "•••",
          reveal ? g.doc : "•••",
          g.origin,
          s.status === "out" ? s.end : "",
          s.room,
          g.signature??"",
        ]),
    )
    .sort((a, b) => +a[0] - +b[0]);
  async function csv() {
    if(!await authorize("register",h.version))return
    const data = [labels, ...register.map(row=>row.map((x,i)=>i===14&&x?t("signed"):x))]
      .map((row) => row.map(sanitizeCSVValue).join(","))
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "register-" + day + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  const total = Object.entries(cart).reduce(
    (sum, [k, v]) => sum + price(k) * v,
    0,
  );
  const summary = (s: Stay, endDate: string) => (
    <>
      {line("guest", s.people.map((g) => g.name).join(", "))}
      {line("arrival", d(s.start))}
      {line("departure", d(endDate))}
      {line("rate", money(s.rate ?? room.rate))}
      {line("nights", d(nights(s.start, endDate)))}
      {line("meal", money(meals(s)))}
      {s.extras?.map((x, i) => (
        <div key={i}>{line(x.description, money(x.amount))}</div>
      ))}
      <hr />
      {line(
        s.status === "out" || modal === "checkout" ? "amount" : "estimate",
        money(balance(room, s, endDate)),
      )}
      {received(s) > 0 && (
        <>
          {line("paid", money(received(s)))}
          {line(
            balance(room, s, endDate) < received(s) ? "refund" : "dueNow",
            money(Math.abs(balance(room, s, endDate) - received(s))),
          )}
        </>
      )}
    </>
  );
  const onDesk = page==="desk" && !focused
  // The desk has its own compact navigation. Keep the existing access limits.
  const deskRoutes: Page[] = ["desk", "bookings", "register", "cashier", "kitchen", "settings"]
  const routes = Object.keys(pages) as Page[]
  const ordered = onDesk ? [...deskRoutes,...routes.filter(k=>!deskRoutes.includes(k))] : routes
  const visibleRoutes = remote?.desk
    ? ordered.filter(k=>["overview","desk","food","bookings"].includes(k))
    : ordered.slice(0,phone ? 4 : onDesk ? deskRoutes.length : ordered.length)
  const otherRoutes = ordered.slice(visibleRoutes.length)
  const connection = research?<>{copyStatus!=="localOnly"&&<button onClick={()=>go("settings")} className={"copyFlag "+copyStatus}>{t(copyStatus)}</button>}{phone&&<Install t={t}/>}</>:remote&&<span data-revision={h.version} className={"sync "+remote.sync} aria-live="polite">{t(remote.sync)}</span>
  const preferences = <>
          {(!onDesk||phone) && <span>
            <CalendarDays />
            {onDesk?deskDate(day,lang,d):<>{d(day)} <em> / </em> {d(bs(day))} BS</>}
          </span>}

          <label>
            <Languages /><span className="languageTitle">{t("languageLabel")}</span>
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => {
                L(+e.target.value);
                localStorage.language = langNames[+e.target.value];
              }}
            >
              {langNames.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          {remote && <button onClick={remote.logout}>{t("logout")}</button>}
  </>
  function roomAction(r:Hotel["rooms"][number]){
    const person=active(h,r.no)||due(h,r.no,day)
    if(person&&!r.dirty){view(person);return}
    go("desk"); N(r.no);if(phone)select(true)
    else if(window.innerWidth<1100)requestAnimationFrame(()=>document.getElementById("detail")?.scrollIntoView())
  }
  const panel={...tools,lang,limited:!!remote?.desk,manage:view}
  const planner=page==="bookings"&&<Planner {...panel} start={weekStart||firstDay(day)} set={begin} filter={weekFilter} choose={choose} reserve={(n,start)=>{
    open("reserve",n); A(start); Z(offset(start,1))
  }}/>
  const pageActions = page==="overview" ?
    <button className="primary toBookings" onClick={()=>go("bookings")}><CalendarDays/>{t("bookings")}</button> :
    <div className="actions">
      {page==="bookings" && <button onClick={()=>open("reserve",ready?.no||no)}><CalendarDays/>{t("reserve")}</button>}
    </div>
  return (
    <div className="app" data-page={page} data-front={onDesk||undefined}>
      <aside>
        <div className="logo">
          <span>
            <MountainSnow />
          </span>
          naamoq
        </div>
        <nav className={remote?.desk ? "limited" : ""}>
          {visibleRoutes
            .map((k) => {
              const Icon = pages[k];
              return (
                <Fragment key={k}>
                {!phone && !onDesk && navGroups[k] && <div className="navGroup">{t(navGroups[k]!)}</div>}
                <button data-route={k}
                  aria-current={page===k?"page":undefined}
                  className={page === k ? "chosen" : ""}
                  onClick={() => go(k)}
                >
                  <Icon />
                  {t(k==="register"?"guestNav":k)}
                </button>
                </Fragment>
              );
            })}
          {!remote?.desk && (phone || onDesk) && (
            <button
              className={"more"+(otherRoutes.includes(page)?" chosen":"")}
              aria-expanded={more}
              onClick={() => setMore(!more)}
            >
              <Ellipsis />
              {t("more")}
            </button>
          )}
          {onDesk && !phone && more && !remote?.desk && otherRoutes.map(k=>{
            const Icon=pages[k]
            return <button key={k} data-route={k} onClick={()=>go(k)}><Icon/>{t(k)}</button>
          })}
        </nav>
        {!phone && <div className="navFooter">
          {research && <Install t={t}/>}
          <small>{t(remote?"practice":"shortPilot")}</small>
        </div>}
      </aside>
      {phone && more && !remote?.desk && <Sheet title={t("more")} t={t} close={()=>setMore(false)}>
        <div className="sheetList">{otherRoutes.map(k=>{
          const Icon=pages[k]
          return <button key={k} data-route={k} aria-pressed={page===k} onClick={()=>go(k)}><Icon/>{t(k)}<ChevronRight/></button>
        })}</div>
      </Sheet>}
      <main>
        {finding&&<Finder {...tools} close={()=>find(false)} manage={view} openRoom={roomAction}/>}
        {phone ? <PhoneHeader t={t} title={h.property||"Naamoq"} status={<>{connection}<button className="findMobile" aria-label={t("deskLookup")} onClick={()=>find(true)}><Search/></button></>}>{preferences}</PhoneHeader>
        : <header className="deskHeader">
          <b><Building/>{h.property||"Naamoq"}</b>
          <button className="openSearch" onClick={()=>find(true)} aria-label={t("deskLookup")}><Search/><span>{t("deskLookup")}</span><kbd>Ctrl K</kbd></button>
          {connection}{preferences}
        </header>}
        <section>
          {remote?.warning}
            {research&&copyStatus==="diverged"&&<p role="alert">{t("resolveCopy")}</p>}
          {!cloud&&remote?.sync==="disconnected"&&<p role="alert">{t("offlineHelp")}</p>}
          {page === "desk" && focused ? (
            <>
              {err && !modal && <p role="alert">{t(err)}</p>}
              <RoomView
                lang={lang} sync={remote?.sync}
                key={focused.id}
                {...tools}
                s={focused}
                room={h.rooms.find((r) => r.no === focused.room)!}
                back={() => { focusRoom(""); P(origin.current); requestAnimationFrame(()=>window.scrollTo(0,listPosition.current)); }}
                edit={() => {
                  open("editPeople", focused.room);
                  G(focused.people.map((g) => ({ ...g })));
                  setAccount(focused.id);
                }}
                account={() => manage(focused)}
                checkout={() => open("checkout", focused.room)}
                food={() => {
                  N(focused.room);
                  go("food");
                }}
                charge={() => {
                  open("extra", focused.room);
                  setAccount(focused.id);
                }}
                admit={() => save((a) => admit(a, focused.id))}
              />
            </>
          ) : (
            <>
              {page!=="desk"&&<div className={"title pageTitle "+page+"Page"}>
                <h1><span className="titleGlyph"><PageIcon aria-hidden="true"/></span>{t(page)}</h1>
                {pageActions}
              </div>}
              <div className="mobileWarning">
                {remote ? t("pilot") : t("warning")}
              </div>
              {err && !modal && !onDesk && <p role="alert">{t(err)}</p>}
              {page==="overview"&&<Overview {...panel} openRoom={roomAction} show={key=>{
                if(key==="rooms"||key==="available"){go("desk");if(key==="available")F(key);return}
                go("bookings");choose(key)
                if(key==="reserved"){
                  const first=holds.filter(s=>s.start!==day).sort((a,b)=>a.start.localeCompare(b.start))[0]
                  if(first&&(first.start>=offset(day,6)||first.end<=offset(day,-1)))begin(first.start)
                }
              }}/>}
              {page === "desk" && (
                <>
                  {receipt && (
                    <div className="receiptBar">
                      <Check />
                      <b>
                        {t("room")} {d(receipt.room)} · {t("closed")} ·{" "}
                        {money(receipt.paid!)}
                      </b>
                      <button onClick={() => manage(receipt)}>
                        <Printer />
                        {t("statement")}
                      </button>
                      <button
                        aria-label={t("close")}
                        onClick={() => {
                          closed("");
                          remote?.dismiss();
                        }}
                      >
                        <X />
                      </button>
                    </div>
                  )}
                  <FrontDesk {...tools} lang={lang} phone={phone} selected={no} sheet={selection}
                    filter={filter} query={query} changeFilter={F} changeQuery={Q}
                    pick={n=>{N(n);E("");if(phone)select(true)}} close={()=>select(false)}
                    error={modal?"":err} clearError={()=>E("")}
                    open={open} view={view} manage={manage} food={()=>go("food")}/>
                </>
              )}
              {page === "cashier" && <Cashier {...tools} />}
              {page === "tasks" && <Housekeeping {...tools} />}
              {page === "kitchen" && <Kitchen {...tools} />}
              {planner}
              {page === "bookings" && (
                <article className="pendingReservations">
                  <h2>{t("pastHolds")}</h2>
                  {holds.length ? (
                    <Records kind="bookings"
                      heads={["room", "guest", "arrival", "departure", ""].map(
                        t,
                      )}
                      rows={holds.map((s) => [
                        d(s.room),
                        s.people[0].name,
                        d(s.start),
                        d(s.end),
                        <div className="actions">
                          <button onClick={() => view(s)}>
                            {t("roomDetails")}
                          </button>
                          <button
                            disabled={s.start > day || s.end <= day || busy}
                            onClick={() =>
                              save(
                                (a) => admit(a, s.id),
                                () => {
                                  N(s.room);
                                  go("desk");
                                },
                              )
                            }
                          >
                            {t("checkin")}
                          </button>
                          <button
                            onClick={() => {
                              if (
                                confirm(
                                  received(s)
                                    ? t("cancelMoney") +
                                        " " +
                                        money(received(s))
                                    : t("cancel") + "?",
                                )
                              )
                                save((a) => {
                                  cancel(a, s.id);
                                });
                            }}
                          >
                            {t("cancel")}
                          </button>
                        </div>,
                      ])}
                    />
                  ) : (
                    <p>{t("empty")}</p>
                  )}
                </article>
              )}
              {page === "register" && (
                <>
                  {phone && search}
                  <PhoneGroup title={t("registerTools")}>
                  <div className="actions tools">
                    {!phone && search}
                    <label>
                      {t("from")}
                      <input
                        type="date"
                        value={from}
                        onChange={(e) => U(e.target.value)}
                      />
                    </label>
                    <label>
                      {t("to")}
                      <input
                        type="date"
                        value={to}
                        onChange={(e) => W(e.target.value)}
                      />
                    </label>
                    <button onClick={() => R(!reveal)}>
                      {t(reveal ? "mask" : "reveal")}
                    </button>
                    <button onClick={csv}>CSV</button>
                    <button onClick={() => printDesk("registerPrint",h.version)}>
                      <Printer />
                      {t("print")}
                    </button>
                  </div>
                  <p>
                    {h.property || "Ilam Heights"} · AD · {t("draft")}
                  </p>
                  </PhoneGroup>
                  {phone && (from||to||reveal) && <p className="registerHint">{[from,to].filter(Boolean).join(" – ")} {reveal && <button onClick={()=>R(false)}>{t("mask")}</button>}</p>}
                  <article>
                    <Records kind="register" heads={labels} rows={register.map(row=>row.map((x,i)=>i===14&&x?(reveal?<img className="ink" src={x} alt={t("sign")}/>:t("signed")):x))} />
                    {!register.length && <p>{t("empty")}</p>}
                  </article>
                </>
              )}

              {page === "food" && (
                <div className="desk serviceDesk">
                  <div className="grid menu">
                    {h.stock.map((p) => (
                      <button
                        className="room"
                        key={p.id}
                        disabled={(cart[p.id] || 0) >= p.stockLeft || !cur}
                        onClick={() =>
                          {if(cur&&!total)bindCart(cur.id); C({ ...cart, [p.id]: (cart[p.id] || 0) + 1 })}
                        }
                      >
                        <h2>{t(p.id)}</h2>
                        <small>
                          {d(p.stockLeft)} {t("left")}
                        </small>
                        <div className="foot">
                          {money(price(p.id))}
                          <Plus />
                        </div>
                      </button>
                    ))}
                  </div>
                  <article className="pad">
                    {!phone&&<h2>{t("order")}</h2>}
                    {!inHouse.length ? <p>{t("needStay")}</p>:<label>
                      {t("room")}
                      <select value={no} onChange={(e) => {N(e.target.value);bindCart(inHouse.find(s=>s.room===e.target.value)?.id??"")}}>
                        {inHouse.map((s) => (
                          <option key={s.room} value={s.room}>
                            {d(s.room)} · {s.people[0].name}
                            {s.people.length > 1
                              ? " +" + d(s.people.length - 1)
                              : ""}
                          </option>
                        ))}
                      </select>
                    </label>}
                    {total>0&&cartStay!==cur?.id&&<div role="alert">{t("cartChanged")}<button onClick={()=>{C({});bindCart("")}}>{t("clear")}</button></div>}
                    {Object.entries(cart)
                      .filter(([, q]) => q)
                      .map(([k, q]) => (
                        <div className="line" key={k}>
                          <button
                            aria-label={"− " + t(k)}
                            onClick={() => C({ ...cart, [k]: q - 1 })}
                          >
                            <Minus />
                          </button>
                          {t(k)} × {d(q)}
                          <b>{money(price(k) * q)}</b>
                        </div>
                      ))}
                    {(!phone||total>0)&&<><hr />
                    {line("amount", money(total))}
                    <div className="stack">
                      <button
                        className="primary"
                        disabled={!total || !cur || busy||cartStay!==cur.id}
                        onClick={() =>
                          cur &&
                          save(
                            (a) => order(a, cur.id, cart),
                            () => go("desk"),
                          )
                        }
                      >
                        {t("post")}
                      </button>
                    </div></>}
                  </article>
                </div>
              )}
              {page === "stock" && <Inventory {...tools} />}
              {page === "stock" && (
                <article>
                  <Records kind="stock"
                    heads={["item", "price", "left", "sold", "receive"].map(t)}
                    rows={h.stock.map((p) => [
                      t(p.id),
                      money(price(p.id)),
                      d(p.stockLeft),
                      d(p.stockSold),
                      <form
                        className="actions"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget,
                            qty = Number(new FormData(form).get("qty"));
                          save(
                            (a) =>
                              moveStock(
                                a.stock.find((v) => v.id === p.id)!,
                                qty,
                                "receive",
                              ),
                            () => form.reset(),
                          );
                        }}
                      >
                        <input
                          aria-label={t("units")}
                          type="number"
                          name="qty"
                          min="1"
                          max="9999"
                          required
                          placeholder={t("units")}
                        />
                        <button disabled={busy}>
                          <Plus />
                          {t("receive")}
                        </button>
                      </form>,
                    ])}
                  />
                </article>
              )}
              {page==="settings"&&!remote&&<div className="setup">
                <h2>{t("practice")}</h2>
                <p>{t(research?"localDemo":"warning")}</p>
                <button disabled={busy} onClick={()=>{
                  if(confirm(t("resetAsk")))void save(a=>Object.assign(a,seed(day),{version:a.version}),()=>{go("desk");N("101");U("");W("")})
                }}><RotateCcw/>{t("reset")}</button>
              </div>}
              {page==="settings"&&research&&<CloudCopy status={copyStatus} t={t}/>}
              {page==="settings"&&<Profile {...tools}/>}
              {page === "settings" && remote && (
                <Admin version={h.version} t={t} />
              )}
              {page === "settings" && (
                <article className="pad setup roomSettings">
                  <h2>{t("rooms")}</h2>
                  <PhoneGroup title={t("newRoom")}>
                  {!phone&&<h2>{t("newRoom")}</h2>}
                  <form
                    className="actions"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget,
                        data = new FormData(form),
                        num = String(data.get("number")).trim().toUpperCase(),
                        rate = Number(data.get("rate")),
                        type = String(data.get("type"));
                      save(
                        (a) => {
                          if (
                            !num ||
                            a.rooms.some((r) => r.no === num) ||
                            !Number.isSafeInteger(rate) ||
                            rate <= 0
                          )
                            throw Error("duplicate");
                          a.rooms.push({ no: num, type, rate, dirty: false });
                        },
                        () => form.reset(),
                      );
                    }}
                  >
                    <label>
                      {t("room")}
                      <input
                        name="number"
                        required
                        maxLength={9}
                        pattern="[A-Za-z0-9०-९\-]+"
                      />
                    </label>
                    <label>
                      {t("type")}
                      <select name="type">
                        {["standard", "twin", "deluxe", "suite"].map((k) => (
                          <option key={k} value={k}>
                            {t(k)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("rate")}
                      <input
                        type="number"
                        name="rate"
                        min="1"
                        max="10000000"
                        required
                      />
                    </label>
                    <button className="primary" disabled={busy}>
                      {t("newRoom")}
                    </button>
                  </form>
                  </PhoneGroup>
                  <p>{t("locked")}</p>
                  <Records kind="rates"
                    heads={["room", "type", "rate"].map(t)}
                    rows={h.rooms.map((r) => [
                      d(r.no),
                      t(r.type),
                      active(h, r.no) || holds.some((s) => s.room === r.no) ? (
                        money(r.rate)
                      ) : (
                        <form
                          key={r.no + r.rate}
                          className="actions"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const data=new FormData(e.currentTarget)
                            save(a=>configureRoom(a,r.no,String(data.get("rename")).trim(),String(data.get("roomType")),Number(data.get("rate"))))
                          }}
                        >
                          <input name="rename" defaultValue={r.no} required maxLength={9} aria-label={t("room")} readOnly={r.dirty||h.stays.some(v=>v.room===r.no)}/>
                          <select name="roomType" aria-label={t("type")} defaultValue={r.type}>
                            {["standard","twin","deluxe","suite"].map(k=><option value={k} key={k}>{t(k)}</option>)}
                          </select>
                          <input
                            type="number"
                            aria-label={t("rate")}
                            name="rate"
                            defaultValue={r.rate}
                            min="1"
                            max="10000000"
                            required
                          />
                          <button disabled={busy}>{t("save")}</button>
                        </form>
                      ),
                    ])}
                  />
                </article>
              )}
              {page === "reports" && (
                <div className="reports">
                  <div className="title">
                    <p>{t("draft")}</p>
                    <button onClick={() => printDesk("report",h.version)}>
                      <Printer />
                      {t("print")}
                    </button>
                  </div>
                  <PeriodReport {...tools} />
                  <article className="pad">
                    <h2>
                      {t("today")} · {d(day)}
                    </h2>
                    {line(
                      "occupancy",
                      d(Math.round((100 * inHouse.length) / h.rooms.length)) +
                        "%",
                    )}
                    {line(
                      "inhouse",
                      d(inHouse.flatMap((s) => s.people).length),
                    )}
                    {line(
                      "arrivals",
                      d(
                        h.stays
                          .filter((s) => s.time)
                          .flatMap((s) =>
                            s.people.filter(
                              (g) => (g.joined ?? s.start) === day,
                            ),
                          ).length,
                      ),
                    )}
                    {line(
                      "departures",
                      d(
                        outs
                          .filter((s) => s.end === day)
                          .flatMap((s) => s.people).length,
                      ),
                    )}
                    {line(
                      "paid",
                      money(
                        payments(h)
                          .filter((p) => p.day === day)
                          .reduce((a, p) => a + p.amount, 0),
                      ),
                    )}
                  </article>
                  <ForeignReview {...tools} />
                  <h2>{t("history")}</h2>
                  <article>
                    <Records kind="history"
                      heads={[
                        "room",
                        "departure",
                        "meal",
                        "amount",
                        "folio",
                      ].map(t)}
                      rows={outs.map((s) => [
                        s.room,
                        s.end,
                        money(meals(s)),
                        money(s.paid!),
                        <button onClick={() => view(s)}>
                          {t("roomDetails")}
                        </button>,
                      ])}
                    />
                  </article>
                </div>
              )}
            </>
          )}{" "}
        </section>
      </main>
      {notice && (
        <div role="status">
          <Check />
          {t("saved")}
        </div>
      )}
      {modal && (
        <dialog className="entryDialog" data-form={modal}
          ref={(el) => {
            dialogRef.current=el; if (el && !el.open) el.showModal();
          }}
          onCancel={e=>{e.preventDefault();dismissEntry()}}
        >
          <div className="title">
            <h2>
              {t(modal)} · {t("room")} {d(no)}
            </h2>
            <button aria-label={t("close")} onClick={dismissEntry}>
              <X />
            </button>
          </div>
          {modal!=="folio"&&<p>{t("warning")}</p>}
          {err && <p role="alert">{t(err)}</p>}
          {modal === "extra" ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                save((a) =>
                  extra(
                    a,
                    account,
                    String(f.get("description")),
                    Number(f.get("amount")),
                  ),
                );
              }}
            >
              <label>
                {t("note")}
                <input name="description" maxLength={100} required />
              </label>
              <label>
                {t("amount")} NPR
                <input
                  name="amount"
                  type="number"
                  min="1"
                  max="10000000"
                  required
                />
              </label>
              <button className="primary" disabled={busy}>
                {t("save")}
              </button>
            </form>
          ) : modal === "folio" ? (
            target && <Account {...tools} s={target} moved={N} />
          ) : modal === "checkout" ? (
            cur && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const method = String(
                    new FormData(e.currentTarget).get("method"),
                  );
                  if (day !== clock().day) {
                    E("stale");
                    return;
                  }
                  if (
                    h.tickets?.some(
                      (v) => v.stay === cur.id && v.stage !== "served",
                    ) &&
                    !confirm(t("pendingMeals") + " · " + t("checkout") + "?")
                  )
                    return;
                  save(
                    (a) => checkout(a, no, method, day,receiptInk),
                    () => {
                      focusRoom("");
                      closed(cur.id);
                      window.scrollTo(0, 0);
                    },
                  );
                }}
              >
                {summary(cur, day)}
                {h.tickets?.some(
                  (x) => x.stay === cur.id && x.stage !== "served",
                ) && <p role="alert">{t("pendingMeals")}</p>}
                {cur.charges.map((c, i) => (
                  <small key={i}>
                    {t(c.item)} × {d(c.qty)} · {money(c.price * c.qty)}
                  </small>
                ))}
                <label>
                  {t("method")}
                  <select name="method">
                    <option value="cash">{t("cash")}</option>
                    <option value="card">{t("card")}</option>
                    <option>QR</option>
                  </select>
                </label>
                <Signature title={t("recipient")} t={t} value={receiptInk} onChange={sign}/>
                <p>{t("draft")}</p>
                <button className="primary" disabled={busy}>
                  {t(
                    received(cur) > balance(room, cur, day)
                      ? "settleRefund"
                      : "pay",
                  )}
                </button>
              </form>
            )
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (modal === "editPeople") {
                  const reason = String(
                    new FormData(e.currentTarget).get("reason"),
                  );
                  save((a) => amendGuests(a, account, people, reason));
                  return;
                }
                save(
                  (a) => book(a, no, people, start, end, modal === "reserve"),
                  () => go(modal === "reserve" ? "bookings" : "desk"),
                );
              }}
            >
              {modal === "editPeople" ? (
                <label>
                  {t("reason")}
                  <input required maxLength={140} name="reason" />
                </label>
              ) : (
                <div className="inputs">
                  <label>
                    {t("room")}
                    <select value={no} onChange={(e) => N(e.target.value)}>
                      {h.rooms
                        .filter(
                          (r) =>
                            modal === "reserve" ||
                            state(h, r, day) === "available",
                        )
                        .map((r) => (
                          <option value={r.no} key={r.no}>
                            {d(r.no)} · {t(r.type)}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    {t("arrival")} AD
                    <input
                      required
                      type="date"
                      min={day}
                      value={start}
                      disabled={modal === "checkin"}
                      onChange={(e) => {
                        A(e.target.value);
                        if (e.target.value >= end) Z(offset(e.target.value, 1));
                      }}
                    />
                  </label>
                  <label>
                    {t("departure")} AD
                    <input
                      required
                      type="date"
                      min={offset(start, 1)}
                      value={end}
                      onChange={(e) => Z(e.target.value)}
                    />
                  </label>
                </div>
              )}
              {people.map((g, i) => (
                <fieldset key={i}>
                  <legend>
                    {t("guest")} {d(i + 1)}
                  </legend>
                  <div className="inputs">
                    {(
                      [
                        "name",
                        "address",
                        "age",
                        "nation",
                        "relation",
                        "origin",
                        "phone",
                        "doc",
                      ] as const
                    ).map((k) => (
                      <label key={k}>
                        {t(k)}
                        {["name", "nation"].includes(k) ? " *" : ""}
                        <input
                          required={["name", "nation"].includes(k)}
                          type={k === "age" ? "number" : "text"}
                          min="0"
                          max="125"
                          maxLength={90}
                          autoComplete="off"
                          value={g[k]}
                          onChange={(e) =>
                            G(
                              people.map((v, j) =>
                                j === i ? { ...v, [k]: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={g.foreign}
                        onChange={(e) =>
                          G(
                            people.map((v, j) =>
                              j === i ? { ...v, foreign: e.target.checked } : v,
                            ),
                          )
                        }
                      />
                      {t("foreign")}
                    </label>
                    {i > 0 &&
                      (modal !== "editPeople" ||
                        i >= (target?.people.length ?? 0)) && (
                        <button
                          type="button"
                          aria-label={t("close")}
                          onClick={() => G(people.filter((_, j) => i !== j))}
                        >
                          <X />
                        </button>
                      )}
                  </div>
                  <label className="notes">
                    {t("notes")}
                    <textarea
                      rows={2}
                      maxLength={800}
                      value={g.notes ?? ""}
                      onChange={(e) =>
                        G(
                          people.map((v, j) =>
                            j === i ? { ...v, notes: e.target.value } : v,
                          ),
                        )
                      }
                    />
                  </label>
                  <Signature key={i+"-sign"} t={t} title={t("sign")} value={g.signature}
                    onChange={signature=>G(prev=>prev.map((v,j)=>j===i?{...v,signature}:v))}/>
                </fieldset>
              ))}
              <div className="title">
                <button
                  type="button"
                  onClick={() => G([...people, { ...blank }])}
                >
                  <Plus />
                  {t("new")}
                </button>
                <button className="primary" disabled={busy}>
                  {t(modal === "editPeople" ? "save" : modal)}
                </button>
              </div>
            </form>
          )}
        </dialog>
      )}
      {modal&&askClose&&<Sheet title={t("unsaved")} t={t} close={()=>ask(false)}>
        <div className="stack">
          <button className="primary" onClick={()=>{
            ask(false)
            const form=dialogRef.current?.querySelector<HTMLFormElement>("#moveStay")
            requestAnimationFrame(()=>form?.requestSubmit())
          }}>{t("save")}</button>
          <button onClick={()=>{ask(false);M("");E("")}}>{t("discard")}</button>
          <button onClick={()=>ask(false)}>{t("keepEditing")}</button>
        </div>
      </Sheet>}
    </div>
  );
}
function Root() {
  const hotel = useLiveQuery(() => hotels.get(storeId));
  return hotel ? <App h={hotel} /> : <>Naamoq…</>;
}
const root = createRoot(document.getElementById("root")!);
if (hosted)
  root.render(<ServerApp app={(h, remote) => <App h={h} remote={remote} />} />);
else
  init()
    .then(() => root.render(<Root />))
    .catch(() =>
      root.render(
        <p>Unable to open local storage. ब्राउजरको भण्डारण जाँच्नुहोस्।</p>,
      ),
    );
