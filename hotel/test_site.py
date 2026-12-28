from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from functools import partial
import os
server=ThreadingHTTPServer(('127.0.0.1',5393),partial(SimpleHTTPRequestHandler,directory="cloud/site"))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 for w,h in [(1366,900),(390,844),(320,740)]:
    page=b.new_page(viewport={"width":w,"height":h},reduced_motion="reduce")
    page.goto(os.getenv("PUBLIC_URL","http://127.0.0.1:5393"))
    page.evaluate('document.fonts.ready')
    page.screenshot(path=f'output/playwright/site-{w}.png')
    if w<800:page.locator(".toggle").click()
    page.locator("#links a").first.click()
    for i in range(4):
        page.locator('#features button').nth(i).click()
        page.locator("#preview").evaluate("img=>img.decode()")
        if i==0:page.screenshot(path=f'output/playwright/public-product-{w}.png')
    page.locator(".paper input").first.fill("3")
    assert page.inner_text('output')=='Rs. 4,840'
    assert page.evaluate('document.documentElement.scrollWidth')<=w
    page.locator('summary').last.click()
    assert page.evaluate('Array.from(document.images).every(i=>i.naturalWidth>0)')
    for key in ["about","pricing","offline","faq"]:
        if w<800:page.locator(".toggle").click()
        page.locator('#links a[href="#'+key+'"]').click()
        assert page.url.endswith('#'+key)
        assert page.locator('#'+key).is_visible()
        page.wait_for_timeout(120)
        page.screenshot(path=f'output/playwright/public-{key}-{w}.png')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if key=='pricing' and w==390:page.screenshot(path="output/playwright/pricing-mobile.png")
    assert "not been announced" in page.inner_text('#pricing')
    print(w,"passed")
 b.close()
server.shutdown()
