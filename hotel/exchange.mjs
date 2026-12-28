import {DurableObject} from "cloudflare:workers"
const origins=new Set(["https://appassets.androidplatform.net","https://naamoq-rnd.adventurepoke2.workers.dev"])
export async function exchange(request,env){
 const origin=request.headers.get("Origin")
 if(!origins.has(origin))return new Response(null,{status:403})
 const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"}
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers})
 const reply=(body,status=200)=>Response.json(body,{headers,status})
 if(request.method!=="POST"||request.headers.get('Content-Type')!=="application/json"||Number(request.headers.get("Content-Length"))>5600000)return reply({},400)
 try{
  const {key,rev,blob,id}=await request.json()
  if(!/^[a-f0-9]{64}$/.test(key)||!Number.isSafeInteger(rev)||rev<0)return reply({},400)
  if(blob!==undefined&&(!/^[a-f0-9-]{36}$/.test(id)||typeof blob!=="string"||blob.length>5500000||!/^[-a-zA-Z0-9+/=]+$/.test(blob)))return reply({},400)
  const room=env.PRACTICE.getByName(key)
  return reply(await room.swap(rev,blob,id))
 }catch{return reply({},400)}
}
// Stores only ciphertext. A second writer cannot replace a revision it hasn't read.
export class Practice extends DurableObject{
 swap(rev,blob,id){
  const kv=this.ctx.storage.kv
  const state=kv.get("head")||{rev:0}
  if(blob&&state.id===id)return state
  if(blob&&state.rev===rev){
    const head={rev:rev+1,id,chunks:Math.ceil(blob.length/480000)}
    this.ctx.storage.transactionSync(()=>{
      for(let i=0;i<head.chunks;i++)kv.put("part"+i,blob.slice(i*480000,(i+1)*480000))
      for(let i=head.chunks;i<(state.chunks||0);i++)kv.delete("part"+i)
      kv.put("head",head)
    })
    return head
  }
  if(rev===state.rev||!state.rev)return state
  return {...state,blob:Array.from({length:state.chunks},(_,i)=>kv.get("part"+i)).join("")}
 }
}
