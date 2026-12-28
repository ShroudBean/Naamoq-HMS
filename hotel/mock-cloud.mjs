import { Miniflare } from "miniflare"
import {createHash} from "node:crypto"
if(!process.env.TEST_SETUP)throw Error('Test code required')
const mf=new Miniflare({
 host:'127.0.0.1',port:process.env.HMS_DRILL==='1'?5211:process.env.HMS_SCOPE_TEST==="1"?5199:5198,modules:true,scriptPath:process.env.HMS_DRILL==='1'&&process.env.HMS_LEGACY==='6'?'output/legacy06.mjs':process.env.HMS_DRILL==='1'&&process.env.HMS_LEGACY==='7'?'output/legacy07.mjs':process.env.HMS_DRILL==='1'&&process.env.HMS_LEGACY==='1'?'output/legacy/app.mjs':'cloud/app.mjs',
 ...(process.env.HMS_DRILL==='1'&&process.env.HMS_STATE?{durableObjectsPersist:process.env.HMS_STATE}:{}),
 compatibilityDate:"2026-06-01", compatibilityFlags:["nodejs_compat"],
 bindings:{SESSION_EPOCH:process.env.HMS_EPOCH||"test",SELF_ENROLL:"local-only",WORKSPACE_HASHES:JSON.stringify({"second-hotel":createHash("sha256").update(process.env.TEST_SETUP+"-two").digest("hex")}),SETUP_HASH:createHash("sha256").update(process.env.TEST_SETUP).digest("hex")},
 durableObjects:{HOTELS:{className:"HotelDesk",useSQLite:true}}
})
await mf.ready
console.log('Emulator ready')
process.stdin.on('end',async()=>{await mf.dispose();process.exit(0)}).resume()

