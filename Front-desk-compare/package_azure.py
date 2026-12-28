"""Prepare a static-only comparison outside the HMS and local preview trees."""
import hashlib,zipfile,re
from prerender import render
from pathlib import Path

root=Path(__file__).resolve().parent
files={}
def add(path,text):
    assert path not in files and '127.0.0.1' not in text and 'adventurepoke2.workers.dev' not in text
    files[path]=text.encode('utf-8')
def read(file):
    return (root/file).read_text(encoding="utf-8-sig")
html=read('compare.html').replace("http://127.0.0.1:5271/","/previous/").replace("http://127.0.0.1:5272/","/redesign/").replace('Local practice only · Use fictional guests · Changes stay in each preview','Public preview · Use fictional guests only · Practice records stay in this browser')
add('index.html',html)
add('ui.js',read('ui.js'))
add('desk.js',read('desk.js').split('\n',1)[1])
for folder in ('previous','redesign'):
    html=read(folder+'/index.html').replace('"/assets/','"/'+folder+'/assets/').replace('<title>','<title>Practice only · ')
    add(folder+'/index.html',html)
    for path in re.findall(r'"/('+folder+r'/assets/[-.\w]+)"',html):
        s=read(path)
        if path.endswith('.js'):
            assert s.count('Naamoq-HMS-Practice')==1
            s=s.replace("Naamoq-HMS-Practice","Naamoq-Compare-"+folder)
            s=s.replace("localStorage.language","localStorage.compareLanguage"+folder)
            s=s.replace("https://naamoq-rnd.adventurepoke2.workers.dev/exchange","/disabled-practice-exchange")
        add(path,s)
for name in ['Inter-license.txt','Noto-Sans-Devanagari-license.txt','shadcn-LICENSE.md']:
    add(name.replace('.md','.txt'),read(name))
render(files)
add('server.js',read('azure-server.js'))
assert len(files)==16
with zipfile.ZipFile(root/'comparison-f1.zip','w',zipfile.ZIP_DEFLATED) as z:
    for filename,data in files.items():
        z.writestr(filename,data)
        print(filename,len(data))
print('sha256',hashlib.sha256((root/'comparison-f1.zip').read_bytes()).hexdigest())
