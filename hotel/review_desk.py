"""Front desk only. Static practice app on loopback. Always use fresh contexts."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import json,base64,sys
out=Path('review')
out.mkdir(exist_ok=True)
files=json.loads(Path('cloud/rnd.mjs').read_text(encoding='utf8').split('\nconst files=')[-1].splitlines()[0])
class Static(BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_GET(self):
  if self.path not in files:return self.send_error(404)
  mime,data=files[self.path]
  self.send_response(200)
  self.send_header("Content-Type",mime)
  self.send_header("Content-Encoding","gzip")
  self.end_headers()
  self.wfile.write(base64.b64decode(data))
server=ThreadingHTTPServer(('127.0.0.1',0),Static)
url='http://127.0.0.1:'+str(server.server_port)+'/'
Thread(target=server.serve_forever,daemon=True).start()
# These fixtures never leave a disposable practice database on the loopback origin.
fixture="""async state=>{
 if(location.hostname!=='127.0.0.1'||!document.documentElement.dataset.rnd)throw Error('Practice only')
 const db=await new Promise(ok=>{let r=indexedDB.open('Naamoq-HMS-Practice');r.onsuccess=()=>ok(r.result)})
 await new Promise((ok,no)=>{
  const tx=db.transaction('hotels','readwrite')
  tx.oncomplete=ok;tx.onabort=no
  const store=tx.objectStore('hotels')
  const read=store.get('ilam-practice')
  read.onsuccess=()=>{
   const h=read.result
   if(h.property!=='Ilam Heights'||h.rooms.length!==12)throw Error('Unrecognized fixture')
   if(state==='empty'){
    h.stays=h.stays.filter(s=>s.status!=='held')
    h.rooms.forEach(r=>r.dirty=false)
   }else if(state==='extra'){
    h.rooms.push({...h.rooms[1],no:'४०१'})
   }else{
    h.stays.find(s=>s.room==='103').end=h.stays.find(s=>s.room==='204').start
   }
   store.put(h)
  }
 })
 db.close()
}"""
fault="""()=>{
 const put=IDBObjectStore.prototype.put
 IDBObjectStore.prototype.put=function(...args){
   if(this.name!=='hotels')return put.apply(this,args)
   IDBObjectStore.prototype.put=put
   throw new DOMException("Test only","QuotaExceededError")
 }
}"""
audit="""()=> {
 const issues=[], app=document.querySelector('.app')
 const visible=e=>e.offsetWidth&&e.offsetHeight
 if(document.documentElement.scrollWidth>innerWidth)issues.push('page overflow')
 for(const e of app.querySelectorAll('.fd button,.fd small,.fd h1,.fd h2,.fd b,.fd dd,.fd select,.fd label,.fd input,.fd summary,.fd span,nav button,.phoneHead button,.fdPanel strong,.fdTaskLabel,.fdState')){
  if(!visible(e))continue
  const tag=e.innerText?.trim().slice(0,42)||e.className||e.tagName
  if(e.scrollWidth>e.clientWidth+2 && e.clientWidth>0)issues.push('clip '+tag+' '+e.scrollWidth+'/'+e.clientWidth)
  if(e.getBoundingClientRect().right>innerWidth+1)issues.push('edge '+tag)
  if(innerWidth===375&&e.matches('button,input,select,summary')&&(e.offsetHeight<44||e.offsetWidth<44))issues.push('size '+tag+' '+e.offsetWidth+'x'+e.offsetHeight)
 }
 const primary=[...app.querySelectorAll('.fd button[data-variant=default]')].filter(visible)
 if(primary.length>1||primary.some(b=>!['Check in','प्रवेश दर्ता','Prabesh darta'].includes(b.innerText.trim())))issues.push('primary '+primary.map(b=>b.innerText))
 return issues
}"""
def check(browser,w,lang):
 ctx=browser.new_context(viewport=dict(width=w,height=812 if w==375 else 768),has_touch=w==375,reduced_motion='reduce')
 q=ctx.new_page()
 q.set_default_timeout(6500)
 errors=[]
 q.on('pageerror',lambda e:errors.append(str(e)))
 q.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 q.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
 q.add_init_script('localStorage.language='+json.dumps(['English','नेपाली','Roman Nepali'][lang]))
 q.goto(url)
 loc=q.locator
 tile=lambda n:loc('.fdTile[data-number="'+str(n)+'"]')
 def desk(count=12):
  loc('nav [data-route=desk]').click()
  expect(loc('.fdTile')).to_have_count(count)
  q.evaluate('document.fonts.ready')
  q.wait_for_timeout(140)
 def snap(name):
  q.mouse.move(0,0)
  q.evaluate("document.fonts.ready")
  q.wait_for_timeout(110)
  f=name+'-'+str(w)+'-'+['en','ne','roman'][lang]
  issues=q.evaluate(audit)
  if issues:
   print(f,issues,flush=True)
   reports.append((f,issues))
  q.screenshot(path=out/(f+'.png'),animations='disabled')
 q.wait_for_selector('nav [data-route=desk]')
 q.evaluate(fixture,'tasks')
 q.reload()
 desk()
 expect(loc('.fdTask')).to_have_count(3)
 expect(loc('.fdFloor')).to_have_count(3)
 assert loc('.fdHead [data-variant=default]').count()==1
 assert loc('.fdTile').last.bounding_box()['y']+loc('.fdTile').last.bounding_box()['height']<=768 if w==1280 else True
 assert loc('.fd').evaluate("e=>getComputedStyle(e).fontFamily.includes('Inter')")
 assert loc('.fdHead button[data-variant=default]').evaluate("e=>getComputedStyle(e).backgroundColor==='rgb(29, 78, 216)'")
 snap('today')
 tile(101).focus()
 q.keyboard.press('Enter')
 expect(loc('#detail')).to_be_visible()
 expect(loc('#detail .fdGuest')).to_contain_text('Anish Rai')
 expect(loc('#detail .fdBalance')).to_contain_text(['3,200','३,२००','3,200'][lang])
 if w==1280:expect(loc('#detail')).to_be_focused()
 q.keyboard.press('Escape')
 expect(tile(101)).to_be_focused()
 if w==375:tile(101).tap()
 else:tile(101).click()
 snap('occupied')
 q.keyboard.press('Escape')
 expect(tile(101)).to_be_focused()
 if w==1280:
  loc('nav .more').click()
  assert loc('aside').evaluate("e=>e.scrollHeight<=e.clientHeight+1")
  loc('nav .more').click()
 loc('.fdRooms input').fill('no match')
 expect(loc('.fdTile')).to_have_count(0)
 loc('.fdEmpty button').click()
 expect(loc('.fdTile')).to_have_count(12)
 for key in ['available','occupied','reserved','cleaning','all']:
  loc('.fdRooms select').select_option(key)
  assert loc('.fdTile').count()>0
  if key!='all':assert loc('.fdTile:not([data-state='+key+'])').count()==0
 tile(104).click()
 q.evaluate(fault)
 loc('#detail .fdActions button').first.click()
 expect(loc('#detail [role=alert]')).to_be_visible()
 expect(tile(104)).to_have_attribute('data-state','cleaning')
 expect(loc('#detail .fdActions button')).to_have_count(0)
 snap('error')
 loc('.fdError button').click()
 expect(tile(104)).to_have_attribute('data-state','available')
 q.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 ctx.set_offline(True)
 q.reload()
 desk()
 expect(tile(104)).to_have_attribute('data-state','available')
 ctx.set_offline(False)
 q.evaluate(fixture,'extra')
 q.reload()
 desk(13)
 assert loc('.fdFloor').count()==4
 loc('.fdRooms input').fill('401')
 expect(tile('४०१')).to_be_visible()
 expect(loc('.fdTile')).to_have_count(1)
 assert not errors,errors
 ctx.close()
 ctx=browser.new_context(viewport=dict(width=w,height=812 if w==375 else 768),reduced_motion='reduce')
 q=ctx.new_page()
 loc=q.locator
 q.on('pageerror',lambda e:errors.append(str(e)))
 q.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 q.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
 q.add_init_script('localStorage.language='+json.dumps(['English','नेपाली','Roman Nepali'][lang]))
 q.goto(url)
 q.wait_for_selector('nav [data-route=desk]')
 q.evaluate(fixture,'empty')
 q.reload()
 desk()
 expect(loc('.fdTask')).to_have_count(0)
 expect(loc('.fdTasks [role=status]')).to_be_visible()
 assert loc('.fdTasks [role=status]').evaluate('''e=>{
    const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect()
    return r.top>=p.top&&r.bottom<=p.bottom&&getComputedStyle(e).position==='static'
 }''')
 snap('clear')
 assert not errors,errors
 ctx.close()
 print('PASS',w,lang,'12/13 rooms, floors, tasks, keyboard, room, filters, failed write, retry, offline reload, empty state and console',flush=True)
reports=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='msedge')
  for w in [1280,375]:
   for lang in [0,1,2]:check(b,w,lang)
  b.close()
 assert not reports,reports
 print('PASS layout checks')
finally:server.shutdown()
