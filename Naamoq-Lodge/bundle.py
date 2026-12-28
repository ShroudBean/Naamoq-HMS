from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256

def package(name, files):
    with ZipFile(name, 'w', ZIP_DEFLATED) as archive:
        for f in files:
            archive.write(f)
        if 'source' in name:
            archive.writestr('evidence/', '')
    with ZipFile(name) as archive:
        assert archive.testzip() is None
    print(name, sha256(Path(name).read_bytes()).hexdigest())

p = Path('evidence')
release = Path('Naamoq-Lodge-preview.zip')
digest = sha256(release.read_bytes()).hexdigest()
for mode in ['local', 'live']:
    log = (p / ('final-' + mode + '.txt')).read_text(encoding='utf8')
    assert digest in log and log.count('PASS ') == 18 and 'PASS motion' in log
with ZipFile(release) as archive:
    for f in archive.namelist():
        assert Path(f).read_bytes() == archive.read(f)
package('Naamoq-Lodge-source.zip', [
    'server.js','README.md','QA.md','DESIGN.md','art.cjs','proof.cjs','compare.cjs',
    'compare-template.html','render.py','verify.py','bundle.py',
    *Path('public').glob('*'),*Path('art').glob('*.png')
])
package('Naamoq-Lodge-review.zip', [
    'QA.md','Compare-Naamoq.html',*p.glob('live-*.png'),*p.glob('original*.png'),
    *p.glob('comparison-*.png'),*p.glob('final-*.txt'),p/'links.txt',p/'originals.txt'
])
