"""Only checks the public, unclaimed setup screen. Never supplies a real credential."""
from playwright.sync_api import sync_playwright
import secrets
url="https://naamoq-hotels.adventurepoke2.workers.dev"
with sync_playwright() as p:
    browser=p.chromium.launch(channel="msedge")
    for width, height, lang in [(390,844,'1'),(1366,860,'2')]:
        page=browser.new_page(viewport={'width':width,'height':height})
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_selector('[name=code]',timeout=15000)
        page.select_option('select',lang)
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=f"public-{width}.png",full_page=True)
        assert not errors,errors
        page.close()
    req=browser.new_context().request
    for path,data,status in [
        ('read',{'role':'owner'},401),
        ('setup',dict(role='owner',property='Test',count=1,code='invalid',**{'pass':secrets.token_urlsafe(24)}),403),
        ('status',{},200)
    ]:
        r=req.post(url+'/'+path,headers={'Origin':url},data=data)
        assert r.status==status,(path,r.status)
        if path=='status': assert r.json()==dict(setup=True,protectedSetup=True)
    assert req.post(url+'/status',headers={'Origin':'https://example.org'},data={}).status==403
    print("Public site loaded, two layouts, locked setup, unauthenticated and cross-origin requests refused.")
    browser.close()
