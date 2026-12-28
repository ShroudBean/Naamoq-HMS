// Run via Recover-HMS.ps1. Inputs are supplied on stdin, never on the command line.
import {createDecipheriv,pbkdf2Sync,randomBytes,scryptSync} from "node:crypto"
import {readFileSync,mkdirSync,statSync} from "node:fs"
import {join,resolve} from "node:path"
import {DatabaseSync} from "node:sqlite"
import {storage} from "./storage.mjs"

function recover(){
 const [file,target]=process.argv.slice(2)
 if(!file||!target||process.env.HMS_KEY_FILE)throw Error('Choose a backup and a new directory. Clear HMS_KEY_FILE during offline recovery.')
 if(statSync(file).size>12500000)throw Error("File too large")
 const [password,owner]=JSON.parse(readFileSync(0,"utf8").replace(/^\uFEFF/,""))
 if(typeof owner!=="string"||owner.length<12||owner.length>160||owner===password)throw Error("Use a separate local owner password of 12–160 characters.")
 const data=readFileSync(file)
 if(data.subarray(0,8).toString()!=="Naamoq01")throw Error("Incorrect file type")
 const key=pbkdf2Sync(password,data.subarray(8,24),600000,32,"sha256")
 const dec=createDecipheriv("aes-256-gcm",key,data.subarray(24,36))
 dec.setAAD(data.subarray(0,8))
 dec.setAuthTag(data.subarray(-16))
 const raw=Buffer.concat([dec.update(data.subarray(36,-16)),dec.final()]).toString()
 const h=JSON.parse(raw)
 if(!Number.isSafeInteger(h.version)||h.version<1||!h.rooms?.length||!Array.isArray(h.stays)||!Array.isArray(h.stock))throw Error("Invalid snapshot")
 const dir=resolve(target)
 mkdirSync(dir,{mode:0o700}) // fail if an existing directory would be overwritten
 const db=new DatabaseSync(join(dir,'desk.sqlite'))
 try{
   db.exec("CREATE TABLE users(role TEXT PRIMARY KEY, salt BLOB, hash BLOB); CREATE TABLE changes(version INTEGER PRIMARY KEY, at TEXT, role TEXT, action TEXT, data TEXT)")
   const {seal,open}=storage(db,dir)
   const salt=randomBytes(16),digest=scryptSync(owner,salt,64,{N:32768,r:8,p:3,maxmem:67108864})
   db.exec("BEGIN IMMEDIATE")
   db.prepare("INSERT INTO users VALUES('owner',?,?)").run(salt,digest)
   db.prepare("INSERT INTO changes VALUES(?,?,?,?,?)").run(h.version,new Date().toISOString(),"owner","recovered",seal(raw,h.version))
   if(JSON.stringify(open(db.prepare("SELECT version,data FROM changes").get()))!==raw)throw Error("Verification failed")
   db.exec("COMMIT")
   console.log("Verified offline copy. Revision",h.version,"in",dir)
 }finally{db.close()}
}
try{recover()}catch(e){
 console.error(e.code==="EEXIST"?"Destination exists. Choose a new folder.":"Recovery failed. Check file, passwords, destination and access.")
 process.exitCode=1
}
