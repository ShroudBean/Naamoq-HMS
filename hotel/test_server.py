import shutil,json
import os, subprocess, secrets, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
cloud=os.getenv("HMS_TEST_CLOUD")=="1"
codeword=secrets.token_urlsafe(36)
url="http://127.0.0.1:5198" if cloud else "http://127.0.0.1:5197"
def start(folder):
    if cloud: proc=subprocess.Popen(["node","mock-cloud.mjs"],stdin=subprocess.PIPE,env=dict(os.environ, TEST_SETUP=codeword))
    else: proc=subprocess.Popen(['node','server.mjs'],env=dict(os.environ,HMS_PORT="5197",HMS_DATA=folder))
    for i in range(250):
        if proc.poll() is not None: raise RuntimeError('server did not start')
        try:
            urllib.request.urlopen(url).close()
            return proc
        except OSError: time.sleep(.1)
    proc.terminate()
    raise RuntimeError('timeout')
def stop(proc):
    if cloud: proc.stdin.close()
    else: proc.terminate()
    proc.wait(timeout=10)
def run(folder,b):
    server=start(folder)
    passwords={role:secrets.token_urlsafe(18) for role in ['owner','tasks','kitchen','desk']}
    errors=[]
    def tab():
        t=b.new_page(viewport={'width':1440,'height':960})
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.on('dialog',lambda d:d.accept())
        t.set_default_timeout(7000)
        if cloud:
            t.on("response",lambda r:print("rejected",r.url.split("?")[0],r.status,flush=True) if r.status>=400 else None)
        t.goto(url)
        return t
    def button(t,name):return t.get_by_role('button',name=name,exact=True).first
    def click(name):button(o,name).click()
    def check(name):o.get_by_text(name,exact=True).first.wait_for()
    def login(t,role):
        t.select_option('[name=role]',role)
        if cloud or role=='desk':t.fill('[name=username]','maya')
        t.fill('[name=pass]',passwords[role])
        button(t,'Sign in').click()
    def post(t,path,body):
        return t.evaluate("""async args=>{let grant=JSON.parse(sessionStorage.getItem('staff:?workspace=first-hotel&outlet=main')||'{}').grant;if(grant){args.body.scope=grant;args.body.requestId=crypto.randomUUID()}let r=await fetch('/'+args.path,{method:'POST',headers:{'Content-Type':'application/json',...(grant?{'X-Grant':grant}:{})},body:JSON.stringify(args.body)});return [r.status,await r.json()]}""",dict(path=path,body=body))
    try:
        o=tab()
        if cloud:
            assert post(o,'setup',dict(role='owner',code='wrong',property='Fake',count=5,passphrase='invalid',**{'pass':passwords['owner']}))[0]==403
            o.fill('[name=code]',codeword)
        o.fill('[name=property]','Tea Garden')
        assert post(o,'read',{'role':'owner'})[0]==401
        o.fill('[name=pass]',passwords['owner'])
        click("Set up owner account")
        check('101')
        click('Settings')
        for role in ['tasks','kitchen','desk']:
            o.select_option('select[name=staff]',role)
            if cloud or role=='desk':o.fill('[name=username]','maya')
            o.fill('[name=pass]',passwords[role])
            o.locator('form').filter(has=o.locator('select[name=staff]')).get_by_role('button').click()
            expect(o.locator("[name=pass]")).to_have_value("")
        accounts=post(o,'users',{'role':'owner'})
        assert accounts[0]==200 and len(accounts[1])==3,accounts
        if url.startswith('https'): o.locator('.share img').wait_for()
        click('Inventory')
        row=o.locator('tr').filter(has_text='Ilam tea')
        row.locator('input').fill('10')
        row.get_by_role('button').click()
        check('10')
        click('Front desk')
        owner=o
        owner.locator('.sync.live').first.wait_for()
        k=tab()
        k.set_viewport_size({'width':390,'height':844})
        login(k,'kitchen')
        k.locator('.sync.live').first.wait_for()
        q=tab()
        q.set_viewport_size({'width':375,'height':812})
        login(q,'tasks')
        q.locator('.sync.live').first.wait_for()
        o=tab()
        login(o,'desk')
        click('Front desk')
        assert o.locator('nav button:visible').count()==4
        o.set_viewport_size({'width':355,'height':740})
        o.locator('.phoneHead .sync.live').wait_for()
        o.locator('.propertyMenu').click()
        button(o,'Sign out').wait_for()
        o.keyboard.press('Escape')
        assert o.locator('nav button:visible').count()==4
        o.locator('.fdTile').first.click()
        o.locator('dialog #detail').wait_for()
        o.keyboard.press('Escape')
        o.set_viewport_size({'width':1440,'height':960})
        click('Check in')
        o.locator('fieldset input').first.fill('Test Guest')
        o.locator('dialog button.primary').click()
        check('Test Guest')
        owner.get_by_text('Test Guest',exact=True).first.wait_for(timeout=3500)
        click('Room details')
        o.set_viewport_size({'width':355,'height':740})
        o.locator('.pocket .roomPay').wait_for()
        assert o.locator('header').first.is_hidden() and o.locator('nav').is_hidden()
        assert o.evaluate('document.documentElement.scrollWidth')<=355
        o.locator('.peopleSheet summary').click()
        click('Edit guests')
        o.fill('input[name=reason]','Guest request')
        o.locator('textarea').first.fill('Test note')
        o.locator('dialog button.primary').click()
        check('Test note')
        o.locator('.peopleSheet summary').click()
        o.locator('.datesSheet summary').click()
        assert o.locator('.periodRow').is_visible()
        o.locator('.datesSheet summary').click()
        button(o,'Room overview').click()
        o.locator('nav').wait_for()
        o.set_viewport_size({'width':1440,'height':960})
        click('Room details')
        click('Add service charge')
        o.fill('input[name=description]','Bedding')
        o.fill('input[name=amount]','100')
        o.locator('dialog button.primary').click()
        check('Bedding')
        click('Guest account')
        o.fill('input[name=amount]','700')
        o.locator('dialog').get_by_text('Save',exact=True).click()
        check('Rs. 700')
        click('Add meal')
        o.locator('.menu button').filter(has_text='Ilam tea').click()
        click('Charge to room')
        o.locator('#detail details summary').click()
        check('Rs. 70')
        button(k,'Start cooking').wait_for(timeout=3500)
        code,state=post(k,'read',{'role':'kitchen'})
        assert code==200 and 'Test Guest' not in str(state) and 'payments' not in str(state)
        assert 'Test note' not in str(state)
        assert post(k,'save',{'role':'kitchen','version':state['version']})[0]==403
        assert post(k,'history',{'role':'kitchen','version':state['version']})[0]==403
        assert post(k,'read',{'role':'owner'})[0]==401
        click('Check out')
        check('Rs. 1,270')
        button(k,'Start cooking').click()
        button(k,'Mark served').click()
        k.locator('.board>div').last.locator('article').wait_for()
        o.locator('[data-revision="'+str(state['version']+2)+'"]').first.wait_for(timeout=3500)
        click('Record payment & check out')
        button(o,'Mark clean').wait_for()
        button(q,'Mark ready').wait_for(timeout=3500)
        click('Final statement')
        o.locator('dialog .folio').get_by_text('Bedding').wait_for()
        if cloud:
            o.evaluate("document.documentElement.dataset.print='bill'")
        from pypdf import PdfReader
        from io import BytesIO
        output=" ".join(page.extract_text() for page in PdfReader(BytesIO(o.pdf(prefer_css_page_size=True))).pages)
        assert "Bedding" in output and "Guest" in output and "Test note" not in output and "Guest request" not in output
        if cloud:
            o.evaluate("delete document.documentElement.dataset.print")
            o.select_option('.paperSize select','80')
            o.evaluate("window.print=()=>window.lastPaper=document.documentElement.dataset.paper")
            o.locator("dialog .folio").get_by_role("button",name="Print",exact=True).click()
            for _ in range(100):
                if o.evaluate("window.lastPaper==='80'"):break
                o.wait_for_timeout(50)
            assert o.evaluate("window.lastPaper==='80'")
            o.evaluate("Object.assign(document.documentElement.dataset,{print:'bill',paper:'80'})")
            roll=PdfReader(BytesIO(o.pdf(prefer_css_page_size=True)))
            assert abs(float(roll.pages[0].mediabox.width)*25.4/72-80)<1
            printed=' '.join(page.extract_text() for page in roll.pages)
            assert 'Bedding' in printed and 'Test note' not in printed
            print("PASS 80 mm receipt media box and redaction",flush=True)
            o.evaluate("delete document.documentElement.dataset.print;delete document.documentElement.dataset.paper")
        o.locator('dialog').get_by_role('button',name='Close',exact=True).click()

        code,state=post(q,'read',{'role':'tasks'})
        assert code==200 and not state['stays'] and not state.get('tickets')
        button(q,'Mark ready').click()
        q.get_by_text('No matching records',exact=True).wait_for()
        assert post(q,'work',{'role':'tasks','version':state['version'],'no':'101','ready':True})[0]==409
        state=post(o,'read',{'role':'desk'})[1]
        assert state['stays']==[]
        assert post(o,'save',{'role':'desk','version':state['version'],'hotel':state})[0]==403
        o.context.set_offline(True)
        o.locator('.sync.disconnected').first.wait_for(timeout=3000)
        o.context.set_offline(False)
        o.locator('.sync.live').first.wait_for(timeout=7000)
        o.close()
        o=owner
        click('Cash desk')
        check('Rs. 1,970')
        o.fill('input[name=note]','Laundry')
        o.fill('input[name=amount]','300')
        click('Add expense')
        check('Rs. 1,670')
        click('Settings')
        o.locator('.archive summary').click()
        key=secrets.token_urlsafe(24)
        o.fill('[name=backupKey]',key)
        o.fill('[name=backupAgain]',key)
        with o.expect_download() as download:
            click('Download backup')
        export=Path(folder)/'shift.hms'
        download.value.save_as(export)
        assert b'Test Guest' not in export.read_bytes()
        destination=Path(folder)/'offline'
        def recover(key_value):
            return subprocess.run(['node','recover.mjs',export,destination],
                input=json.dumps([key_value,secrets.token_urlsafe(18)]).encode(),capture_output=True).returncode
        assert recover(key+'wrong')!=0 and not destination.exists()
        assert recover(key)==0 and (destination/'desk.sqlite').exists()
        assert recover(key)!=0
        if cloud:
            assert post(o,'setup',{'role':'owner','code':codeword,'pass':passwords['owner']})[0]==403
        assert post(o,'revoke',{'role':'owner','account':'kitchen:maya' if cloud else 'kitchen'})[0]==200
        button(k,'Sign in').wait_for(timeout=3500)
        assert post(k,'read',{'role':'kitchen'})[0]==401
        if not cloud:
            subprocess.run(['node','backup.mjs'],env=dict(os.environ,HMS_DATA=folder),check=True)
            backup=next((Path(folder)/"backups").glob('*.sqlite'))
            assert backup.stat().st_size>0
            o.close();q.close();k.close()
            stop(server)
            restored=Path(folder)/'restored'
            restored.mkdir()
            assert b'Test Guest' not in backup.read_bytes()
            shutil.copy(backup,restored/'desk.sqlite')
            shutil.copy(Path(folder)/'hotel.key',restored/'hotel.key')
            server=start(str(restored))
            o=tab()
            login(o,'owner')
            click('Cash desk')
            check('Rs. 1,670')
        click('Settings')
        o.locator('summary').last.click()
        if cloud:
            state=post(o,'read',{'role':'owner'})[1]
            import uuid
            assert post(o,'restore',{'role':'owner','target':1,'version':state['version'],'requestId':str(uuid.uuid4())})[0]==409
        else:
            with o.expect_navigation():
                button(o,'Restore').click()
        check('Overview')
        click('Cash desk')
        check('Rs. 1,670' if cloud else 'Rs. 1,970')
        o.set_viewport_size({'width':355,'height':740})
        o.locator('.propertyMenu').click()
        click('Sign out')
        button(o,'Sign in').wait_for()
        assert post(o,'read',{'role':'owner'})[0]==401
        assert not errors,errors
        print('Cloud emulator' if cloud else 'Local desk', 'live sync, role isolation, recovery and session tests passed')
    finally:
        if server.poll() is None:stop(server)
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
    b=p.chromium.launch(channel='msedge')
    run(folder,b)
    b.close()



