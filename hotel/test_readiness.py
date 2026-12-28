"""Accessibility and power-loss simulations. Do not target a hosted property."""
import os,tempfile,subprocess,time,urllib.request,json
from playwright.sync_api import sync_playwright
from pathlib import Path
from test_scope import Client,code,password,site
from audit_proof import verify
proc=subprocess.Popen(["node","mock-cloud.mjs"],stdin=subprocess.PIPE,env=dict(os.environ,TEST_SETUP=code))
def run(p):
 b=p.chromium.launch(channel="msedge")
 o=b.new_page(viewport={"width":375,"height":812},reduced_motion="reduce")
 o.set_default_timeout(12000)
 errors=[]
 o.on("pageerror",lambda e:errors.append(str(e)))
 o.on("dialog",lambda d:d.accept())
 def click(text):o.get_by_role('button',name=text,exact=True).first.click()
 def show(text):o.get_by_text(text,exact=True).first.wait_for()
 def summary(text):o.locator("summary").filter(has_text=text).first.click()
 def fits():assert o.evaluate('document.documentElement.scrollWidth<=innerWidth'),o.url
 o.goto(site)
 o.locator(".entryOptions summary").first.wait_for()
 o.keyboard.press('Tab')
 assert o.evaluate("document.activeElement.tagName!=='BODY' && document.activeElement.matches(':focus-visible')")
 assert o.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
 summary('Create a test workspace')
 f=o.locator('.entryOptions form').first
 f.locator('[name=property]').fill("Fictional training")
 for field in ['secret','match']:f.locator('[name='+field+']').fill(password)
 fits()
 f.get_by_role('button').click()
 o.wait_for_url('**/*workspace=trial-*&outlet=main')
 o.locator('.sync.live').first.wait_for()
 fits()
 o.locator("nav .more").click()
 click("Settings")
 summary("Account & outlets")
 fits()
 summary("Devices & recovery")
 show("This session")
 fits()
 summary("Subscription preview")
 click("Simulate a subscription request")
 show("Request recorded locally")
 click("Return to pilot")
 show("Pilot access")
 print("PASS phone trial, keyboard entry, device list and simulated subscription lifecycle",flush=True)
 summary("Service & billing checks")
 o.locator("details[open] > p").filter(has_text="Tax filing is disabled").first.wait_for()
 fits()
 with o.expect_download() as event:click('Download verification records')
 data=json.loads(Path(event.value.path()).read_text(encoding="utf-8"))
 assert data['workspace'].startswith("trial-") and 'offlineKey' not in str(data)
 verify(**data)
 o.locator("summary").filter(has_text="Service & billing checks").first.scroll_into_view_if_needed()
 o.screenshot(path="output/playwright/v07-service.png")
 o.set_viewport_size({"width":1280,"height":920})
 for value,label in [('1','उपकरण र पुनःप्राप्ति'),('2','Device ra recovery'),('0','Devices & recovery')]:
    o.locator('[aria-label=Language]').first.select_option(value)
    show(label)
    assert o.evaluate("document.documentElement.lang")==["en","ne","ne-Latn"][int(value)]
    fits()
 print("PASS service evidence download and offline verification, three language settings",flush=True)
 click("Front desk")
 o.evaluate("navigator.serviceWorker.ready.then(()=>true)")
 o.evaluate("Object.defineProperty(navigator.storage,'estimate',{configurable:true,value:async()=>({quota:102400,usage:102390})})")
 o.context.set_offline(True)
 click("Check in")
 o.locator("fieldset input").first.fill("Fictional capacity")
 o.locator("dialog button.primary").click()
 show("Space is low. Check storage before saving.")
 o.reload();click("Front desk")
 o.locator(".sync.disconnected").first.wait_for()
 assert "Fictional capacity" not in o.locator("body").inner_text()
 click("Check in")
 o.locator("fieldset input").first.fill("Fictional restart")
 o.locator("dialog button.primary").click()
 o.locator(".sync.queuedLocal").first.wait_for()
 o.locator(".pendingDesk summary").click()
 o.reload();click("Front desk")
 show("Fictional restart")
 o.context.set_offline(False)
 o.locator(".sync.live").first.wait_for()
 o.reload();click("Front desk")
 show("Fictional restart")
 print("PASS simulated storage pressure, outage, local restart and reconnect",flush=True)
 # Simulate waking after inactivity without replacing browser timers during navigation.
 o.evaluate("""() => {
    const prior = Date.now.bind(Date)
    Date.now = () => prior() + 901000
    document.dispatchEvent(new Event('visibilitychange'))
 }""")
 o.get_by_role("button",name="Sign in",exact=True).wait_for()
 assert "Fictional restart" not in o.locator("body").inner_text()
 print("PASS simulated 15-minute idle lock and cleared display",flush=True)
 assert not errors,errors
 b.close()
try:
 for i in range(300):
    if proc.poll()!=None:raise RuntimeError('failed emulator')
    try:urllib.request.urlopen(site).close();break
    except OSError:time.sleep(.12)
 with sync_playwright() as p:run(p)
finally:
 proc.stdin.close();proc.wait(timeout=30)
