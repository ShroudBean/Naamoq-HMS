"""Small screen checks on the portable practice hotel only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge')
    page=b.new_page(viewport={"width":355,"height":740})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(4000)
    page.goto(Path('Naamoq-HMS.html').resolve().as_uri())
    page.locator('.roomList').wait_for()
    page.evaluate("document.fonts.ready")
    def nav(i):
        if i<4: page.locator('nav button').nth(i).click()
        else:
            page.locator('nav button.more').click()
            page.locator('dialog .sheetList button').nth(i-4).click()
    for i,name in enumerate(['desk','bookings','register','food','kitchen','tasks','stock','cashier','reports','settings']):
        nav(i)
        page.screenshot(path='preview-'+name+'.png')
        assert page.evaluate('document.documentElement.scrollWidth')<=355,name
        if name=='register':
            page.locator('.registerList summary').first.click()
            assert page.locator('.registerList details[open] .recordPair').count()==13
            page.locator('.phoneGroup summary').click()
            assert page.locator('.tools input[type=date]').count()==2
            assert len(page.pdf(prefer_css_page_size=True))>10000
        if name=='bookings':
            page.locator('.bookingsList summary').first.click()
            page.locator('.bookingsList details[open] button').first.click()
            page.locator('.roomBar button').click()
        if name=='stock':
            row=page.locator('.stockList details').filter(has_text="Ilam tea").first
            row.locator('summary').click()
            row.locator('input').fill('5')
            row.locator('button').click()
            row.locator('summary').get_by_text("25",exact=False).first.wait_for()
        if name=='settings':
            page.locator('.roomSettings .phoneGroup summary').click()
            page.locator('[name=number]').wait_for()
        if name=='cashier':
            page.locator('.cashList summary').first.click()
            page.locator('.cashList .recordPair').first.wait_for()
    nav(0)
    page.get_by_role('button',name="Filter rooms").click()
    page.locator('dialog .available').click()
    page.locator('.roomList .room').first.click()
    page.screenshot(path='preview-empty.png')
    page.locator('dialog #detail .primary').click()
    page.locator('dialog fieldset').first.wait_for()
    page.screenshot(path='preview-form.png')
    page.keyboard.press("Escape")
    page.locator('.removeFilter').click()
    page.locator('.roomTools button').first.click()
    page.locator('.phoneSearch input').fill('Anish')
    assert page.locator('.roomList .room').count()==1
    page.locator('.roomList .room').first.click()
    page.locator('.roomBar button').click()
    page.locator('.roomTools button').first.click()
    page.locator('.propertyMenu').click()
    page.locator('header select').select_option("1")
    page.keyboard.press("Escape")
    page.set_viewport_size({"width":320,"height":700})
    page.screenshot(path='preview-ne.png')
    for language in ('1','2','0'):
        page.locator('.propertyMenu').click()
        page.locator('header select').select_option(language)
        page.keyboard.press('Escape')
        for index in range(10):
            nav(index)
            assert page.evaluate('document.documentElement.scrollWidth')<=320,(language,index)
    assert not errors,errors
    print("Phone navigation, filters, expanded records, register PDF, stock receipt and all pages in three languages passed.")
    b.close()
