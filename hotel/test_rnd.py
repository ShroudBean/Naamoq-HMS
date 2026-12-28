"""Uses disposable browser profiles and only the R&D site."""
from playwright.sync_api import sync_playwright
import os
URL='http://127.0.0.1:5214' if os.environ.get('HMS_RND_LOOPBACK')=='1' else 'https://naamoq-rnd.adventurepoke2.workers.dev'
with sync_playwright() as p:
    b=p.chromium.launch(channel="msedge")
    a=b.new_context(viewport={"width":390,"height":844})
    q=a.new_page()
    errors=[]
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.on('request',lambda r:errors.append(r.method) if r.method!='GET' else None)
    q.set_default_timeout(12000)
    q.goto(URL)
    q.locator("nav [data-route=desk]").click()
    q.locator('.fdTile').first.wait_for()
    assert not q.locator('.auth').count()
    assert q.locator('.installDemo').is_visible()
    q.evaluate("Promise.race([navigator.serviceWorker.ready.then(()=>true),new Promise((_,reject)=>setTimeout(()=>reject(Error('no service worker')),12000))])")
    assert a.request.post(URL+'/read',data={'role':'owner'}).status==404
    assert a.request.get(URL+'/manifest.webmanifest').json()['display']=='standalone'
    q.screenshot(path="output/playwright/rnd-test.png")
    a.set_offline(True)
    q.reload()
    q.locator("nav [data-route=desk]").click()
    q.locator('.fdTile').first.wait_for()
    q.locator('.fdHead [data-variant=default]').click()
    q.locator('fieldset input').first.fill('RND offline example')
    q.locator('dialog button.primary').click()
    q.get_by_text("RND offline example",exact=True).first.wait_for()
    q.reload()
    q.locator("nav [data-route=desk]").click()
    q.get_by_text("RND offline example",exact=True).first.wait_for()
    tab=b.new_page()
    tab.goto(URL)
    tab.locator("nav [data-route=desk]").click()
    tab.locator('.fdTile').first.wait_for()
    assert "RND offline example" not in tab.inner_text('body')
    assert not errors,errors
    print("Passwordless startup, offline check-in, persistence, separate devices, no hotel API, no writes to server passed")
    b.close()
