"""Cold snapshot utility for a stopped, dedicated Miniflare persistence root.
The secret and independent catalogue digest must be stored outside the archive.
Never pass secrets as command line parameters.
"""
import argparse, hashlib, io, os, sqlite3, tempfile, json, pathlib, zipfile, getpass
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
from cryptography.exceptions import InvalidTag
Path=pathlib.Path
MAGIC=b'Naamoq-MF-07'
def derive(password,salt):
    if len(password)<24:raise ValueError("Use a strong secret of 24 or more characters")
    return Scrypt(salt=salt,length=32,n=2**15,r=8,p=1).derive(password.encode())
def digest(b):return hashlib.sha256(b).hexdigest()
def check(root):
    databases=list(root.rglob('*.sqlite'))
    if not databases:raise ValueError('No persisted database')
    for db in databases:
        con=sqlite3.connect(db.resolve().as_uri()+'?mode=ro',uri=True)
        try:
            if con.execute('pragma integrity_check').fetchall()!=[("ok",)]:raise ValueError('Invalid SQLite database')
        finally:con.close()
def backup(root,destination,password):
    root=Path(root).resolve()
    if Path(destination).resolve().is_relative_to(root):raise ValueError('Choose a separate location')
    if any(x.is_symlink() or x.is_junction() for x in root.rglob('*')):raise ValueError('No links')
    check(root)
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
        for x in sorted(root.rglob('*')):
            if x.is_file():z.write(x,x.relative_to(root).as_posix())
    salt,nonce=os.urandom(16),os.urandom(12)
    blob=MAGIC+salt+nonce+AESGCM(derive(password,salt)).encrypt(nonce,out.getvalue(),MAGIC)
    with open(destination,'xb') as f:f.write(blob)
    return digest(blob)
def restore(source,destination,password,catalogue):
    dest=Path(destination).absolute()
    if dest.exists() or dest.is_symlink():raise FileExistsError(dest)
    data=Path(source).read_bytes()
    if digest(data)!=catalogue or not data.startswith(MAGIC):raise ValueError('Wrong archive or catalogue')
    chunk=data[len(MAGIC):]
    plain=AESGCM(derive(password,chunk[:16])).decrypt(chunk[16:28],chunk[28:],MAGIC)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        root=Path(tmp)/'state'
        root.mkdir()
        root=root.resolve()
        with zipfile.ZipFile(io.BytesIO(plain)) as z:
            for entry in z.infolist():
                f=(root/entry.filename).resolve()
                if not f.is_relative_to(root) or ':' in entry.filename or entry.is_dir():raise ValueError('Unsafe archive')
                f.parent.mkdir(parents=True,exist_ok=True)
                with f.open('xb') as out:out.write(z.read(entry))
        check(root)
        root.rename(dest)
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode',choices=['backup','restore'])
    parser.add_argument('source');parser.add_argument('destination')
    parser.add_argument('--catalogue')
    parser.add_argument('--stopped',action='store_true',required=True)
    args=parser.parse_args()
    secret=getpass.getpass('Independent backup passphrase: ')
    if args.mode=='backup':print(backup(args.source,args.destination,secret))
    else:restore(args.source,args.destination,secret,args.catalogue)

