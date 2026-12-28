"""Run the candidate as local, disposable services only. No deployment."""
from pathlib import Path
import subprocess,os,sys,time,json,hashlib,urllib.request
root=Path(__file__).resolve().parent
os.chdir(root)
out=Path("output/v09-final")
out.mkdir(parents=True,exist_ok=True)
Path("output/playwright").mkdir(exist_ok=True)
env=dict(os.environ)
modules=next((d/'node_modules' for d in (root,*root.parents) if (d/'node_modules/vitest/vitest.mjs').is_file()),None)
if not modules:raise RuntimeError('Install from the lockfile with npm ci')
for key in ["PUBLIC_URL","HMS_TEST_CLOUD","HMS_STATE","HMS_DRILL","HMS_SCOPE_TEST","HMS_LEGACY","HMS_EPOCH"]:
    env.pop(key,None)
def call(label,cmd,**extra):
    cmd=[str(modules/a[len("node_modules/"):]) if a.startswith("node_modules/") else a for a in cmd]
    file=out/(label+'.txt')
    with file.open("w",encoding="utf8") as f:
        start=time.monotonic()
        done=subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT,env=dict(env,**extra))
    print(label,done.returncode,round(time.monotonic()-start,1),'s',flush=True)
    if done.returncode:
        print(file.read_text(errors='replace')[-1000:]);sys.exit(1)
def hashes():
    paths=[*Path('dist').rglob('*'),*Path('cloud/site').rglob('*'),*map(Path,['cloud/app.mjs','cloud/public.mjs','cloud/rnd.mjs','cloud/assets.json'])]
    paths+=[p for base in ["src","site","android"] for p in Path(base).rglob("*") if p.is_file()]
    paths+=[p for p in root.iterdir() if p.is_file() and p.suffix in [".ts",".mjs",".py",".json",".cmd",".ps1",".html"] and p.name not in ("Naamoq-HMS.html","sealed.json")]
    paths={p.resolve().relative_to(root) for p in paths}
    return {p.as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(paths) if p.is_file()}
def test(name,filename,**extra):
    call(name,[sys.executable,'-X','utf8',filename],**extra)
if "--seal" in sys.argv:
    Path("sealed.json").write_text(json.dumps(hashes(),indent=2))
    print("sealed",len(hashes()))
    sys.exit(0)
if '--build' in sys.argv:
    call("types",['node','node_modules/typescript/bin/tsc','-b'])
    call("vite",['node','node_modules/vite/bin/vite.js','build'])
    for name in ['cloud','site','rnd']:call('build-'+name,['node','build-'+name+'.mjs'])
before=hashes()
if Path("sealed.json").exists() and "--build" not in sys.argv:
    assert before==json.loads(Path("sealed.json").read_text()),"Package has changed"
(out/'artifacts.json').write_text(json.dumps(before,indent=2))
call("unit",['node','node_modules/vitest/vitest.mjs','run'])
call("lint",['node','node_modules/oxlint/bin/oxlint','--quiet','src'])
test('scope','test_scope.py')
test('drill','test_drill.py')
test('upgrade','test_v08.py')
test('readiness','test_readiness.py')
test('views','test_views.py')
test('desk-flow','test_desk_flow.py')
test('device','test_device.py')
test('staff','test_server.py',HMS_TEST_CLOUD="1")
test('node-desk','test_server.py')
test('site','test_site.py')
rnd=subprocess.Popen(["node","--input-type=module","-e","""
import {Miniflare} from 'miniflare'
const mf=new Miniflare({host:'127.0.0.1',port:5214,modules:true,scriptPath:'cloud/rnd.mjs',compatibilityDate:'2026-06-01',compatibilityFlags:['nodejs_compat'],durableObjects:{PRACTICE:{className:'Practice',useSQLite:true}}})
await mf.ready
process.stdin.on('end',async()=>{await mf.dispose();process.exit(0)}).resume()
"""],stdin=subprocess.PIPE,env=env)
try:
    for i in range(300):
        if rnd.poll()!=None:raise RuntimeError("R&D startup failed")
        try:urllib.request.urlopen("http://127.0.0.1:5214").close();break
        except OSError:time.sleep(.1)
    else:raise RuntimeError("R&D startup timeout")
    test('rnd','test_rnd.py',HMS_RND_LOOPBACK='1')
finally:
    rnd.stdin.close();rnd.wait(timeout=30)
assert hashes()==before
print("PASS unchanged artifacts",len(before))
(out/'verified.json').write_text(json.dumps(before,indent=2))
