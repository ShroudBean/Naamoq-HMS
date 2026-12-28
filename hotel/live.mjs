// Only committed revision numbers travel in the event stream. The normal
// authenticated read endpoint applies each role's projection on every fetch.
export function liveChanges(sessions,latest){
 const clients=new Map()
 function end(key){
   sessions.delete(key)
   for(const [res,owner] of clients)if(owner===key){
     res.end('event: expired\ndata: 1\n\n')
     clients.delete(res)
   }
 }
 function push(version){
   for(const [res,key] of clients){
     const s=sessions.get(key)
     if(!s||s.until<=Date.now()){end(key);continue}
     if(!res.write('data: '+version+'\n\n')){res.destroy();clients.delete(res)}
   }
 }
 function attach(res,key){
    const session=sessions.get(key)
    if(!session||session.until<=Date.now()){
      res.writeHead(200,{'Content-Type':'text/event-stream'})
      return res.end('event: expired\ndata: 1\n\n')
    }
    res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store, no-transform','X-Accel-Buffering':'no'})
    res.write('retry: 1500\ndata: '+latest()+'\n\n')
    clients.set(res,key)
    res.on('close',()=>clients.delete(res))
 }
 const timer=setInterval(()=>{
  for(const [id,s] of sessions)if(s.until<=Date.now())end(id)
  for(const res of clients.keys())res.write(': heartbeat\n\n')
 },15000)
 timer.unref()
 return {attach,push,end}
}
