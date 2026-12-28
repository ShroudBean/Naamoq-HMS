from playwright.sync_api import sync_playwright
import sys,base64
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge",args=['--enable-unsafe-swiftshader'])
 tab=b.new_page(viewport={"width":1440,"height":900},reduced_motion='reduce')
 tab.set_default_timeout(20000)
 tab.on("pageerror",lambda err:print(str(err)[:300],flush=True))
 tab.on("console",lambda e:print(e.type,e.text[:230],flush=True) if e.type in ('warning','error') else None)
 tab.goto("http://127.0.0.1:5292/",wait_until='domcontentloaded')
 tab.wait_for_timeout(1200)
 tab.evaluate("document.fonts.ready")
 print(tab.locator('canvas').is_visible(),flush=True)
 def shot(name):
    tab.wait_for_timeout(360)
    tab.screenshot(path="review/"+name+".png",timeout=25000)
    print(name,flush=True)
 shot('hero')
 if len(sys.argv)>1:
    for n in range(5):
        if n:tab.locator('#next').click()
        tab.wait_for_function("n=>+document.querySelector('#count').textContent===n+1",arg=n)
        if n:shot('story'+str(n))
        if sys.argv[1]=='export':
            data=tab.evaluate("""async n=>{
              const {makeScene}=await import('/hotel.js')
              if(!window.off){
                const off=window.off=document.createElement('canvas')
                Object.defineProperties(off,{clientWidth:{value:1400},clientHeight:{value:1400}})
                window.stage=makeScene(off)
              }
              stage.render(n,0,0)
              return off.toDataURL('image/webp',.96).split(',')[1]
            }""",n)
            Path("public/hotel-"+str(n)+".webp").write_bytes(base64.b64decode(data))
    tab.locator('#next').click()
 tab.set_viewport_size({"width":375,"height":812})
 shot("phone")
 b.close()
