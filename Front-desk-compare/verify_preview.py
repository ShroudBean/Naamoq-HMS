from pathlib import Path
import sys, zipfile, urllib.request, hashlib
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parent
site=sys.argv[1].rstrip("/")
assert site.startswith("https://naamoq-compare-82c9") or site=='http://127.0.0.1:5285'
with zipfile.ZipFile(root/"comparison-f1.zip") as z:
    for file in z.namelist():
        if file=='server.js':continue
        with urllib.request.urlopen(site+'/'+file,timeout=75) as resp:
            assert resp.status==200
            assert "connect-src 'none'" in resp.headers["Content-Security-Policy"]
            assert resp.read()==z.read(file),file
    print('PASS 15 file contents and policy',flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge')
    raw=urllib.request.urlopen(site+'/redesign/',timeout=45).read().decode()
    for word in ('Front desk','Today','Check in','Rooms to clean','Floor 3','Anish Rai','Rs. 3,200','/redesign/desktop.png','/redesign/mobile.png'):
        assert word in raw,word
    assert raw.count('class="fdTile"')==12
    reader=b.new_page(java_script_enabled=False,viewport={"width":1440,"height":900})
    for key in ('redesign','redesign/review'):
        for width in (1440,375):
            reader.set_viewport_size(dict(width=width,height=900 if width>800 else 812))
            r=reader.goto(site+'/'+key+'/')
            assert r.status==200
            assert reader.evaluate('document.documentElement.scrollWidth<=innerWidth'),(key,width)
            assert 'Front desk' in reader.locator('body').inner_text()
            if key=='redesign':
                expect(reader.locator('.fdTile')).to_have_count(12)
                expect(reader.locator(".fdTasks")).to_be_visible()
                expect(reader.locator("nav button.chosen")).to_be_visible()
                expect(reader.locator("nav button:visible")).to_have_count(5 if width==375 else 11)
                expect(reader.locator('.fdTile').last).to_be_visible()
                expect(reader.locator('.fdPanel')).to_have_count(1)
                assert reader.locator('.fdPanel').is_visible()==(width>800)
            else:
                expect(reader.locator('tbody tr')).to_have_count(12)
                assert reader.locator("script").count()==0
                assert reader.evaluate("Array.from(document.images).every(img=>img.complete&&img.naturalWidth>0)")
            reader.screenshot(path=root/('static-'+key.replace('/','-')+'-'+str(width)+'.png'))
    reader.close()
    print("PASS raw HTML, script-disabled desktop and phone, 12 room records, both images",flush=True)
    tab=b.new_page(viewport={'width':1480,'height':900})
    tab.set_default_timeout(18000)
    problems=[]
    tab.on('pageerror',lambda e:problems.append(str(e)[:200]))
    tab.on('request',lambda r:problems.append(r.method) if r.method!='GET' or not r.url.startswith((site+'/',"data:","blob:")) else None)
    tab.goto(site+'/')
    old=tab.frame_locator("#previous iframe")
    new=tab.frame_locator("#redesign iframe")
    expect(old.locator('.desk .grid .room')).to_have_count(12)
    expect(new.locator('.fdTile')).to_have_count(12)
    expect(new.locator('#snapshot')).to_have_count(0)
    expect(new.locator('nav [data-route=desk]')).to_have_attribute('aria-current','page')
    tab.wait_for_timeout(400)
    tab.screenshot(path=root/'azure-desktop.png')
    tab.get_by_role('button',name='Phone').click()
    old.locator('.roomList .room').first.wait_for()
    new.locator('.fdTile').first.click()
    new.locator('dialog #detail').wait_for()
    assert old.locator('dialog[open]').count()==0
    tab.keyboard.press('Escape')
    tab.wait_for_timeout(300)
    tab.screenshot(path=root/'azure-mobile.png')
    tab.get_by_role('button',name='Previous').click()
    assert not tab.locator('#redesign').is_visible()
    tab.get_by_role('button',name='Redesign').click()
    assert not tab.locator('#previous').is_visible()
    dbnames=tab.evaluate('indexedDB.databases().then(d=>d.map(x=>x.name))')
    assert set(dbnames)>={'Naamoq-Compare-previous','Naamoq-Compare-redesign'},dbnames
    for key,sel in [('previous','.roomList .room'),('redesign','.fdTile')]:
        tab.set_viewport_size({'width':375,'height':812})
        tab.goto(site+'/'+key+'/')
        expect(tab.locator(sel)).to_have_count(12)
        expect(tab.locator('#snapshot')).to_have_count(0)
        if key=='redesign':
            tab.locator('.fdHead [data-variant=default]').click()
            expect(tab.locator('dialog[data-form=checkin]')).to_be_visible()
            tab.keyboard.press('Escape')
        assert tab.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not problems,problems
    print('PASS desktop, 375px, phone sheet, both switchers, separate databases, direct links and no unexpected requests')
    b.close()
