from playwright.sync_api import sync_playwright,expect
from contextlib import contextmanager
from pathlib import Path
from zipfile import ZipFile
from tempfile import TemporaryDirectory
from urllib.request import urlopen
import subprocess,time,sys,json,os
public='https://naamoq-hotel-tour-82c9.azurewebsites.net'
live='--live' in sys.argv
archive=Path('artifacts/naamoq-hotel-tour.zip')
out=Path('review')/('live' if live else 'local')
out.mkdir(exist_ok=True)
@contextmanager
def preview():
 if live:
    yield public
    return
 with TemporaryDirectory() as tmp:
    with ZipFile(archive) as z:z.extractall(tmp)
    proc=subprocess.Popen(['node','server.js'],cwd=tmp,env={k:v for k,v in os.environ.items() if k.lower()!='port'})
    try:
        time.sleep(.6)
        assert proc.poll()==None
        yield 'http://127.0.0.1:5293'
    finally:
        proc.terminate()
        proc.wait()

with preview() as url,sync_playwright() as p:
 with ZipFile(archive) as z:
    for f in z.namelist():
        if not f.startswith('public/'):continue
        with urlopen(url+'/'+f[7:],timeout=85) as r:
            assert r.status==200 and r.read()==z.read(f),f
            assert "frame-ancestors 'none'" in r.headers['Content-Security-Policy']
    print('PASS all',len(z.namelist())-1,'public assets byte identical',flush=True)
 b=p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
 errors=[]
 def load(w,h,js=True,webgl=True,reduce=False,mobile=False):
    q=b.new_page(viewport=dict(width=w,height=h),java_script_enabled=js,has_touch=mobile,is_mobile=mobile,reduced_motion="reduce" if reduce else "no-preference")
    q.set_default_timeout(20000)
    if not webgl:q.add_init_script("delete window.WebGL2RenderingContext")
    q.on('pageerror',lambda e:errors.append(str(e)[:120]))
    q.on('console',lambda e:errors.append(e.text[:180]) if e.type=='error' else None)
    q.on('request',lambda r:errors.append('Outbound '+r.url) if not r.url.startswith((url+'/', 'data:','blob:')) else None)
    q.goto(url+'/',timeout=85000)
    q.evaluate("document.fonts.ready")
    if webgl and js:
        q.locator("#drag").wait_for()
    return q
 def chapter(q,n):
    expect(q.locator("#count")).to_have_text('0'+str(n+1))
    expect(q.locator(".active")).to_have_count(1)
    q.wait_for_function("""n=>Math.abs(scrollY-document.querySelectorAll('main section')[n].offsetTop)<2 && Number(getComputedStyle(document.querySelector('.active')).opacity)>.998""",arg=n)
 def shot(q,name):
    q.wait_for_timeout(260)
    q.screenshot(path=out/(name+'.png'),timeout=30000)
 def layout(q):
    return q.evaluate("""()=>{
        const box=s=>document.querySelector(s).getBoundingClientRect()
        const a=box('.active'),nav=box('nav'),head=box('header'),bottom=box('footer'),brand=box('.brand')
        const c=box('.visual')
        const issues=[]
        if(document.documentElement.scrollWidth>innerWidth+1)issues.push('horizontal scroll')
        if(nav.left-brand.right<3)issues.push('navigation gap '+(nav.left-brand.right))
        if(a.top<head.bottom+1)issues.push('copy top '+(a.top-head.bottom))
        if(a.bottom>bottom.top+1)issues.push('copy bottom '+(a.bottom-bottom.top))
        if(c.width>innerWidth*.8 && a.bottom>c.top+Math.max(0,(c.height-c.width)/2)+c.width*.06)issues.push('scene overlap '+(a.bottom-c.top))
        return issues
    }""")
 def cap(q):return q.locator('canvas').screenshot(timeout=25000)
 q=load(1440,900)
 chapter(q,0)
 q.wait_for_timeout(1200)
 shot(q,'hotel')
 before=cap(q)
 q.mouse.move(1000,450);q.mouse.down();q.mouse.move(1140,433,steps=6);q.mouse.up()
 assert cap(q)!=before,'drag did not change scene'
 q.locator('canvas').focus()
 q.keyboard.press("Home")
 q.locator('.copy.active a').click()
 chapter(q,1)
 shot(q,'lobby')
 q.mouse.wheel(0,120)
 chapter(q,2)
 shot(q,'rooms')
 q.keyboard.press('PageDown');chapter(q,3)
 shot(q,'cafe')
 q.locator('#next').click();chapter(q,4)
 shot(q,'checkout')
 assert q.locator(".active a").get_attribute('href')=='https://naamoq-compare-82c9.azurewebsites.net/redesign/'
 q.locator('#next').click();chapter(q,0)
 q.locator('#menu').click();q.keyboard.press('Escape')
 expect(q.locator('#links')).to_be_hidden()
 q.locator("#menu").click();q.locator("#links a").nth(2).click()
 chapter(q,2)
 print("PASS interactive 3D, drag, CTA, wheel, PageDown, arrows, menu, return to top and demo destination",flush=True)
 q.close()
 q=load(375,812,reduce=True,mobile=True)
 chapter(q,0)
 shot(q,'phone')
 q.locator('.active a').tap();chapter(q,1)
 q.locator('#next').tap();chapter(q,2)
 shot(q,'phone-rooms')
 q.locator('#back').tap();chapter(q,1)
 touch=q.context.new_cdp_session(q)
 def gesture(start,end):
    x,y=start
    for i in range(10):
        args={'type':'touchStart' if i==0 else 'touchMove','touchPoints':[{'x':x+(end[0]-x)*i/9,'y':y+(end[1]-y)*i/9}]}
        touch.send("Input.dispatchTouchEvent",args)
        q.wait_for_timeout(35)
    q.wait_for_timeout(150)
    touch.send("Input.dispatchTouchEvent",{'type':'touchEnd','touchPoints':[]})
 before=cap(q)
 gesture((123,562),(256,562))
 assert cap(q)!=before
 chapter(q,1)
 gesture((197,685),(197,179))
 chapter(q,2)
 print('PASS horizontal touch rotation and vertical swipe on canvas',flush=True)
 q.locator('#motion').tap()
 expect(q.locator('#motion')).to_have_attribute('aria-label','Reduce motion')
 q.close()
 print('PASS mobile touch controls and reduced motion',flush=True)
 q=load(375,812,webgl=False,reduce=True)
 expect(q.locator("canvas")).to_be_hidden()
 problems=[]
 sizes=[(320,568),(375,667),(375,812),(390,844),(430,932),(768,1024),(820,800),(844,390),(667,375),(1024,768),(1366,768),(1920,1080)]
 for w,h in sizes:
    q.set_viewport_size(dict(width=w,height=h))
    q.wait_for_timeout(120)
    for n in range(5):
        q.evaluate("n=>scrollTo({top:document.querySelectorAll('section')[n].offsetTop,behavior:'instant'})",n)
        chapter(q,n)
        expect(q.locator("#poster")).to_have_attribute('src','/hotel-'+str(n)+'.webp')
        issue=layout(q)
        if (w,h,n) in [(320,568,4),(375,667,4),(768,1024,0),(844,390,0)]:
            shot(q,'checked-%s-%s-%s'%(w,h,n))
        if issue:
            problems.append((w,h,n,issue))
            if len(problems)<8:shot(q,'issue-%s-%s-%s'%(w,h,n))
 print('Sizes checked',len(sizes)*5,'issues',problems,flush=True)
 q.close()
 q=load(375,812,js=False,webgl=False)
 assert q.locator('section').count()==5 and q.locator('.still').count()==5
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth')
 shot(q,'static')
 q.close()
 b.close()
 assert not errors,errors
 assert not problems,problems
 print('PASS no WebGL, no scripts, no browser errors or unexpected requests',flush=True)

