"""Local disposable migration, cold rollback, independent recovery and service control tests."""
import os,json,subprocess,urllib.request,time,tempfile,datetime,secrets,zipfile,hashlib,copy
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from service_vault import backup,restore,InvalidTag,digest
from audit_proof import verify,seal
import test_scope as fixture
from test_scope import Client,uid,password,code
fixture.site='http://127.0.0.1:5211'
DAY=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5,minutes=45))).date()
def legacy_build():
    out=Path("output/legacy")
    (out/'cloud').mkdir(exist_ok=True,parents=True)
    with zipfile.ZipFile('../Naamoq-HMS-v0.5.0.zip') as z:
        for name in ["worker.mjs","shared.mjs","commands.mjs","src/domain.ts","src/naamoq/nepaliDate.ts"]:
            f=out/name
            f.parent.mkdir(exist_ok=True,parents=True)
            f.write_bytes(z.read(name))
    (out/'cloud/assets.json').write_text('{}')
    subprocess.run(["node","--input-type=module","-e", """
    import {rolldown} from 'rolldown'
    const b=await rolldown({input:'output/legacy/worker.mjs',platform:'neutral',external:[/^node:/,'cloudflare:workers']})
    await b.write({file:'output/legacy/app.mjs',format:'esm'});await b.close()
    """],check=True)
@contextmanager
def server(folder,legacy=False,epoch="epoch1"):
    p=subprocess.Popen(["node","mock-cloud.mjs"],stdin=subprocess.PIPE,env=dict(os.environ,HMS_STATE=str(folder),HMS_DRILL="1",HMS_LEGACY=str(int(legacy)),HMS_EPOCH=epoch,TEST_SETUP=code))
    try:
        for i in range(300):
            if p.poll()!=None:raise RuntimeError('Failed emulator')
            try:Client().send('status');break
            except urllib.error.URLError:time.sleep(.12)
        else:raise RuntimeError('startup timeout')
        yield
    finally:
        p.stdin.close()
        p.wait(timeout=30)

def rejects(fn):
    try:fn()
    except (ValueError,InvalidTag,FileExistsError):return
    raise AssertionError("expected refusal")
def guest():
    return dict(name="Fictional guest",nation="Nepal",age="26",relation="",address="Synthetic Lane",doc="DoNotPrint",origin="Nowhere",phone="000000",notes="private",foreign=False)
def book(c,v=1):
    return c.action('book',['101',[guest()],str(DAY),str(DAY+datetime.timedelta(days=1)),False],v)
def collect(c,channel):
    cursor=0;rows=[]
    while True:
        page=c.send("evidence",channel=channel,after=cursor)
        rows+=page
        if len(page)<100:return rows
        cursor=page[-1]['seq']
def drill(root):
    secret=secrets.token_hex(32)
    old=root/'old'
    with server(old,True):
        c=Client();c.init()
        c.send('staff',{'staff':'desk','username':'sample','pass':password})
        sid=book(c)['stays'][0]['id']
        before=c.action('deposit',[sid,400,'cash'],2)
        assert len(c.send("history"))==3
    oldsum=backup(old,root/'old.bin',secret)
    restore(root/'old.bin',root/'next',secret,oldsum)
    with server(root/'next'):
        c=Client();c.login();d=Client(role='desk');d.login('sample')
        assert d.send("read")["stays"]==before["stays"]
        assert c.send('read')==before and len(c.send('history'))==3
        assert c.send('health')['opening']==dict(atRevision=3,net=dict(cash=400,card=0,QR=0))
        c.send('restore',version=3,target=1,requestId=uid(),status=409)
        print("PASS legacy 0.5 migration, owner, staff, 3 revisions, opening cash 400",flush=True)
        loc=c.send('create',property="Remote fixture",count=4)['id']
        branch=Client(outlet=loc);branch.login()
        branch.send('staff',{'staff':'tasks','username':'sample','pass':password})
        branch.save()
        other=Client("second-hotel");other.init()
        item=dict(requestId=uid(),version=3,operation=dict(name='deposit',args=[sid,300,'card']))
        c.send("command",item)
        assert c.send("ledger")['totals']==dict(cash=0,card=300,QR=0)
        journal=collect(c,"journal");audit=collect(c,"audit")
        anchor=verify(c.workspace,c.outlet,audit,journal)
        seal(root/'anchor',anchor)
        rejects(lambda:seal(root/'anchor',anchor))
        bad=copy.deepcopy(journal);bad[0]['amount']+=1
        rejects(lambda:verify(c.workspace,c.outlet,audit,bad))
        rejects(lambda:verify(c.workspace,c.outlet,audit[:-1],journal,anchor))
        rejects(lambda:verify(c.workspace,c.outlet,audit[1:],journal))
        print("PASS anchored audit verification, journal tamper, missing prefix, truncation, overwrite denial",flush=True)
        final=c.send("read");user=c.cookie
        branches=branch.send("history")
    current=backup(root/'next',root/'service.bin',secret)
    data=(root/'service.bin').read_bytes()
    assert b'DoNotPrint' not in data and user.encode() not in data
    damaged=data[:-1]+bytes([data[-1]^1])
    (root/'damage.bin').write_bytes(damaged)
    rejects(lambda:restore(root/'damage.bin',root/'bad',secret,digest(damaged)))
    rejects(lambda:restore(root/'service.bin',root/'bad',secret+'x',current))
    rejects(lambda:restore(root/'service.bin',root/'bad',secret,oldsum))
    rejects(lambda:restore(root/'service.bin',old,secret,current))
    assert not (root/'bad').exists()
    restore(root/'old.bin',root/'rollback',secret,oldsum)
    with server(root/'rollback',True):
        a=Client();a.login()
        assert a.send("read")==before and len(a.send("history"))==3
        print("PASS fresh 0.5 rollback with untouched pre-upgrade balances",flush=True)
    restore(root/'service.bin',root/'recovered',secret,current)
    with server(root/'recovered',epoch='new-epoch'):
        c.send('read',status=401);c.login()
        assert c.send('read')==final
        assert c.send('command',item)['acceptedRevision']==4
        assert c.send("ledger")['totals']['card']==300
        assert collect(c,'journal')==journal
        verify(c.workspace,c.outlet,collect(c,'audit'),journal,anchor)
        branch.login();assert branch.send("history")==branches
        assert branch.send("users")==['tasks:sample']
        other.login();assert other.send("read")['property']=='Fixture second-hotel'
        assert c.send("health")['opening']['net']['cash']==400
        print("PASS independent restore of 2 workspaces, branch, history, principals, journal, dedupe and audit, old sessions denied",flush=True)
        controls(c,branch,other,sid)

def controls(c,branch,other,sid):
    stale=dict(version=4,requestId=uid(),businessDay=str(DAY-datetime.timedelta(days=1)),operation=dict(name='deposit',args=[sid,20,'cash']))
    c.send('command',stale,409)
    def concurrent(i):
        a=copy.copy(c)
        try:return a.send('command',dict(stale,businessDay=str(DAY),requestId=uid()))['version']
        except AssertionError as e:
            assert e.args[0]==('command',409,200),e
            return 0
    start=time.monotonic()
    with ThreadPoolExecutor(max_workers=8) as pool:results=list(pool.map(concurrent,range(24)))
    assert results.count(5)==1 and results.count(0)==23
    assert c.send("ledger")["totals"]["cash"]==20
    assert c.send('health')['denied']>=23
    print("PASS cross-day replay paused, 24 competing saves, 1 posted, 23 stale, %.2fs"%(time.monotonic()-start),flush=True)
    staff=Client(role="desk");staff.login("sample")
    for path in ["devices","disconnect","health","evidence","redact","recovery-code","subscription","plan"]:
        staff.send(path,status=403)
    device=next(x for x in c.send('devices') if x['account']=='desk:sample')
    branch.send("disconnect",device=device["device"],status=403)
    c.send("disconnect",device=device["device"]);staff.send("read",status=401)
    staff.login('sample')
    c.send('subscription',state='requested')
    c.send("subscription",state="paused");staff.send('read',status=401)
    c.send("subscription",state="pilot");staff.login('sample')
    # Grow past a report page and check SQL totals remain independent of cursor.
    rev=1
    for _ in range(106):
        rev=other.send('save',action='cashier',hotel={**other.send('read'),'expenses':other.send('read')['expenses']+[dict(day=str(DAY),method="cash",amount=1,note="Synthetic")]},version=rev,requestId=uid())['version']
    one=other.send('ledger')
    two=other.send('ledger',before=one['entries'][-1]['seq'])
    assert len(one['entries'])==100 and len(two['entries'])==6 and one['totals']['cash']==two['totals']['cash']==-106
    assert other.send('health')['balanced']
    verify(other.workspace,other.outlet,collect(other,'audit'),collect(other,'journal'))
    print("PASS 106 expense postings, two ledger pages, reconciliation and independent evidence",flush=True)
    trial=Client()
    tag=trial.send("trial",{"property":"Synthetic pilot","count":4,"pass":password})["workspace"]
    trial.workspace=tag;trial.send('status')
    assert trial.send("read")["property"]=="Synthetic pilot"
    assert other.send("plan")["state"]=="pilot"
    print("PASS local onboarding, simulated plan state, session removal, staff privilege checks",flush=True)
    c.send("redact",proof=password,reference=sid,confirm="REMOVE",version=5,status=400)
    c.action('checkout',['101','cash',str(DAY),''],5,stay=sid,total=1800)
    c.send('adjust',kind='credit',version=6,requestId=uid(),reference=sid,amount=125,reason="test adjustment")
    c.send('adjust',kind='refund',version=7,requestId=uid(),reference=sid,method="cash",amount=125,reason="test return")
    entries=c.send('ledger')['entries']
    assert all(e['accounts']['npr']==abs(e['amount']) and e['accounts']['credit']!=e['accounts']['debit'] for e in entries)
    assert 400+sum(c.send('ledger')['totals'].values())==1675
    review=c.send('health')['fiscal']
    assert c.send('health')['balanced']
    assert review['netNPR']==1675 and not review['submissionEnabled'] and 'enlistment' in review['missing']
    c.send("redact",proof=password,reference=sid,confirm="REMOVE",version=8)
    assert 'DoNotPrint' not in str(c.send('read')) and len(c.send("history"))==1
    assert c.send("ledger")["entries"]==entries
    c.send("restore",version=9,target=8,requestId=uid(),status=409)
    print("PASS double-entry projection, 1675 net, fiscal block, redaction and anti-resurrection",flush=True)
    secret=c.send('recovery-code',proof=password)['secret']
    fresh=secrets.token_hex(18)
    reset=Client()
    reset.send('recover',{"recovery":secret,"pass":fresh})
    reset.send('recover',{"recovery":secret,"pass":fresh},403)
    c.send("read",status=401);branch.send("read",status=401)
    reset.send("login",{"pass":fresh})
    assert secret not in str(reset.send("audit"))
    print("PASS one-use recovery and invalidation across outlets",flush=True)
if __name__=="__main__":
    legacy_build()
    with tempfile.TemporaryDirectory() as folder:drill(Path(folder))

