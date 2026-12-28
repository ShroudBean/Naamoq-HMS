"""Defensive v8 acceptance, in disposable SQLite-backed local workerd instances only."""
from test_drill import Client,DAY,server,book,collect,uid,code,password,fixture
from service_vault import backup,restore
from checkpoint8 import attest,create_key,authorize,checked,digest,monitor
import secrets,hashlib,os,json,tempfile,time,zipfile,base64,hmac,struct,statistics
from pathlib import Path
from cryptography.exceptions import InvalidSignature
from concurrent.futures import ThreadPoolExecutor
from copy import copy

def reject(fn):
    try:fn()
    except (ValueError,InvalidSignature,FileExistsError):return
    raise AssertionError('accepted invalid checkpoint')
def proof(c):
    journal=collect(c,'journal')
    return dict(workspace=c.workspace,outlet=c.outlet,journal=journal,audit=collect(c,'audit'))
def otp(encoded,offset=0):
    message=struct.pack(">Q",int(time.time())//30+offset)
    raw=hmac.digest(base64.b32decode(encoded),message,"sha1")
    start=raw[-1]&15
    return str((int.from_bytes(raw[start:start+4],"big")&0x7fffffff)%1000000).zfill(6)
def migrate_six(root):
    archive=Path("../Naamoq-HMS-v0.6.0-candidate.zip")
    assert digest(archive)=="d362b322a9eb93f4c724a13737872307a70285903b657fbfe65b3e0f8607f45a"
    with zipfile.ZipFile(archive) as z:Path("output/legacy06.mjs").write_bytes(z.read("cloud/app.mjs"))
    with server(root/'m6',legacy=6):
        a=Client();a.init()
        loc=a.send("create",property="Second site",count=2)['id']
        c=Client(outlet=loc);c.login()
        sid=book(c)['stays'][0]['id']
        body=dict(version=2,requestId=uid(),operation=dict(name="deposit",args=[sid,75,"cash"]))
        old=c.send('command',body)
    with server(root/'m6',epoch='new-epoch'):
        c.login()
        assert c.send('read')==old
        assert c.send('command',body)['acceptedRevision']==3
        assert c.send('health')['balanced'] and c.send('ledger')['totals']['cash']==75
        a.login();assert not a.send('read')['stays']
    print("PASS v0.6 branch upgrade, balance, tenant and payment retry continuity",flush=True)
def recovery(root):
    path=Path('../Naamoq-HMS-v0.7.0-candidate.zip')
    assert digest(path)=='09686ef648c2521068b7c6235466eeaefe939b1ceab1d13e743d22b6eec66618'
    with zipfile.ZipFile(path) as z:Path('output/legacy07.mjs').write_bytes(z.read("hotel/cloud/app.mjs"))
    passphrase=secrets.token_hex(32);archiveKey=secrets.token_hex(32)
    key,pub=root/'custody',root/'trusted'
    create_key(key,pub,passphrase)
    with server(root/'pre',legacy=7):
        c=Client();c.init()
        sid=book(c)['stays'][0]['id']
        c.action('deposit',[sid,300,'cash'],2)
        before=c.send('read')
        previous=proof(c)
    cold=backup(root/'pre',root/'first',archiveKey)
    attest(previous,root/'first',key,pub,passphrase,root/'approval-1')
    restore(root/'first',root/'upgraded',archiveKey,cold)
    with server(root/'upgraded',epoch='v8-live'):
        c.login()
        assert before==c.send('read')
        c.action('extra',[sid,'Fixture service',100],3)
        body=dict(requestId=uid(),operation=dict(name="checkout",args=["101","card",str(DAY),""],stay=sid,total=1900),version=4)
        c.send('command',body)
        c.send('adjust',version=5,requestId=uid(),kind='credit',reference=sid,reason="Fixture return",amount=50)
        c.send('adjust',version=6,requestId=uid(),kind='refund',reference=sid,reason="Fixture refund",amount=50,method='card')
        preview=c.send('billing-preview',reference=sid)
        assert preview['matches'] and not preview['submit'] and preview['vatPaisa']==None
        assert (preview['gross'],preview['net'],preview['refunds'],preview['owed'])==(190000,185000,5000,0)
        assert preview['credits'][0]['reference']==preview['ref'] and "Fictional guest" not in str(preview)
        assert preview==c.send('billing-preview',reference=sid)
        settled=c.send("ledger");assert settled["totals"]==dict(cash=300,card=1550,QR=0)
        committed=c.send('read')
        after=proof(c)
        assert not monitor(c.send('health'))["alerts"]
    print("PASS v0.7 upgrade, itemized review, credit reference, refund and blocked fiscal submission",flush=True)
    backup(root/'upgraded',root/'paid',archiveKey)
    attest(after,root/'paid',key,pub,passphrase,root/'approval-2',root/'approval-1')
    pinned=digest(root/'approval-2')
    def allow(cert,archive):return authorize(root/cert,pub,root/archive,pinned,'first-hotel','main')
    reject(lambda:allow('approval-1','first'))
    reject(lambda:allow('approval-2','first'))
    reject(lambda:authorize(root/'approval-2',pub,root/'paid',pinned,'second-hotel','main'))
    forged=json.loads((root/'approval-2').read_bytes())
    forged['body']['record']['seq']+=1
    (root/'changed').write_text(json.dumps(forged))
    reject(lambda:checked(root/'changed',pub))
    reject(lambda:attest(previous,root/'first',key,pub,passphrase,root/'downgrade',root/'approval-2'))
    print("PASS independent signing key, catalogue pin, stale or edited checkpoint and wrong workspace refused",flush=True)
    restore(root/'paid',root/'restore',archiveKey,allow('approval-2','paid'))
    with server(root/'restore',epoch='new-service-epoch'):
        c.send('read',status=401)
        c.login()
        assert c.send('read')==committed
        assert c.send("command",body)['acceptedRevision']==5
        assert c.send("ledger")==settled
        assert c.send("billing-preview",reference=sid)==preview
        assert c.send('health')['balanced']
        print("PASS full post-payment restore, prior session invalidated, checkout retry preserved 1850 NPR net",flush=True)
        security(c,sid)
def security(c,sid):
    other=Client('second-hotel');other.init()
    new=c.send('create',property="Separate",count=2)['id']
    branch=Client(outlet=new);branch.login()
    identity={'username':'cashkeeper','staff':'desk'}
    invitation=c.send('invite',identity)['invite']
    params=dict(username='cashkeeper',invite=invitation,**{'pass':password})
    for target in [Client(workspace='second-hotel',role='desk'),Client(outlet=new,role='desk'),Client(role='kitchen')]:
        target.send('claim',params,403)
    d=Client(role='desk')
    d.send('claim',params);d.send('claim',params,403);d.login('cashkeeper')
    for op in ['invite','lost','factor-start','retired-drafts','hold','billing-preview','reconcile-status','security']:
        d.send(op,status=403)
    request={"requestId":uid(),"state":"requested","version":0}
    assert c.send('subscription',request)['version']==1
    assert c.send('subscription',request)['version']==1
    c.send('subscription',dict(request,state='paused'),409)
    c.send('subscription',dict(request,requestId=uid()),409)
    assert other.send("plan")["state"]=="pilot"
    print("PASS single-use staff enrollment, outlet and role binding, subscription retry and version controls",flush=True)
    grant=d.grant
    c.send('lost',account="desk:cashkeeper",proof=password)
    d.send('read',status=401)
    assert branch.send('retired-drafts',grants=[grant],proof=password)==[]
    recovered=c.send('retired-drafts',grants=[grant],proof=password)
    assert recovered[0]['account']=='desk:cashkeeper' and recovered[0]['grant']==grant
    assert other.send('retired-drafts',grants=[grant],proof=password)==[]
    current=c.send('read')
    c.send("hold",proof=password,reference=sid,hold=True)
    c.send("redact",proof=password,reference=sid,version=current['version'],confirm="REMOVE",status=409)
    c.save()
    c.send("restore",requestId=uid(),version=current['version']+1,target=current['version'],status=409)
    assert c.send("hold",proof=password,reference=sid,hold=False)['count']==0
    assert invitation not in str(c.send('audit'))
    for _ in range(5):c.send('recovery-code',proof='synthetic-invalid',status=403)
    c.send('recovery-code',proof='synthetic-invalid',status=429)
    print("PASS repeated valid owner checks and failed-proof throttling",flush=True)
    print("PASS device loss, retired summary isolation, hold blocked redaction and restore",flush=True)
    # Exercise owner MFA in the separate workspace with an independent Python implementation.
    other.send("factor-start",proof=password,status=409)
    code=other.send('recovery-code',proof=password)['secret']
    secret=other.send("factor-start",proof=password)['secret']
    other.send('factor-finish',proof=password,otp="wrong",status=403)
    used=otp(secret,-1)
    other.send("factor-finish",proof=password,otp=used)
    auth=Client("second-hotel")
    login={'pass':password}
    auth.send("login",login,401)
    auth.send("login",dict(login,otp=used),401)
    now=otp(secret)
    auth.send("login",dict(login,otp=now))
    auth.send("login",dict(login,otp=now),401)
    assert auth.send("security")['enabled']
    fresh=secrets.token_hex(15)
    auth.send('recover',{"recovery":code,"pass":fresh})
    auth.send('recover',{"recovery":code,"pass":fresh},403)
    other.send('read',status=401)
    auth.send("login",{"pass":fresh})
    assert not auth.send("security")['enabled']
    assert secret not in str(auth.send("audit"))
    print("PASS authenticator interoperability, invalid, missing and repeated code denial, one-use emergency reset",flush=True)

def load_trial(root):
    with server(root/'sustained'):
        c=Client();c.init()
        delays=[];posted=0;denied=0
        start=time.monotonic()
        def race(pair):
            version,i=pair
            t=time.monotonic()
            hotel=dict(storeId='ilam-practice',version=version,expenses=[{}]*(version-1)+[dict(day=str(DAY),note="Synthetic",amount=1,method="cash")])
            try:
                copy(c).send("save",version=version,action="cashier",requestId=uid(),hotel=hotel)
                ok=1
            except AssertionError as e:
                assert e.args[0]==("save",409,200),e
                ok=0
            return ok,1000*(time.monotonic()-t)
        with ThreadPoolExecutor(max_workers=6) as pool:
            for version in range(1,201):
                batch=list(pool.map(race,[(version,i) for i in range(6)]))
                applied=sum(x[0] for x in batch)
                assert applied==1
                posted+=applied;denied+=6-applied;delays.extend(x[1] for x in batch)
                if version%25==0:
                    assert c.send('ledger')['totals']['cash']==-version and c.send('health')['balanced']
                time.sleep(.06)
        elapsed=time.monotonic()-start
        assert len(c.send('history'))==100
        checks=monitor(c.send("health"))
        assert checks['alerts']==["denied_requests"]
        assert "payment_difference" in monitor(dict(c.send("health"),balanced=False))['alerts']
        assert "capacity" in monitor(dict(c.send("health"),size=4000001))['alerts']
        assert c.send("ledger")['totals']['cash']==-200
        print("PASS paced load",len(delays),"writes",posted,"posted",denied,"conflicts",round(elapsed,2),"seconds p50/p95 ms",round(statistics.median(delays),2),round(sorted(delays)[1139],2),flush=True)
        print("PASS recent-denial monitoring, injected capacity and accounting warnings, 8 reconciliation checkpoints",flush=True)
if __name__=="__main__":
    with tempfile.TemporaryDirectory() as base:
        migrate_six(Path(base))
        recovery(Path(base))
        load_trial(Path(base))

