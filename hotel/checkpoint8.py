"""Offline operator workstation. Never load the signing key in a Worker."""
import json,hashlib,os,datetime as dt
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey,Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import Encoding,PrivateFormat,PublicFormat,BestAvailableEncryption,load_pem_private_key
from audit_proof import verify

def encoded(o):return json.dumps(o,sort_keys=True,separators=(',',':')).encode()
def digest(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def write_once(path,data):
    with Path(path).open('xb') as f:
        f.write(data);f.flush();os.fsync(f.fileno())
def create_key(key,pub,secret):
    if len(secret)<24 or Path(pub).exists():raise ValueError("Use separate protected key and fresh public destination")
    k=Ed25519PrivateKey.generate()
    write_once(key,k.private_bytes(Encoding.PEM,PrivateFormat.PKCS8,BestAvailableEncryption(secret.encode())))
    write_once(pub,k.public_key().public_bytes(Encoding.Raw,PublicFormat.Raw))
def checked(path,pub):
    obj=json.loads(Path(path).read_bytes())
    Ed25519PublicKey.from_public_bytes(Path(pub).read_bytes()).verify(bytes.fromhex(obj["signature"]),encoded(obj["body"]))
    return obj["body"]
def attest(evidence,archive,key,pub,secret,destination,prior=None):
    previous=checked(prior,pub) if prior else None
    record=verify(**evidence,anchor=previous["record"] if previous else None)
    if previous and previous["record"]["seq"]>=record["seq"]:raise ValueError("Checkpoint did not advance")
    body={"record":record,"archive":digest(archive),"at":dt.datetime.now(dt.timezone.utc).isoformat(),"previous":digest(prior) if prior else None}
    signing=load_pem_private_key(Path(key).read_bytes(),password=secret.encode())
    sig=signing.sign(encoded(body))
    Ed25519PublicKey.from_public_bytes(Path(pub).read_bytes()).verify(sig,encoded(body))
    write_once(destination,encoded({"body":body,"signature":sig.hex()}))
def authorize(checkpoint,pub,archive,pinned,workspace,outlet):
    if digest(checkpoint)!=pinned:raise ValueError("Checkpoint does not match separate catalogue")
    b=checked(checkpoint,pub)
    if (b["record"]["workspace"],b["record"]["outlet"])!=(workspace,outlet) or b["archive"]!=digest(archive):raise ValueError("Archive mismatch")
    return b["archive"]
def monitor(data):
    alerts=[]
    if data["size"]>=4000000:alerts.append("capacity")
    if not data["balanced"]:alerts.append("payment_difference")
    if data["denied"]>=10:alerts.append("denied_requests")
    return {"alerts":alerts,"revision":data["revision"],"journal_rows":data["journal"]["n"],"observed":dt.datetime.now(dt.timezone.utc).isoformat()}
if __name__=="__main__":
    import argparse,getpass
    parser=argparse.ArgumentParser()
    parser.add_argument("action",choices=["init","attest","verify","monitor"])
    parser.add_argument("--public");parser.add_argument("--private")
    parser.add_argument("--archive");parser.add_argument("--evidence");parser.add_argument("--prior")
    parser.add_argument("--checkpoint");parser.add_argument("--pinned");parser.add_argument("--workspace");parser.add_argument("--outlet")
    a=parser.parse_args()
    if a.action=="init":create_key(a.private,a.public,getpass.getpass("Key passphrase: "))
    if a.action=="attest":
        attest(json.loads(Path(a.evidence).read_bytes()),a.archive,a.private,a.public,getpass.getpass("Key passphrase: "),a.checkpoint,a.prior)
        print(digest(a.checkpoint))
    if a.action=="verify":print(authorize(a.checkpoint,a.public,a.archive,a.pinned,a.workspace,a.outlet))
    if a.action=="monitor":
        m=monitor(json.loads(Path(a.evidence).read_bytes()))
        print(json.dumps(m));raise SystemExit(2 if m['alerts'] else 0)
