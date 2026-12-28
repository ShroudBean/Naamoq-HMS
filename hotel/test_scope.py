"""Only a disposable local Worker. All inputs are fictional."""
import json,secrets,uuid,hashlib,urllib.request,urllib.error,subprocess,time,os,datetime
from pathlib import Path
site="http://127.0.0.1:5199" if __name__=="__main__" else "http://127.0.0.1:5198"
uid=lambda:str(uuid.uuid4())
code=secrets.token_hex(24)
password=secrets.token_hex(15)
class Client:
 def __init__(self,workspace="first-hotel",outlet="main",role="owner"):
    self.workspace,self.outlet,self.role=workspace,outlet,role
    self.cookie=self.grant=''
 def send(self,path,data=None,status=200,**args):
    body=dict(role=self.role,scope=self.grant,**args)
    body.update(data or {})
    req=urllib.request.Request(site+'/'+path+'?workspace='+self.workspace+'&outlet='+self.outlet,json.dumps(body).encode(),{"Origin":site,"Content-Type":"application/json","Cookie":self.cookie,"X-Grant":self.grant})
    try:r=urllib.request.urlopen(req,timeout=20)
    except urllib.error.HTTPError as e:r=e
    with r:result=json.load(r)
    assert r.status==status,(path,r.status,status)
    if 'Set-Cookie' in r.headers:self.cookie=r.headers['Set-Cookie'].split(';')[0]
    if path in ['setup','login','status'] and status==200:self.grant=result.get("grant","")
    return result
 def init(self):
    self.send("setup",{"property":"Fixture "+self.workspace,"count":4,"code":code+("-two" if self.workspace!="first-hotel" else ""),"pass":password})
 def login(self,name=""):
    self.send("login",{"username":name,"pass":password})
 def action(self,op,args,v,**extra):
    return self.send("command",operation=dict(name=op,args=args,**extra),version=v,requestId=uid())
 def save(self):
    h=self.send('read')
    return self.send('save',hotel=h,action="settings",requestId=uid(),version=h['version'])
def run():
 a=Client();a.init()
 b=Client("second-hotel");b.init()
 loc=a.send('create',property='Branch B',count=3)['id']
 c=Client(outlet=loc);c.login()
 assert len(a.send("outlets"))==2 and len(b.send("outlets"))==1 and c.send('read')['property']=='Branch B'
 for client in (b,c):
    saved=client.cookie
    client.cookie=a.cookie
    for path in ['read','history','outlets','audit','ledger','restore','command','work','save','users','export','staff','revoke','switch','adjust']:
        client.send(path,status=401)
    client.cookie=saved
 for role in ['desk','kitchen','tasks']:
    a.send('staff',{'username':'sample','staff':role,'pass':password})
 def staff(role):
    x=Client(role=role);x.login('sample');return x
 d,k,t=map(staff,['desk','kitchen','tasks'])
 for client in (d,k,t):
    for path in ['history','restore','ledger','audit','staff','revoke','create','outlets','switch','adjust','save']:
        client.send(path,status=403)
    for kind in ['backup','period','report','cash','inventory','register','registerPrint','tasks','bill']:
        allowed=(kind=='tasks' and client==t or kind=='bill' and client==d)
        client.send('export',kind=kind,version=1,status=200 if allowed else 403)
    client.send("read",{"role":"owner"},401)
 import websocket
 def socket(client,target="main"):
    return websocket.create_connection(site.replace("http:","ws:")+"/events?outlet="+target+"&grant="+client.grant,origin=site,cookie=client.cookie,timeout=4)
 try:
    socket(d,loc)
    raise AssertionError("cross-outlet socket")
 except websocket.WebSocketBadStatusException as e:assert e.status_code==401
 ws=socket(k)
 assert ws.recv()=="1"
 c.save()
 ws.settimeout(.45)
 try:
    ws.recv()
    raise AssertionError("cross-outlet event")
 except websocket.WebSocketTimeoutException:pass
 ws.settimeout(5)
 print("PASS websocket upgrade scope and notification isolation")
 print("PASS two workspaces, two outlets, role and export matrix",flush=True)
 day=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5,minutes=45))).date()
 guest=dict(name="Synthetic Guest",age="25",nation="Nepal",address="Private address",relation="",phone="9841237654",doc="ID-SECRET",origin="Synthetic origin",foreign=False,notes="SECRET NOTE")
 sid=uid()
 h=d.action("book",["101",[guest],str(day),str(day+datetime.timedelta(days=1)),False],1,bookingId=sid)
 assert h['version']==2 and ws.recv()=='2'
 for client in (b,c,k,t):assert "Synthetic Guest" not in str(client.send("read"))
 payload=dict(version=2,requestId=uid(),operation=dict(name="deposit",args=[sid,500,"cash"]))
 d.send('command',payload)
 duplicate=d.send('command',payload)
 assert duplicate['acceptedRevision']==3 and len(duplicate['stays'][0]['payments'])==1
 d.send("command",dict(payload,operation=dict(name="deposit",args=[sid,600,"cash"])),409)
 d.send("command",dict(payload,requestId=uid()),409)
 for client in (b,c):client.send('command',dict(payload,scope=d.grant),401)
 h=d.action("checkout",["101","cash",str(day),""],3,stay=sid,total=1800)
 assert not h["stays"] and h["receipt"]["people"]==[{"name":"Synthetic Guest"}]
 for secret in ['9841237654','ID-SECRET','SECRET NOTE','Private address','Synthetic origin']:
    assert secret not in str(h)
 assert a.send("ledger")["totals"]["cash"]==1800
 a.send('restore',target=2,version=4,requestId=uid(),status=409)
 def adjust(kind,v,amount,expected=200):
    item=dict(kind=kind,version=v,amount=amount,reason="Synthetic correction",method="cash",shift=1,reference=sid,requestId=uid())
    a.send('adjust',item,expected)
    if expected==200:a.send('adjust',item)
 adjust('refund',4,1,400)
 adjust('credit',4,2000,400)
 adjust('credit',4,350)
 adjust('refund',5,300)
 adjust('refund',6,51,400)
 adjust('closeShift',6,1490)
 l=a.send('ledger',shift=1)
 assert l["closed"]["variance"]==-10 and l["totals"]["cash"]==1500
 assert a.send('ledger')['totals']['cash']==0
 assert [x['amount'] for x in a.send('read')['refunds']]==[-300]
 assert not c.send('ledger')['entries'] and not b.send('ledger')['entries']
 print("PASS lost response retry, changed payload refusal, redacted receipt, refunds, credits, shift and financial restore barrier",flush=True)
 a.send('staff',{'username':'sample','staff':'desk','pass':password})
 d.send('read',status=401)
 d.send('command',payload,401)
 d=staff("desk")
 a.send('staff',{'username':'replacement','staff':'tasks','previous':'desk:sample','pass':password})
 d.send('read',status=401)
 a.send('revoke',account='kitchen:sample')
 for _ in range(12):
    if ws.recv()=='':break
 else:raise AssertionError("socket still active")
 ws.close()
 print("PASS revoked socket closed")
 for path in ['export','read','work','restore','command']:k.send(path,status=401)
 a.send('export',kind="backup",version=7)
 for _ in range(104):last=a.save()
 assert len(a.send('history'))==100
 a.send('restore',version=last['version'],target=last['version']-1,requestId=uid())
 assert a.send('ledger',shift=1)==l
 events=a.send("audit")
 while len(events)%100==0:
    more=a.send('audit',before=events[-1]["seq"])
    if not more:break
    events+=more
 assert len(events)>120 and events[-1]['action']=='setup'
 previous="origin"
 for e in reversed(events):
    assert e["previous"]==previous and e['requestId'] and e['outcome'] and e['actor'] and e['outlet']=='main'
    fields=[e[x] for x in ['outlet','at','actor','action','revision','previous','requestId','outcome']]
    previous=hashlib.sha256(json.dumps(fields,separators=(',',':')).encode()).hexdigest()
    assert e['digest']==previous
 for x in ["grant ","replace ","revoke ","restore #","journal payment","journal credit","journal refund","export backup"]:
    assert x in str(events),x
 for x in [password,code,guest['name'],guest['phone'],guest['doc'],guest['notes']]:assert x not in str(events)
 assert len(c.send("audit"))==2
 fresh=secrets.token_hex(18)
 a.send('password',oldPass='incorrect-test-pass',newPass=fresh,status=403)
 a.send('password',oldPass=password,newPass=fresh)
 c.send("read",status=401)
 a.send("login",{"pass":password},401)
 a.send("login",{"pass":fresh})
 assert a.send("audit")[0]["action"]=="password change" and fresh not in str(a.send("audit"))
 print("PASS owner password rotation invalidated other outlet sessions")
 print("PASS revocation, replacement, 104 saves and restore,",len(events),"verified audit events")
if __name__=="__main__":
 proc=subprocess.Popen(["node","mock-cloud.mjs"],stdin=subprocess.PIPE,env=dict(os.environ,TEST_SETUP=code,HMS_SCOPE_TEST='1'))
 try:
    for i in range(200):
        if proc.poll()!=None:raise RuntimeError("emulator failed")
        try:urllib.request.urlopen(site).close();break
        except OSError:time.sleep(.15)
    run()
 finally:
    proc.stdin.close();proc.wait(timeout=30)
