// This runs locally on the owner's computer only. Never bundle the text file.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createHash, randomBytes } from "node:crypto"
const folder=join(process.env.LOCALAPPDATA,"NaamoqHotels")
mkdirSync(folder,{recursive:true,mode:0o700})
const path=join(folder,"owner-setup.txt")
if(!existsSync(path))writeFileSync(path,randomBytes(32).toString("hex"),{flag:"wx",mode:0o600})
const value=readFileSync(path,"utf8").trim()
if(!/^[a-f0-9]{64}$/.test(value))throw Error("Invalid setup file")
console.log(createHash("sha256").update(value).digest("hex"))

