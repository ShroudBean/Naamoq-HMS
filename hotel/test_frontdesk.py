"""Only run against the isolated loopback R&D Worker and disposable browser contexts."""
import os, time, subprocess, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url = "http://127.0.0.1:5214"
out = Path("output/front-desk")
out.mkdir(parents=True,exist_ok=True)
def run(p):
    browser = p.chromium.launch(channel="msedge")
    page = browser.new_page(viewport=dict(width=1360,height=768),reduced_motion="reduce")
    page.set_default_timeout(9000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(url+"/") else route.abort())
    page.goto(url)
    def loc(css):return page.locator(css)
    def button(name):return page.get_by_role("button",name=name,exact=True)
    def tile(n):return loc('.fdTile[data-number="'+str(n)+'"]')
    def capture(name):
        page.mouse.move(0,0)
        page.evaluate("document.fonts.ready")
        page.screenshot(path=out/(name+".png"),animations="disabled")
    def size(w):
        page.set_viewport_size(dict(width=w,height=768 if w>800 else 844))
        page.wait_for_timeout(145)
    def fits(w):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
        if w>800:
            metrics=loc(".app>aside").evaluate("e=>[e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth]")
            assert metrics[0]<=metrics[1] and metrics[2]<=metrics[3],(w,metrics)
        else:
            tiny=loc(".fd button,.fd input,.fd select").evaluate_all("""list=>list.filter(b=>b.offsetWidth && (b.offsetHeight<44 || b.offsetWidth<44)).map(b=>b.outerHTML.slice(0,80))""")
            assert not tiny,tiny
    loc("nav [data-route=desk]").click()
    expect(loc(".fdFloor")).to_have_count(3)
    expect(loc(".fdTasks .fdTask")).to_have_count(3)
    expect(loc(".fdTile")).to_have_count(12)
    assert not loc(".fd progress,aside .practice").count()
    for lang in ("0","1","2"):
        size(1360)
        loc("select[aria-label=Language]").select_option(lang)
        for width in (1360,1024,820,801,375,320):
            size(width)
            fits(width)
            page.evaluate("scrollTo(0,0)")
            if width in (1360,375) or lang=="0" and width in (820,320):
                capture("desk-"+str(width)+"-"+lang)
    print("PASS 18 size/language combinations, 768px sidebar, mobile targets, three floors",flush=True)
    size(1360)
    loc("select[aria-label=Language]").select_option("0")
    loc("aside .installDemo").click()
    expect(loc(".installHelp")).to_be_visible()
    page.keyboard.press("Escape")
    loc("nav [data-route=settings]").click()
    expect(button("Reset practice data")).to_be_visible()
    loc("nav [data-route=desk]").click()
    assert not button("Reset practice data").count()
    loc(".fdSummary button").click()
    expect(loc(".fdOccupancy")).to_contain_text("In-house guests")
    loc(".fdSummary button").click()
    for key,count in (("occupied",6),("reserved",1),("cleaning",2),("available",3),("all",12)):
        loc(".fdRooms select").select_option(key)
        expect(loc(".fdTile")).to_have_count(count)
    loc(".fdRooms input").fill("Rina")
    expect(tile(204)).to_be_visible()
    expect(loc(".fdTile")).to_have_count(1)
    loc(".fdRooms input").fill("No results here")
    expect(loc(".fdTile")).to_have_count(0)
    button("Clear filters").click()
    expect(loc(".fdTile")).to_have_count(12)
    loc(".fdRooms input").focus()
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.matches('.fdTile:focus-visible') && getComputedStyle(document.activeElement).outlineStyle==='solid'")
    page.keyboard.press("Enter")
    expect(loc("#detail")).to_be_focused()
    page.keyboard.press("Escape")
    expect(tile(101)).to_be_focused()
    print("PASS filters, guest search, empty state, desktop keyboard, quiet Install and settings-only reset",flush=True)
    size(375)
    tile(101).focus()
    page.keyboard.press("Enter")
    expect(loc("dialog #detail")).to_be_visible()
    expect(loc("#detail .fdGuest")).to_contain_text("Rs. 3,200")
    assert loc("dialog.phoneSheet").evaluate("e=>e.scrollWidth<=e.clientWidth && Math.abs(innerHeight-e.getBoundingClientRect().bottom)<2")
    capture("occupied-375")
    page.keyboard.press("Escape")
    expect(tile(101)).to_be_focused()
    tile(101).click()
    button("Check out").click()
    expect(loc('dialog[data-form=checkout]')).to_be_visible()
    expect(button("Record payment & check out")).to_be_visible()
    page.keyboard.press("Escape")
    expect(tile(101)).to_have_attribute("data-state","occupied")
    tile(102).click()
    loc("#detail [data-variant=default]").click()
    expect(loc('dialog[data-form=checkin] select').first).to_have_value("102")
    page.keyboard.press("Escape")
    loc(".fdHead [data-variant=outline]").click()
    expect(loc('dialog[data-form=reserve]')).to_be_visible()
    page.keyboard.press("Escape")
    tile(101).click()
    button("Add food").click()
    expect(loc(".serviceDesk select").first).to_have_value("101")
    loc('nav [data-route=desk]').click()
    print("PASS 375px sheet, focus return, checkout cancellation, room preselection, reservation and food",flush=True)
    loc(".fdTask").first.get_by_role("button").click()
    expect(loc("dialog #detail")).to_contain_text("Rina Basnet")
    loc("#detail [data-variant=default]").click()
    expect(tile(204)).to_have_attribute("data-state","occupied")
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    page.context.set_offline(True)
    tile(104).click()
    # Fail a single browser write. Restore the original method before retrying.
    page.evaluate("""() => {
        const put=IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put=function(...args){
          if(this.name!=='hotels')return put.apply(this,args)
          IDBObjectStore.prototype.put=put
          throw new DOMException('Simulated full device','QuotaExceededError')
        }
    }""")
    button("Mark clean").click()
    expect(loc("dialog [role=alert]")).to_contain_text("Could not save")
    expect(tile(104)).to_have_attribute("data-state","cleaning")
    button("Try again").click()
    expect(tile(104)).to_have_attribute("data-state","available")
    tile(302).click()
    button("Mark clean").click()
    expect(loc(".fdTasks")).to_contain_text("No arrivals, departures or cleaning due today.")
    page.reload()
    loc('nav [data-route=desk]').click()
    expect(tile(104)).to_have_attribute("data-state","available")
    expect(tile(204)).to_have_attribute("data-state","occupied")
    expect(tile(101)).to_have_attribute("data-state","occupied")
    print("PASS reserved admission, simulated failed save, safe retry, empty Today and offline restart",flush=True)
    # Advance the isolated browser clock to make scheduled departures actionable.
    import datetime
    page.clock.set_fixed_time(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=2))
    page.reload()
    loc("nav [data-route=desk]").click()
    row=loc(".fdTask").nth(1)
    row.locator("select").select_option("103")
    row.get_by_role("button").click()
    expect(loc("dialog.entryDialog h2")).to_contain_text("103")
    expect(tile(103)).to_have_attribute("data-state","occupied")
    button("Record payment & check out").click()
    expect(tile(103)).to_have_attribute("data-state","cleaning")
    expect(button("Final statement")).to_be_visible()
    fits(375)
    page.reload()
    loc("nav [data-route=desk]").click()
    expect(tile(103)).to_have_attribute("data-state","cleaning")
    print("PASS selected departure requires payment confirmation, final statement and offline persistence",flush=True)
    size(1360)
    loc("nav [data-route=settings]").click()
    for identifier in ("४०१","WWWWWWWWW"):
        form=loc("form").filter(has=loc('input[name=number]'))
        form.locator("[name=number]").fill(identifier)
        form.locator("[name=rate]").fill("3200")
        form.locator("button").click()
        expect(form.locator("[name=number]")).to_have_value("")
    loc("nav [data-route=desk]").click()
    size(375)
    expect(loc(".fdFloor").filter(has=tile("४०१")).locator("h3")).to_have_text("Floor 4")
    expect(loc(".fdFloor").filter(has=tile("WWWWWWWWW")).locator("h3")).to_have_text("Other rooms")
    assert tile("WWWWWWWWW").evaluate("el=>el.scrollWidth<=el.clientWidth")
    loc(".fdRooms input").fill("401")
    expect(tile("४०१")).to_be_visible()
    fits(375)
    print("PASS Devanagari room number, cross-script search and long custom identifier",flush=True)
    assert not errors,errors
    browser.close()

if __name__=="__main__":
    proc=subprocess.Popen(["node","--input-type=module","-e","""
import {Miniflare} from 'miniflare'
const mf=new Miniflare({host:'127.0.0.1',port:5214,modules:true,scriptPath:'cloud/rnd.mjs',compatibilityDate:'2026-06-01',compatibilityFlags:['nodejs_compat'],durableObjects:{PRACTICE:{className:'Practice',useSQLite:true}}})
await mf.ready
process.stdin.on('end',async()=>{await mf.dispose();process.exit(0)}).resume()
"""],stdin=subprocess.PIPE)
    try:
        for _ in range(200):
            if proc.poll()!=None:raise RuntimeError("Worker startup failed")
            try:urllib.request.urlopen(url).close();break
            except OSError:time.sleep(.1)
        else:raise RuntimeError("Worker startup timeout")
        with sync_playwright() as p:run(p)
        subprocess.run(["python","-X","utf8","test_rnd.py"],env=dict(os.environ,HMS_RND_LOOPBACK="1"),check=True)
    finally:
        proc.stdin.close();proc.wait(timeout=30)
