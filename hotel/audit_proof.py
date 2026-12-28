"""Verify outlet journal coverage against audit hashes and an independent earlier checkpoint."""
from collections import Counter
import hashlib,json,os
from pathlib import Path

def fingerprint(values):
    return hashlib.sha256(json.dumps(values,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()

def verify(workspace,outlet,audit,journal,anchor=None):
    last=0
    previous="origin"
    known=False
    money=Counter()
    for row in audit:
        if row['outlet']!=outlet or row['seq']<=last or row['previous']!=previous:
            raise ValueError('Order or outlet mismatch')
        last=row['seq']
        previous=fingerprint([row[x] for x in ['outlet','at','actor','action','revision','previous','requestId','outcome']])
        if previous!=row['digest']:raise ValueError("Audit changed")
        if anchor and anchor==dict(workspace=workspace,outlet=outlet,seq=last,digest=previous):known=True
        if row['action'].startswith('journal '):money[row['action']]+=1
    if not last or anchor and not known:raise ValueError("Missing trusted checkpoint")
    cursor=0
    for row in journal:
        if row['outlet']!=outlet or row['seq']<=cursor:raise ValueError("Ledger order")
        cursor=row['seq']
        entry=[row[x] for x in ['outlet','shift','at','actor','kind','reference','method','amount','reason','revision']]
        money['journal '+row['kind']+' '+fingerprint(entry)]-=1
    if any(money.values()):raise ValueError('Journal changed')
    return dict(workspace=workspace,outlet=outlet,seq=last,digest=previous)

def seal(path,checkpoint):
    with Path(path).open('x',encoding='utf-8') as out:
        json.dump(checkpoint,out,sort_keys=True)
        out.flush();os.fsync(out.fileno())

if __name__=='__main__':
    import argparse
    args=argparse.ArgumentParser()
    args.add_argument('evidence')
    args.add_argument('new_checkpoint')
    args.add_argument('--prior')
    a=args.parse_args()
    data=json.loads(Path(a.evidence).read_text(encoding='utf8'))
    earlier=json.loads(Path(a.prior).read_text(encoding='utf8')) if a.prior else None
    proof=verify(data['workspace'],data['outlet'],data['audit'],data['journal'],earlier)
    seal(a.new_checkpoint,proof)
    print('Verified',len(data['audit']),'audit and',len(data['journal']),'journal rows')
