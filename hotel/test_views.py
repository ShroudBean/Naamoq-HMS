"""Render the signed-in application against an isolated, populated staff Worker."""
import datetime,os,time,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_scope import Client,uid,code,password,site
today=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5,minutes=45))).date()
out=Path("output/views09")
out.mkdir(parents=True,exist_ok=True)
def populate():
 a=Client()
 a.send("setup",{"property":"Ilam Heights","count":12,"pass":password,"code":code})
 h=a.send("read");v=1
 for i,r in enumerate(h["rooms"]):
    r["type"]=["standard","twin","deluxe"][i//4]
    r["rate"]=[1800,2300,2900][i//4]
 v=a.send("save",action="settings",version=v,hotel=h,requestId=uid())["version"]
 h=a.send("read")
 for p in h["stock"]:p["stockLeft"]=45
 v=a.send("save",action="stock",version=v,hotel=h,requestId=uid())["version"]
 for no,name,mode in [(101,"Anish Rai","in"),(103,"Nima Sherpa","reserve"),(104,"Karuna Shah","clean"),(106,"Riya Gurung","in"),(108,"Samir Joshi","in"),(109,"Yangchen Lama","reserve"),(110,"Nabin Rai","in"),(102,"Mira Joshi","later"),(105,"Asha Tamang","later"),(111,"Ben Hall","later"),(112,"Tara Shah","later")]:
    g=dict(name=name,age="28",address="Pokhara",phone="",doc="",origin="Kathmandu",nation="Nepal",foreign=False,relation="")
    start=today+datetime.timedelta(days={102:1,105:2,111:3,112:4}.get(no,0))
    h=a.action("book",[str(no),[g],str(start),str(start+datetime.timedelta(days=2+no%3)),mode in ("reserve","later")],v)
    sid=h["stays"][-1]["id"];v=h["version"]
    if no==101:
       v=a.action("order",[sid,{"tea":2,"momo":1}],v)["version"]
       v=a.action("deposit",[sid,500,"cash"],v)["version"]
    if mode=="clean":
       v=a.action("checkout",[str(no),"cash",str(today),""],v,stay=sid,total=1800)["version"]
 for role in ["desk","kitchen","tasks"]:a.send("staff",{"username":"sample","staff":role,"pass":password})
 return a

def run(p):
 populate()
 b=p.chromium.launch(channel="msedge")
 page=b.new_page(viewport={"width":1360,"height":900},reduced_motion='reduce')
 page.set_default_timeout(36000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def click(label):page.get_by_role("button",name=label,exact=True).first.click()
 def size(w,h):
    page.set_viewport_size(dict(width=w,height=h))
    page.wait_for_timeout(170)
 def capture(name,top=True):
    page.mouse.move(1,1)
    page.evaluate("document.fonts.ready")
    contrast=page.evaluate(r"""() => {
      const lum=c=>c.match(/[0-9.]+/g).slice(0,3).map(x=>x/255).reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0)
      return [...document.querySelectorAll('.app>aside nav button')].filter(b=>b.offsetWidth).map(b=>{
        let bg=getComputedStyle(b).backgroundColor
        if(bg==='rgba(0, 0, 0, 0)')bg='rgb(249,251,250)'
        const a=lum(getComputedStyle(b).color),z=lum(bg);return (Math.max(a,z)+.05)/(Math.min(a,z)+.05)
      })
    }""")
    assert all(c>=4.5 for c in contrast),(name,contrast)
    assert page.evaluate("""[...document.querySelectorAll('.app>aside nav')].every(n=>!n.offsetWidth||n.scrollWidth<=n.clientWidth+1)"""),("nav clipped",name)
    if top:page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(160)
    page.screenshot(path=out/(name+'.png'),animations='disabled')
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),name
    tiny=page.evaluate("""Array.from(document.querySelectorAll('button,select')).filter(el=>el.checkVisibility() && !el.disabled && !el.closest('[inert]') && !el.closest('details:not([open])') && el.offsetWidth && el.offsetHeight && Math.min(el.offsetWidth,el.offsetHeight)<24).map(x=>x.className)""")
    assert not tiny,(name,tiny)
 page.goto(site)
 page.locator(".auth input[name=pass]").wait_for()
 for w in [320,375,1360]:
    size(w,850);capture("sign-in-"+str(w))
 for w in [320,1360]:
    size(w,900)
    forms=page.locator(".auth details > summary")
    for i in range(forms.count()):
        forms.nth(i).click()
        forms.nth(i).scroll_into_view_if_needed()
        capture("access-"+str(i)+"-"+str(w),False)
        forms.nth(i).click()
 page.fill("[name=pass]",password)
 click("Sign in")
 page.locator(".sync.live").first.wait_for()
 routes="overview bookings register desk food kitchen tasks stock cashier reports settings".split()
 def route(key):
    if page.viewport_size['width']<=800 and key not in routes[:4]:page.locator("nav .more").click()
    page.locator('[data-route='+key+']:visible').click()
    page.locator('.app[data-page='+key+']').wait_for()
 for w in [1360,375,320,820]:
    size(w,900 if w>800 else 850)
    for key in routes:
        route(key)
        capture(key+'-'+str(w))
    if w in (320,1360):
        details=page.locator(".workspace details > summary,details.archive>summary")
        for i in range(details.count()):
            el=details.nth(i)
            el.click()
            el.evaluate("e=>e.scrollIntoView({block:'start'})")
            capture('account-'+str(i)+'-'+str(w),False)
            el.click()
    print('PASS all 11 routes',w,flush=True)
 size(1360,900);route('overview')
 assert page.locator('.bars button').count()==7
 page.locator('.bars button').first.click()
 assert page.locator('.bars button').first.get_attribute("aria-pressed")=="true"
 page.locator('.nightGraph select').select_option('count')
 assert page.locator('.nightGraph h2').inner_text()=='Booked nights'
 page.locator('.metric.arrivals').click()
 assert page.locator('.ribbon.arrivals').count()==2 and not page.locator('.ribbon.houseNow').count()
 page.locator('.weekFilter button').first.click()
 page.locator('.ribbon.houseNow').first.click()
 page.locator('.stayHead').wait_for()
 page.keyboard.press("Control+k")
 page.locator("dialog.finder input").fill("Anish")
 page.locator('dialog.finder>button').first.click()
 page.locator('.stayHead').wait_for()
 route("desk")
 page.locator(".fdTile").first.click();click("Room details")
 page.locator(".stayHead").wait_for()
 capture("room-wide")
 for width,height in [(375,850),(320,740)]:
    size(width,height)
    page.locator(".pocket").wait_for()
    capture("room-"+str(width))
    page.locator(".peopleSheet summary").click()
    capture("guest-"+str(width))
    page.locator(".peopleSheet summary").click()
    click("Guest account")
    page.locator("dialog .folio").first.wait_for()
    capture("bill-"+str(width))
    page.locator("#moveStay select[name=no]").select_option("107")
    page.locator("dialog.entryDialog>.title button").first.click()
    page.get_by_text("Save room or date changes?",exact=True).wait_for()
    capture("move-"+str(width))
    click("Discard changes")
    page.locator("dialog.entryDialog").wait_for(state="hidden")
    assert page.locator(".roomBar").inner_text().find("101")>=0
    click("Guest account")
    assert page.locator("#moveStay select[name=no]").input_value()=="101"
    page.keyboard.press("Escape")
    page.locator(".roomBar button").click()
    page.locator(".fdHead").wait_for()
    capture("desk-"+str(width))
    assert page.evaluate("""Array.from(document.querySelectorAll('.fdTile,nav button,.fdRooms select,.fdHead button')).filter(el=>el.offsetWidth).every(x=>x.offsetHeight>=44 && x.offsetWidth>=44)""")
    if width==375:page.locator(".fdTile").first.click();click("Room details")
 print("PASS 375 and 320 desk, stay, guest and bill, main controls at least 44 px",flush=True)
 for lang in ['1','2','0']:
    page.locator(".propertyMenu").click()
    page.locator("dialog select").first.select_option(lang)
    page.keyboard.press("Escape")
    for key in ["overview","bookings","desk"]:
        route(key);capture(key+"-language-"+lang)
    assert page.evaluate('document.documentElement.lang')==['en','ne','ne-Latn'][int(lang)]
 for w in [320,375,1360]:
    size(w,850);route('overview')
    page.locator('.openSearch:visible,.findMobile:visible').first.click()
    page.locator('.finder input').fill("Anish");capture("find-"+str(w))
    page.keyboard.press("Escape")
    route('bookings')
    if w<=375:
        page.locator(".slotPick").first.click()
        page.locator(".phoneVacancy button").first.click()
        page.locator("dialog input[type=date]").first.wait_for()
        page.keyboard.press("Escape")
    click("New reservation")
    capture("new-"+str(w));page.keyboard.press("Escape")
    route("desk")
    page.locator(".fdHead [data-variant=default]:visible").first.click()
    capture("checkin-"+str(w));page.keyboard.press("Escape")
 assert not errors,errors
 print("PASS chart, reservation filter, guest lookup, mobile languages and forms",flush=True)
 page.close()
 for role in ["desk","tasks","kitchen"]:
    page=b.new_page(viewport={"width":1360,"height":900},reduced_motion="reduce")
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(site)
    page.select_option("[name=role]",role)
    page.fill("[name=username]","sample")
    page.fill("[name=pass]",password)
    click("Sign in")
    page.locator(".sync.live").first.wait_for()
    for w in [1360,375,320]:
        size(w,850)
        if role=="desk":
            assert page.locator("nav [data-route]").count()==4
            for key in ["overview","bookings","desk","food"]:
                page.locator("nav [data-route="+key+"]").click()
                capture("staff-"+key+"-"+str(w))
        else:
            capture("staff-"+role+"-"+str(w))
            assert "Anish Rai" not in page.inner_text('body')
    page.close()
 assert not errors, errors
 print("PASS staff desk, kitchen and housekeeping at 3 widths",flush=True)
 b.close()
if __name__=="__main__":
 proc=subprocess.Popen(["node","mock-cloud.mjs"],stdin=subprocess.PIPE,env=dict(os.environ,TEST_SETUP=code))
 try:
    for i in range(300):
        if proc.poll()!=None:raise RuntimeError("emulator failed")
        try:urllib.request.urlopen(site).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:run(p)
 finally:
    proc.stdin.close();proc.wait(timeout=30)
