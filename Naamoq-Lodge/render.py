import sys,subprocess,os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
url="http://127.0.0.1:5396/"
server=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':'5396'})
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='msedge')
  for w,h in [(1440,900),(390,844),(320,640),(768,1024),(1024,768),(375,812),(1366,768)]:
   q=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
   q.on('pageerror',lambda e:print(str(e)))
   q.goto(url)
   q.evaluate("document.fonts.ready")
   def snap(key):q.screenshot(path=f'evidence/{key}-{w}.png')
   snap('home')
   if w in (1440,390,375,320):
    for sel in ['product','offline','about','pricing','faq']:
     q.locator('#'+sel).evaluate('e=>e.scrollIntoView()')
     q.wait_for_timeout(110)
     snap(sel)
    q.evaluate("window.scrollTo(0,document.body.scrollHeight)")
    snap('end')
    q.evaluate("window.scrollTo(0,0)")
    for i in [2,3]:
     q.locator('.sceneNav .next').click()
     q.wait_for_function("n=>document.querySelector('#number').textContent=='0'+n",arg=i)
     snap('scene'+str(i))
   q.close()
  b.close()
finally: server.terminate();server.wait()
