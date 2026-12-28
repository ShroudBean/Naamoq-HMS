from pathlib import Path
from html.parser import HTMLParser
import sys,os,subprocess,zipfile,tempfile,hashlib,requests,time
from playwright.sync_api import sync_playwright
out=Path('evidence')
live='--live' in sys.argv
target='https://naamoq-lodge-82c9.azurewebsites.net/' if live else 'http://127.0.0.1:5398/'
archive=Path('Naamoq-Lodge-preview.zip')
if not live:
 with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as zip:
  for f in [Path('server.js'),*sorted(Path('public').glob('*'))]:
   assert f.suffix in ('.html','.css','.js','.webp','.woff2','.svg','.txt')
   zip.write(f,f.as_posix())
z=zipfile.ZipFile(archive)
print(target,hashlib.sha256(archive.read_bytes()).hexdigest(),flush=True)
if not live:
 folder=tempfile.TemporaryDirectory()
 z.extractall(folder.name)
 server=subprocess.Popen(['node','server.js'],cwd=folder.name,env={**os.environ,'PORT':'5398'})
 time.sleep(.5)
def check():
 class Links(HTMLParser):
  def __init__(self):
   super().__init__()
   self.links=set()
   self.ids=set()
  def handle_starttag(self,tag,attrs):
   attrs=dict(attrs)
   if tag=='a':self.links.add(attrs['href'])
   if 'id' in attrs:
    assert attrs['id'] not in self.ids,attrs
    self.ids.add(attrs['id'])
 page=Links()
 page.feed(z.read('public/index.html').decode('utf8'))
 assert all(link[1:] in page.ids for link in page.links if link.startswith('#'))
 assert {i for i in page.links if i.startswith('https://')}=={'https://naamoq-hotels.adventurepoke2.workers.dev','https://naamoq-rnd.adventurepoke2.workers.dev'}
 print('PASS unique IDs, page anchors and external destinations',flush=True)

 with requests.Session() as session:
  names=[n for n in z.namelist() if n.startswith('public/')]
  for n in names:
   r=session.get(target+('' if n=='public/index.html' else n[7:]),timeout=60)
   assert r.status_code==200 and z.read(n)==r.content,(n,r.status_code)
  print('PASS',len(names),'matching assets',flush=True)
 with sync_playwright() as p:
  b=p.chromium.launch(channel='msedge')
  errors=[]
  contexts={}
  for w,h in [(375,812),(1440,900),(320,640),(360,740),(390,844),(430,880),(580,880),(698,940),(768,1024),(820,900),(932,430),(1024,768),(1280,720),(1366,768),(1920,1080)]:
   touch=w<=960
   if touch not in contexts: contexts[touch]=b.new_context(has_touch=touch,reduced_motion='reduce')
   q=contexts[touch].new_page()
   q.set_viewport_size({'width':w,'height':h})
   q.on('pageerror',lambda e:errors.append(str(e)))
   q.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
   q.set_default_timeout(20000 if live else 5500)
   q.goto(target,wait_until='load',timeout=60000 if live else 15000)
   q.evaluate('document.fonts.ready')
   def snap(name):
    if w in [375,390,1440,768,320,1366]:
     q.screenshot(path=out/(('live-' if live else 'test-')+name+'-'+str(w)+'.png'))
   def test():
    problems=q.evaluate("""()=>Array.from(document.querySelectorAll('button,a,summary,input')).filter(e=>e.offsetWidth).filter(e=>{const r=e.getBoundingClientRect();return r.left< -1||r.right>innerWidth+1||r.height<43||r.width<43}).map(e=>[e.innerText||e.className,e.offsetWidth,e.offsetHeight])""")
    assert not problems,(w,problems)
    assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
   test()
   snap('home')
   if w in (375,1440):q.screenshot(full_page=True,path=out/(('live' if live else 'test')+'-full-'+str(w)+'.png'))
   def swipe(area,dx):
    bb=q.locator(area).bounding_box()
    x,y=bb['x']+bb['width']*.5,max(150,min(h-70,bb['y']+bb['height']*.5))
    c=q.context.new_cdp_session(q)
    for kind,offset in [('touchStart',0),('touchMove',dx*.5),('touchMove',dx),('touchEnd',dx)]:c.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x+offset,'y':y}]})
    c.detach()
   for i in (2,3):
    if w==375 and i==2:swipe('.hero',-100)
    else:q.locator('.sceneNav .next').click()
    q.wait_for_function("n=>document.querySelector('#number').textContent=='0'+n",arg=i)
    test()
    if w in [375,1440]:snap('scene'+str(i))
   q.locator('#explore').click()
   assert q.locator('.preview').get_attribute('data-mode')=='food'
   q.locator('#features button').first.focus()
   q.keyboard.press('ArrowRight')
   assert q.locator('.preview').get_attribute('data-mode')=='rooms'
   if w==375:
    q.locator('.gallery').evaluate("e=>e.scrollIntoView({block:'center'})")
    swipe('.gallery',-100)
    q.wait_for_selector('.preview[data-mode=register]')
    assert not q.locator('dialog').is_visible()
   for key in ('desk','rooms','register','food','bill'):
    q.locator('button[data-img='+key+']').click()
    q.locator('#preview').evaluate('e=>e.decode()')
    assert q.locator('.preview').get_attribute('href').endswith(key+'.webp')
    test()
    if key==('rooms' if w<701 else 'desk'):
     q.locator('.suite').evaluate("e=>e.scrollIntoView({block:'center'})")
     snap('product')
   q.locator('.galleryNav .next').click()
   assert q.locator('.preview').get_attribute('data-mode')=='desk'
   q.locator('#enlarge').click()
   q.locator('#zoom').click()
   assert q.locator('.viewer').evaluate('e=>e.scrollWidth>e.clientWidth')
   q.keyboard.press('Escape')
   assert q.evaluate("document.activeElement.id=='enlarge'")
   q.locator('.preview').click()
   q.locator('button#close').click()
   assert not q.locator('dialog').is_visible()
   q.locator('#field0').fill('3')
   assert q.inner_text('output')=='Rs. 4,840'
   q.locator('button[aria-label="Increase ilam tea"]').click()
   assert q.inner_text('output')=='Rs. 4,910'
   q.locator('#field2').fill('6000')
   assert q.inner_text('output')=='Rs. 390' and q.inner_text('#balanceLabel')=='Refund'
   q.locator('#field0').fill('0')
   assert 'Check' in q.inner_text('#balanceLabel')
   q.locator('#reset').click()
   assert q.inner_text('output')=='Rs. 3,040'
   if w in (375,1440):
    q.locator('.paper').evaluate("e=>e.scrollIntoView({block:'center'})")
    snap('checkout')
    q.locator('#about .textLink').click()
    assert q.locator('.preview').get_attribute('data-mode')=='register'
   if w<=960:
    q.locator('.toggle').click()
    assert q.locator('#links').is_visible()
    q.keyboard.press('Escape')
    assert not q.locator('#links').is_visible()
    q.locator('.toggle').click()
    test()
   q.locator('#links a[href="#faq"]').click()
   q.locator('summary').last.click()
   assert 'pilot testing' in q.locator('details').last.inner_text()
   assert 'not been announced' in q.inner_text('#pricing')
   q.locator('.top').click()
   assert q.url.endswith('#home')
   test()
   q.close()
   print('PASS',w,h,flush=True)
  for js in (False,True):
   q=b.new_page(viewport={'width':390,'height':844},java_script_enabled=js)
   q.goto(target)
   if not js:
    assert q.locator('#links').is_visible() and all(e.is_visible() for e in q.locator('#features p').all())
   else:
    q.locator('.sceneNav .next').click()
    q.wait_for_selector('picture:nth-child(2).active')
    q.wait_for_timeout(700)
    q.locator('#explore').click()
    q.wait_for_timeout(1300)
    assert q.evaluate('scrollY>0')
   q.close()
  b.close()
  assert not errors,errors[:3]
  print('PASS motion, static HTML, key and touch controls, bill, links, overflow and browser errors')
try:check()
finally:
 if not live: server.terminate();server.wait();folder.cleanup()
