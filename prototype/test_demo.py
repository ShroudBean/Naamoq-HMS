from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge')
    t=b.new_page()
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('dialog',lambda d:d.accept())
    t.set_default_timeout(3500)
    t.goto(Path('Namok.html').resolve().as_uri())
    def click(s):
        t.get_by_role('button',name=s,exact=True).first.click()
    for action in ['Check in','Add companion']:
        click(action)
        t.fill('[name=name]','नमुना <test>')
        t.fill('[name=nationality]','Example')
        t.select_option('[name=kind]','Foreign')
        t.fill('[name=id]','SECRET123')
        click('Add guest')
    click('Restaurant')
    click('Post momo · 150')
    assert '19 portions' in t.inner_text('body')
    click('Front desk')
    assert 'Food NPR 150' in t.inner_text('body')
    click('Check out')
    click('Mark ready')
    click('Guest register')
    assert t.locator('th').count()==15 and t.locator('tbody tr').count()==2
    assert 'SECRET123' not in t.inner_text('body')
    t.evaluate("window.print=()=>window.proof=document.getElementById('paper').innerHTML")
    click('Print full register / PDF')
    assert 'SECRET123' in t.evaluate('proof')
    t.evaluate("document.getElementById('paper').innerHTML=proof")
    assert len(t.pdf(prefer_css_page_size=True))>10000
    click('Reports')
    click('arrival · pending')
    click('departure · pending')
    assert not errors,errors
    print('Demo smoke tests passed')
    b.close()
