import {InvitationClaim} from "./Trust"
import {EntryOptions} from "./Assurance"
import { PhoneHeader, PhoneGroup, usePhone } from "./mobile";
import {Archive} from "./Archive"
import QRCode from "qrcode";
import { changes, active, balance } from "./model";
import { useState, useEffect,useRef, type ReactNode } from "react";
import { MountainSnow, LogOut } from "lucide-react";
import { type Hotel, type Stay } from "./model";
import { digits, translate } from "./text";
import { Kitchen, Housekeeping } from "./operations";
export const hosted = document.documentElement.dataset.desk === "server";
import {api,bind,cached,cloud,locked,lockDesk,pendingSummary,openSession,queue,reconcile,route,terminate,type Session as RoleStatus} from "./staffDesk"
import {Workspace} from "./Workspace"
if(cloud&&"serviceWorker" in navigator)void navigator.serviceWorker.register("/staff-sw.js",{updateViaCache:"none"}).catch(()=>{})
export type Remote = {
  desk: boolean; sync:string; warning?:ReactNode;
  commit: (
    version: number,
    mutate: (h: Hotel) => void,
    action: string,
  ) => Promise<void>;
  receipt?: Stay;
  dismiss: () => void;
  logout: () => void;
};
function localLang() {
  return Math.max(
    0,
    ["English", "नेपाली", "Roman Nepali"].indexOf(localStorage.language),
  );
}
export function ServerApp({
  app,
}: {
  app: (h: Hotel, remote: Remote) => ReactNode;
}) {
  const phone=usePhone()
  const [receipt, setReceipt] = useState<Stay>();
  const [session, S] = useState<RoleStatus>(),
    [h, H] = useState<Hotel>(),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [lang, L] = useState(localLang);
  const [loginRole, loginAs] = useState("owner");
  const t = translate(lang),
    role = session?.role;
  function update(data: Hotel | null) {
    if(data)last.current=Math.max(last.current,data.version);if (data) H((prev) => (!prev || data.version > prev.version ? data : prev));
  }
  useEffect(() => {
    openSession()
      .then(S)
      .catch(() => E("failure"));
  }, []);
  const [sync,connection]=useState("connecting")
  const [drafts,review]=useState<ReturnType<typeof pendingSummary>[]>([])
  async function synced(discard=false){
    const data=await reconcile(discard)
    review(data.queue.map(pendingSummary))
    last.current=data.hotel.version
    H(data.hotel)
    if(data.receipt)setReceipt(data.receipt)
    connection(data.state)
  }
  useEffect(()=>{
    if(!session?.until)return
    const timer=setTimeout(terminate,Math.max(0,session.until-Date.now()))
    return ()=>clearTimeout(timer)
  },[session])
  useEffect(()=>{document.documentElement.lang=["en","ne","ne-Latn"][lang]},[lang])
  useEffect(()=>{
    if(!cloud||!session?.device)return
    let lastInput=Date.now(),timer=0,closing=false
    const check=(event?:Event)=>{
      if(closing)return
      const now=Date.now()
      if(now-lastInput>=900000){closing=true;signingOut.current=true;lockDesk();return}
      if(event?.isTrusted&&event.type!=="visibilitychange")lastInput=now
      clearTimeout(timer)
      timer=window.setTimeout(check,900000-(now-lastInput))
    }
    const events=["keydown","pointerdown","scroll","visibilitychange"]
    check()
    for(const name of events)document.addEventListener(name,check,true)
    return ()=>{clearTimeout(timer);for(const name of events)document.removeEventListener(name,check,true)}
  },[session])
  const last=useRef(0), signingOut=useRef(false)
  useEffect(()=>{
   if(!role)return
   let disposed=false,reading=false,pending=false
   let events: WebSocket | EventSource, retry: number | undefined, delay=800
   function connect(){
     if(disposed)return
     events=cloud?new WebSocket(location.origin.replace(/^http/,'ws')+'/events'+route+'&grant='+session?.grant):new EventSource('/events')
     events.onmessage=e=>{if(Number(e.data)>last.current)void refresh()}
     events.onopen=()=>{delay=800;void refresh()}
     if(events instanceof WebSocket){
       events.onclose=e=>{
         if(disposed)return
         if(signingOut.current)return
         if(e.code===4001){sessionStorage.removeItem('staff:'+route);location.reload();return}
         connection('connecting')
         void refresh()
         retry=window.setTimeout(connect,delay+Math.random()*300)
         delay=Math.min(delay*2,30000)
       }
     }else{
       events.addEventListener('expired',()=>{events.close();if(!signingOut.current)location.reload()})
       events.onerror=()=>{if(!disposed){connection("connecting");void refresh()}}
     }
   }
   async function refresh(){
    if(disposed)return
    if(reading){pending=true;return}
    reading=true
    try{
      if(cloud){
        await locked(async()=>{
          if(!last.current&&!navigator.onLine){const v=await cached();if(v){H(v.hotel);last.current=v.hotel.version}}
          await synced()
        })
        return
      }
      const data=await api<Hotel|null>("read",{role,version:last.current})
      if(disposed)return
      if(data)update(data)
      connection(events.readyState===1?'live':'fallback')
    }catch{if(!disposed)connection('disconnected')}
    finally{reading=false;if(pending){pending=false;void refresh()}}
   }
   connect()
   const offline=()=>connection(prev=>["stale","queuedLocal"].includes(prev)?prev:"disconnected")
   const fallback=setInterval(refresh,15000)
   window.addEventListener("offline",offline)
   window.addEventListener("online",refresh)
   window.addEventListener("focus",refresh)
   document.addEventListener("visibilitychange",refresh)
   void refresh()
   return()=>{disposed=true;clearTimeout(retry);events.close();clearInterval(fallback);window.removeEventListener("offline",offline);window.removeEventListener("online",refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh)}
  },[role])
  async function logout() {
    try {
      signingOut.current=true;
      if(cloud&&(await cached())?.queue.length&&!confirm(t("leaveDrafts"))){signingOut.current=false;return}
      if(cloud&&!navigator.onLine){lockDesk();return}
      await api("logout");
      if(cloud){terminate();return}
      location.reload();
    } catch {
      signingOut.current=false; E("connection");
    }
  }
  const language = (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => {
        L(+e.target.value);
        localStorage.language = ["English", "नेपाली", "Roman Nepali"][
          +e.target.value
        ];
      }}
    >
      {["English", "नेपाली", "Roman Nepali"].map((v, i) => (
        <option key={i} value={i}>
          {v}
        </option>
      ))}
    </select>
  );
  if (!session || !role || !h)
    return (
      <div className="auth">
        <article>
          <div className="hills" />
          <div className="pad">
            <div className="title">
              <div className="logo">
                <span>
                  <MountainSnow />
                </span>
                naamoq
              </div>
              {language}
            </div>
            {session && !role && (
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  B(true);
                  E("");
                  try {
                    const params = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    S(bind(
                      await api<RoleStatus>(
                        session.setup ? "setup" : "login",
                        params,
                      )),
                    );
                  } catch (error) {
                    E((error as Error).message);
                  } finally {
                    B(false);
                  }
                }}
              >
                <h2>{t(session.setup ? "initialize" : "login")}</h2>
                <p>{t("pilot")}</p>
                {cloud&&<small>{t("accountRoute")} · {session.workspace||new URLSearchParams(route).get("workspace")} / {new URLSearchParams(route).get("outlet")}</small>}
                {session.setup ? (
                  <>
                    <input type="hidden" name="role" value="owner" />
                    {session.protectedSetup&&<label>{t("setupCode")}<input type="password" name="code" autoComplete="off" required/></label>}
                    <label>
                      {t("property")}
                      <input name="property" required maxLength={40} />
                    </label>
                    <label>
                      {t("all")}
                      <input
                        name="count"
                        defaultValue="12"
                        type="number"
                        required
                        min="1"
                        max="80"
                      />
                    </label>
                  </>
                ) : (
                  <label>
                    {t("role")}
                    <select
                      name="role"
                      onChange={(e) => loginAs(e.target.value)}
                    >
                      {["owner", "desk", "kitchen", "tasks"].map((x) => (
                        <option value={x} key={x}>
                          {t(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!session.setup && loginRole !== "owner" && (
                  <label>
                    {t("username")}
                    <input
                      name="username"
                      required={cloud||loginRole === "desk"}
                      minLength={2}
                      maxLength={40}
                      pattern="[-a-zA-Z0-9_.]{2,40}"
                      autoComplete="username"
                    />
                  </label>
                )}
                <label>
                  {t("password")}
                  <input
                    name="pass"
                    type="password"
                    required
                    minLength={12}
                    maxLength={160}
                    autoComplete={
                      session.setup ? "new-password" : "current-password"
                    }
                  />
                </label>
                {cloud&&!session.setup&&loginRole==="owner"&&<label>{t("otpOwner")}<input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"/></label>}
                <button className="primary" disabled={busy}>
                  {t(session.setup ? "initialize" : "login")}
                </button>
              </form>
            )}
            {cloud&&session&&!session.setup&&!role&&<InvitationClaim t={t}/>}
            {cloud&&session&&!role&&<EntryOptions t={t} trial={session.trial}/>}
            {cloud&&session&&!role&&<details className="routeChoice"><summary>{t("accountRoute")}</summary><form method="get" action="/" className="stack">
              <label>{t("workspace")}<input name="workspace" required pattern="[a-z0-9\-]{3,40}" defaultValue={new URLSearchParams(route).get("workspace")||""}/></label>
              <label>{t("outlet")}<input name="outlet" required defaultValue={new URLSearchParams(route).get("outlet")||"main"}/></label>
              <button>{t("confirm")}</button></form></details>}
            {err && <p role="alert">{t(err)}</p>}
            {(!session && err || role && sync==="disconnected") && <button onClick={()=>location.reload()}>{t("disconnected")} ↻</button>}
          </div>
        </article>
      </div>
    );
  async function commit(
    version: number,
    mutate: (a: Hotel) => void,
    action: string,
  ) {
    if(!cloud&&(!navigator.onLine||sync==="disconnected"))throw Error("disconnected");if (!h || h.version !== version) throw Error("stale");
    const copy = structuredClone(h);
    mutate(copy);
    const operation = changes.get(copy);
    if (operation) {
      const stay =
        operation.name === "checkout"
          ? active(h, String(operation.args[0]))
          : undefined;
      const room = stay && h.rooms.find((x) => x.no === stay.room);
      const total =
        room && stay
          ? balance(room, stay, String(operation.args[2]))
          : undefined;
      if(cloud){
        const bookingId=operation.name==="book"?copy.stays.at(-1)?.id:undefined
        const params={version,operation:{...operation,stay:stay?.id,total,bookingId}}
        const closed=stay&&copy.stays.find(x=>x.id===stay.id)
        if(role==="desk")copy.stays=copy.stays.filter(x=>["held","in"].includes(x.status))
        await locked(async()=>{
          await queue("command",params,copy,version,closed?{...closed,people:closed.people.map(g=>({name:g.name} as typeof g)),updates:[],moves:[]}:undefined)
          await synced()
        })
        return
      }
      const submit = (revision:number) => api<Hotel & {receipt?: Stay}>("command", {
        version:revision,
        role,
        operation: { ...operation, stay: stay?.id, total },
      });
      // Retry once only on explicit server conflict with an identical room and stay.
      // Timeouts and ambiguous responses must never trigger another payment.
      const result = await submit(version).catch(async err=>{
        if(!stay||!room||err.message!=="stale")throw err
        const latest=await api<Hotel>("read",{role})
        update(latest)
        if (JSON.stringify([active(latest,room.no),latest.rooms.find(x=>x.no===room.no)])!==JSON.stringify([stay,room]))throw err
        return submit(latest.version)
      });
      if (result.receipt) {
        setReceipt(result.receipt);
        delete result.receipt;
      }
      update(result);
      return;
    }
    let params: object = { hotel: copy, role, version, action };
    if (role === "kitchen") {
      const changed = copy.tickets?.find(
        (v, i) => v.stage !== h.tickets?.[i].stage,
      );
      params = { version, role, id: changed?.id };
    } else if (role === "tasks") {
      const changed = copy.rooms.find(
        (r, i) =>
          !r.dirty ||
          JSON.stringify(copy.jobs?.["room-" + r.no]) !==
            JSON.stringify(h.rooms[i] && h.jobs?.["room-" + r.no]),
      );
      if (!changed) return;
      params = {
        version,
        role,
        no: changed.no,
        ready: !changed.dirty,
        ...copy.jobs?.["room-" + changed.no],
      };
    }
    if(cloud){
      await locked(async()=>{
        await queue(role==="owner"?"save":"work",params,copy,version)
        await synced()
      })
      return
    }
    update(await api<Hotel>(role === "owner" ? "save" : "work", params));
  }
  const warning=cloud&&["queuedLocal","stale","disconnected"].includes(sync)&&<div className="pendingDesk" aria-live="polite">
      <b>{t(sync)}</b> {sync==="stale"?t("checkQueue"):t("pendingHelp")}
      <button onClick={()=>locked(()=>synced()).catch(()=>E("failure"))}>{t("retrySync")}</button>
      {drafts.length>0&&<details><summary>{t("pendingReview")} · {drafts.length}</summary>{drafts.map(x=><p key={x.id}>{x.day} · {t(x.action)} {x.amount!==undefined?" · NPR "+x.amount:""} · #{x.id}</p>)}</details>}
      {sync==="stale"&&<button onClick={()=>{
        if(confirm(t("dropAsk")))void locked(()=>synced(true)).then(()=>location.reload()).catch(()=>E("failure"))
      }}>{t("dropLocal")}</button>}
    </div>
  if (role === "owner" || role === "desk")
    return (
      <>
        {err && (
          <button role="alert" onClick={() => location.reload()}>
            {t(err)}
          </button>
        )}
        {app(h, {warning,
          sync,commit,
          logout,
          receipt,
          dismiss: () => setReceipt(undefined),
          desk: role === "desk",
        })}
      </>
    );
  const Board = role === "tasks" ? Housekeeping : Kitchen;
  return (
    <main className="staffApp">
      {phone?<PhoneHeader t={t} title={h.property||"Naamoq"} status={<span className={"sync "+sync}>{t(sync)}</span>}>
        <label>{t("languageLabel")}{language}</label>
        <button onClick={logout}><LogOut/>{t("logout")}</button>
      </PhoneHeader>:<header>
        <b>
          {h.property} · {t(role)}
        </b>
        <span className={"sync "+sync}>{t(sync)}</span>{language}
        <button onClick={logout}>
          <LogOut />
          {t("logout")}
        </button>
      </header>}
      <section>
        {warning}{phone&&<h1>{t(role)}</h1>}
        {err && <p role="alert">{t(err)}</p>}
            {(!session && err || role && sync==="disconnected") && <button onClick={()=>location.reload()}>{t("disconnected")} ↻</button>}
        <Board
          h={h}
          t={t}
          day=""
          d={digits(lang)}
          money={String}
          busy={busy}
          save={async (fn) => {
            B(true);
            E("");
            try {
              await commit(h.version, fn, role);
            } catch (error) {
              E((error as Error).message);
            } finally {
              B(false);
            }
          }}
        />
      </section>
    </main>
  );
}
export function Admin({
  version,
  t,
}: {
  version: number;
  t: (v: string) => string;
}) {
  const compact=usePhone()
  const [qr,setQr]=useState("")
  useEffect(()=>{if(location.protocol==="https:")QRCode.toDataURL(location.origin+(cloud?"/"+route:""),{width:180,margin:1}).then(setQr).catch(()=>{})},[])
  const [editing,edit]=useState("")
  const [users, setUsers] = useState<string[]>([]),
    [newRole, choose] = useState("tasks");
  const refresh = () =>
    api<string[]>("users", { role: "owner" })
      .then(setUsers)
      .catch(() => M("failure"));
  useEffect(() => {
    void refresh();
  }, []);
  const [message, M] = useState(""),
    [list, set] = useState<
      { version: number; role: string; at: string; action: string }[]
    >([]);
  useEffect(() => {
    api<typeof list>("history", { role: "owner" })
      .then(set)
      .catch(() => M("failure"));
  }, [version]);
  return (
    <article className="pad setup">
      {qr&&<PhoneGroup title={t("join")}><div className="share"><img alt="QR" src={qr}/><div>{!compact&&<h2>{t("join")}</h2>}<p>{location.origin}{cloud&&"/"+route}</p><small>{t("joinHelp")}</small></div></div></PhoneGroup>}
      {cloud&&<Workspace version={version} t={t}/>}
      <Archive t={t} load={async()=>{if(cloud&&(await cached())?.queue.length)throw Error();return cloud?api<Hotel>("export",{kind:"backup",version}):api<Hotel>("read",{role:"owner"})}}/>
      <PhoneGroup title={t("access")}>
      {!compact&&<h2>{t("access")}</h2>}
      {editing&&<p>{t("editStaff")} · {editing} · {t("resetAccess")}</p>}
      <form
        className="actions" key={editing}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          try {
            const values=new FormData(form)
            if(cloud&&!editing&&users.includes(String(values.get("staff"))+":"+String(values.get("username")).trim().toLowerCase())&&!confirm(t("resetAccess")))return
            await api("staff", {
              role: "owner",
              ...Object.fromEntries(new FormData(form)),previous:editing||undefined,
            });
            M("saved");
            form.reset();
            choose("tasks");edit("");
            void refresh();
          } catch {
            M("failure");
          }
        }}
      >
        <label>
          {t("role")}
          <select defaultValue={editing.split(":")[0]||"tasks"} name="staff" onChange={(e) => choose(e.target.value)}>
            <option value="tasks">{t("tasks")}</option>
            <option value="desk">{t("desk")}</option>
            <option value="kitchen">{t("kitchen")}</option>
          </select>
        </label>
        <label>
          {t("username")}
          <input
            name="username" defaultValue={editing.split(":")[1]||""}
            required={cloud||newRole === "desk"}
            minLength={2}
            maxLength={40}
            pattern="[-a-zA-Z0-9_.]{2,40}"
          />
        </label>
        <label>
          {t("password")}
          <input
            name="pass"
            type="password"
            required
            minLength={12}
            maxLength={160}
            autoComplete="new-password"
          />
        </label>
        {editing&&<button type="button" onClick={()=>edit("")}>{t("cancel")}</button>}<button>{t("save")}</button>
      </form>
      <p>{t(cloud?"individual":"usernameHelp")}</p>
      {users.map((u) => (
        <div className="line" key={u}>
          <b>{u}</b>{cloud&&<button onClick={()=>{edit(u);choose(u.split(":")[0])}}>{t("editStaff")}</button>}
          <button
            onClick={async () => {
              if (confirm(t("revoke") + " " + u + "?")) {
                try {
                  await api("revoke", { role: "owner", account: u });
                  void refresh();
                  M("saved");
                } catch {
                  M("failure");
                }
              }
            }}
          >
            {t("revoke")}
          </button>
        </div>
      ))}
      </PhoneGroup>
      {message && <p>{t(message)}</p>}
      <details>
        <summary>{t("historyDb")}</summary>
        <p>{t("restoreInfo")}</p>
        <div className="scroll">
          <table>
            <tbody>
              {list.map((x) => (
                <tr key={x.version}>
                  <td>#{x.version}</td>
                  <td>{new Date(x.at).toLocaleString()}</td>
                  <td>{t(x.role)}</td>
                  <td>{t(x.action)}</td>
                  <td>
                    {version !== x.version && (
                      <button
                        onClick={async () => {
                          if (confirm(t("restoreAsk") + " #" + x.version + "?"))
                            try {
                              if(cloud&&(await cached())?.queue.length)throw Error()
                              await api("restore", {
                                role: "owner",
                                version,
                                target: x.version,requestId:crypto.randomUUID(),
                              });
                              location.reload();
                            } catch {
                              M("stale");
                            }
                        }}
                      >
                        {t("restore")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </article>
  );
}
