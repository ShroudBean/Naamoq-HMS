from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
from shutil import copyfile
dist=Path('dist')
out=Path('artifacts')
out.mkdir(exist_ok=True)
assert (dist/'index.html').exists() and len(list(dist.glob('hotel-*.webp')))==5
with ZipFile(out/'naamoq-hotel-tour.zip','w',ZIP_DEFLATED) as z:
    for p in dist.rglob('*'):
        if not p.is_file():continue
        assert p.suffix in ('.css','.html','.js','.woff2','.webp','.svg','.txt'),p
        z.write(p,'public/'+p.relative_to(dist).as_posix())
    z.write('server.cjs','server.js')
print('deployment sha256',sha256((out/'naamoq-hotel-tour.zip').read_bytes()).hexdigest(),flush=True)

