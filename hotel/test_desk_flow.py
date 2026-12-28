"""Synthetic owner actions against the loopback staff Worker only."""
from test_views import populate,site,password,code,out
from playwright.sync_api import sync_playwright,expect
import time,os,subprocess,urllib.request

def run(p):
 api=populate()
 b=p.chromium.launch(channel="msedge")
 page=b.new_page(viewport={"width":1360,"height":900},reduced_motion="reduce")
 page.set_default_timeout(18000)
 errors=[]
 page.on("pageerror",lambda e:errors.append(str(e)))
 def click(name):page.get_by_role("button",name=name,exact=True).first.click()
 def shot(tag):
    page.wait_for_timeout(160)
    page.screenshot(path=out/(tag+".png"),animations='disabled')
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1 && [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)"),tag
 def sizes(tag):
    for width in [320,375,1360]:
        page.set_viewport_size({"width":width,"height":850})
        shot(tag+"-"+str(width))
 page.goto(site)
 page.fill("[name=pass]",password)
 click("Sign in")
 page.locator(".roomTiles button[data-room='101']").click()
 page.locator(".stayHead").wait_for()
 click("Add service charge")
 sizes("extra")
 page.keyboard.press("Escape")
 click("Edit guests")
 sizes("edit")
 page.keyboard.press("Escape")
 click("Check out")
 sizes("checkout")
 page.keyboard.press("Escape")
 click("Guest account")
 shot("bill-1360")
 page.locator("#moveStay select[name=no]").select_option("107")
 page.keyboard.press("Escape")
 page.get_by_text("Save room or date changes?",exact=True).wait_for()
 shot("move-1360")
 click("Keep editing")
 assert page.locator("#moveStay select[name=no]").input_value()=="107"
 page.set_viewport_size({"width":375,"height":850})
 page.locator("dialog.entryDialog>.title button").first.click()
 page.locator("dialog.phoneSheet .primary").click()
 page.locator(".entryDialog").wait_for(state="hidden")
 expect(page.locator(".roomBar")).to_contain_text("107",timeout=12000)
 record=next(s for s in api.send("read")["stays"] if s["room"]=="107")
 assert record["rate"]==1800 and record["payments"][0]["amount"]==500
 print("PASS owner dialogs, close, keep editing and save room transfer with unchanged rate and deposit",flush=True)
 page.locator(".roomBar button").click()
 page.locator("nav [data-route=bookings]").click()
 # Room 101 requires cleaning after the move. Use 102 before tomorrow’s reservation.
 page.locator(".slotPick").filter(has_text="102").click()
 page.locator(".phoneVacancy button").first.click()
 page.locator('fieldset input').first.fill("Example arrival")
 page.locator("dialog.entryDialog button.primary").click()
 page.locator(".ribbon.arrivals").filter(has_text="Example arrival").first.wait_for()
 page.locator("nav [data-route=overview]").click()
 page.locator(".arrivalRow").filter(has_text="Example arrival").first.click()
 page.locator(".pocket").wait_for()
 shot("arrival-375")
 click("Check in")
 page.locator(".roomPay").get_by_role("button",name="Check out",exact=True).wait_for()
 assert any(s["room"]=="102" and s["status"]=="in" for s in api.send("read")["stays"])
 assert api.send("ledger")["totals"]["cash"]==2300
 assert not errors,errors
 print("PASS book open date, find new arrival on overview, admit and verify unchanged cash total",flush=True)
 b.close()

if __name__=="__main__":
 proc=subprocess.Popen(["node","mock-cloud.mjs"],stdin=subprocess.PIPE,env=dict(os.environ,TEST_SETUP=code))
 try:
    for _ in range(300):
        if proc.poll()!=None:raise RuntimeError("emulator failed")
        try:urllib.request.urlopen(site).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:run(p)
 finally:
    proc.stdin.close();proc.wait(timeout=30)
