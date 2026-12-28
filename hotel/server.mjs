import {liveChanges} from './live.mjs'
import {createServer as createSecureServer} from 'node:https'
import {X509Certificate} from 'node:crypto'
import { storage } from "./storage.mjs";
import {staff,username,project,initialHotel,editHotel,updated} from "./shared.mjs"
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
const derive = promisify(scrypt);
const root = fileURLToPath(new URL("./dist/", import.meta.url));
const dir =
  process.env.HMS_DATA ||
  join(process.env.LOCALAPPDATA || homedir(), "NaamoqHotels");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(dir, "desk.sqlite"));
db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(role TEXT PRIMARY KEY, salt BLOB, hash BLOB);
 CREATE TABLE IF NOT EXISTS changes(version INTEGER PRIMARY KEY, at TEXT, role TEXT, action TEXT, data TEXT);
`);

const port = Number(process.env.HMS_PORT || 5188);
const originURL=process.env.HMS_ORIGIN ? new URL(process.env.HMS_ORIGIN) : null
if(originURL&&(originURL.protocol!=="https:"||originURL.href!==originURL.origin+"/"||originURL.username))throw Error("HMS_ORIGIN must be one exact HTTPS origin.")
const publicURL=originURL?.origin
const cookieName=publicURL?"__Host-hms":"hms"
const flags="; HttpOnly; SameSite=Strict; Path=/"+(publicURL?"; Secure":"")
const host = "127.0.0.1:" + port;
const sessions = new Map();
const latest=()=>db.prepare('SELECT MAX(version) AS version FROM changes').get().version
const live=liveChanges(sessions,latest)
const user = (role) => db.prepare("SELECT * FROM users WHERE role=?").get(role);
const { seal, open } = storage(db, dir);
const head = () =>
  open(
    db
      .prepare("SELECT version,data FROM changes ORDER BY version DESC LIMIT 1")
      .get(),
  );
function persist(h, role, action) {
  const data = JSON.stringify(h);
  if (data.length > 3000000) throw Error();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO changes VALUES(?,?,?,?,?)").run(
      h.version,
      new Date().toISOString(),
      role,
      action,
      seal(data, h.version),
    );
    db.prepare("DELETE FROM changes WHERE version <= ?").run(h.version - 100);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
const loginTimes = new Map();
const token = () => randomBytes(32).toString("hex");
const hash = (pass, salt) =>
  derive(pass, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
async function credential(pass) {
  if (typeof pass !== "string" || pass.length < 12 || pass.length > 160)
    throw Error();
  const salt = randomBytes(16);
  return [salt, await hash(pass, salt)];
}
async function handle(req,res){
  res.setHeader("Referrer-Policy","no-referrer")
  if(publicURL)res.setHeader("Strict-Transport-Security","max-age=15552000")
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  function reply(status, obj) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  }
  try {
    if(req.headers.host !== (originURL?.host||host))return reply(403,{})
    const key=req.headers.cookie?.split(/; */).find(v=>v.startsWith(cookieName+"="))?.split("=")[1]
    if(req.method==="GET"&&req.url==="/events"){
      if(req.headers.origin&&req.headers.origin!==(publicURL||"http://"+host))return reply(403,{})
      return live.attach(res,key)
    }
    if(req.method==="GET"&&req.url==="/health")return reply(200,{ok:db.prepare("SELECT 1 AS ok").get().ok===1})
    const path = req.url;
    if (
      req.method === "GET" &&
      (path === "/" || /^\/assets\/[\w-]+\.(js|css|svg)$/.test(path))
    ) {
      const type =
        path === "/"
          ? "text/html"
          : path.endsWith(".js")
            ? "text/javascript"
            : path.endsWith(".css")
              ? "text/css"
              : "image/svg+xml";
      const body =
        path === "/"
          ? readFileSync(join(root, "index.html"), "utf8").replace(
              "<html ",
              '<html data-desk="server" ',
            )
          : readFileSync(join(root, path));
      res.writeHead(200, { "Content-Type": type + "; charset=utf-8" });
      res.end(body);
      return;
    }
    if (
      req.method !== "POST" ||
      req.headers.origin !== (publicURL||"http://" + host) ||
      req.headers["content-type"] !== "application/json"
    )
      return reply(403, {});
    const parts = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 6000000) return reply(413, {});
      parts.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(parts).toString());
    const now = Date.now();
    for (const [id, info] of sessions)
      if (info.until < now) live.end(id);

    const role = sessions.get(key)?.role;
    if (path === "/logout") {
      live.end(key);
      res.setHeader(
        "Set-Cookie",
        cookieName+"="+flags+"; Max-Age=0",
      );
      return reply(200, {});
    }
    if(path==="/status")return reply(200,{setup:!user("owner"),role,protectedSetup:!!publicURL})
    if(path==="/setup"&&publicURL){
     const code=process.env.HMS_SETUP_CODE
     if(!code||code.length<32||typeof body.code!=="string"||Buffer.byteLength(body.code)!==Buffer.byteLength(code)||!timingSafeEqual(Buffer.from(body.code),Buffer.from(code)))return reply(403,{})
    }
    if (path === "/setup" || path === "/login") {
      const peer=req.socket.remoteAddress
      for(const [ip,bucket] of loginTimes)if(bucket.until<now)loginTimes.delete(ip)
      const bucket=loginTimes.get(peer)??{until:now+60000,count:0}
      if(++bucket.count>15||loginTimes.size>5000)return reply(429,{})
      loginTimes.set(peer,bucket)
      const name = body.role;
      const account = username(name, body.username);
      if (
        !["owner", ...staff].includes(name) ||
        typeof body.pass !== "string" ||
        body.pass.length > 160
      )
        return reply(400, {});
      if (path === "/setup") {
        if (user("owner") || name !== "owner") return reply(403, {});
        const [salt, digest] = await credential(body.pass);
        const count = Number(body.count);
        if (
          !Number.isInteger(count) ||
          count < 1 ||
          count > 80 ||
          !body.property?.trim()
        )
          return reply(400, {});
        const hotel=initialHotel(body,count)
        if (user("owner")) return reply(409, {});
        db.prepare("INSERT INTO users VALUES(?,?,?)").run(
          "owner",
          salt,
          digest,
        );
        try {
          persist(hotel, "owner", "setup");
        } catch (error) {
          db.exec("DELETE FROM users WHERE role='owner'");
          throw error;
        }
      } else {
        const u = user(account),
          digest = await hash(body.pass, u?.salt || randomBytes(16));
        if (
          !u ||
          !timingSafeEqual(u.hash, digest) ||
          !user(account) ||
          !timingSafeEqual(user(account).hash, digest)
        )
          return reply(401, {});
      }
      const id = token();
      live.end(key);
      sessions.set(id, { role: name, account, until: now + 8 * 3600000 });
      res.setHeader(
        "Set-Cookie",
        cookieName+"="+id+flags,
      );
      return reply(200, { role: name });
    }
    if (!role || role !== body.role) return reply(401, {});
    const actor = sessions.get(key).account;
    if (path === "/users" && role === "owner")
      return reply(
        200,
        db
          .prepare("SELECT role FROM users WHERE role!='owner'")
          .all()
          .map((v) => v.role),
      );
    if (
      path === "/revoke" &&
      role === "owner" &&
      staff.includes(body.account?.split(":")[0])
    ) {
      db.prepare("DELETE FROM users WHERE role=?").run(body.account);
      for (const [id, info] of sessions)
        if (info.account === body.account) live.end(id);
      return reply(200, {});
    }
    if (path === "/staff" && role === "owner" && staff.includes(body.staff)) {
      const [salt, digest] = await credential(body.pass);
      const account = username(body.staff, body.username);
      if (!sessions.has(key)) return reply(401, {});
      db.prepare("INSERT OR REPLACE INTO users VALUES(?,?,?)").run(
        account,
        salt,
        digest,
      );
      for (const [id, v] of sessions)
        if (v.account === account) live.end(id);
      return reply(200, {});
    }
    if (path === "/history" && role === "owner")
      return reply(
        200,
        db
          .prepare(
            "SELECT version,at,role,action FROM changes ORDER BY version DESC",
          )
          .all(),
      );
    if (
      path === "/read" &&
      body.version ===
        db.prepare("SELECT max(version) AS version FROM changes").get().version
    )
      return reply(200, null);
    let h = head();
    if (path === "/read")
      return reply(200, body.version === h.version ? null : project(role, h));
    if (body.version !== h.version) return reply(409, {});
    const version = h.version + 1;
    let action
    if(path==="/restore"&&role==="owner"){
      const row=db.prepare("SELECT version,data FROM changes WHERE version=?").get(body.target)
      if(!row)return reply(400,{})
      h=open(row);action="restore #"+body.target
    }else action=editHotel(h,role,path,body)
    if(!action)return reply(403,{})
    h.version=version
    persist(h, actor, action);
    const result=updated(h,role,path,action,body)
    live.push(h.version);
    return reply(200, result);
  } catch {
    reply(400, {});
  }
}
function startServer(){
 if(!originURL)return createServer(handle)
 const cert=readFileSync(process.env.HMS_CERT_FILE)
 const x=new X509Certificate(cert)
 if(!(/^\d+\./.test(originURL.hostname)?x.checkIP(originURL.hostname):x.checkHost(originURL.hostname))||Date.parse(x.validTo)<=Date.now()||Date.parse(x.validFrom)>Date.now())throw Error("Certificate must match the configured hostname and be valid.")
 return createSecureServer({cert,key:readFileSync(process.env.HMS_TLS_KEY),minVersion:"TLSv1.2"},handle)
}
export const server=startServer()
const bind=originURL?process.env.HMS_BIND:'127.0.0.1'
if(!bind)throw Error("Set HMS_BIND to the private address on this machine")
server.listen(port,bind,()=>console.log("Naamoq Hotels "+(publicURL||"http://"+host)))