import {storage} from "./storage.mjs"
import {DatabaseSync,backup} from 'node:sqlite'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {mkdirSync} from 'node:fs'
const dir=process.env.HMS_DATA||join(process.env.LOCALAPPDATA||homedir(),'NaamoqHotels')
const db=new DatabaseSync(join(dir,'desk.sqlite'),{readOnly:true})
const folder=join(dir,'backups')
mkdirSync(folder,{recursive:true,mode:0o700})
const target=join(folder,'desk-'+new Date().toISOString().replaceAll(':','-')+'.sqlite')
await backup(db,target)
db.close()
const check=new DatabaseSync(target,{readOnly:true})
if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||!check.prepare('SELECT version FROM changes LIMIT 1').get())throw Error('No valid hotel found')
const {open}=storage(check,dir)
open(check.prepare("SELECT version,data FROM changes ORDER BY version DESC LIMIT 1").get())
check.close()
console.log('Keep the matching hotel.key separately in protected storage. This file alone cannot restore hotel records.')
console.log('Verified SQLite copy saved to',target)
