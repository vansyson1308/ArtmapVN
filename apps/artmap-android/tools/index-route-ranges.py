#!/usr/bin/env python3
"""Generate exact allowed byte ranges and SHA256 from the pinned Valhalla TAR."""
import argparse, hashlib, json, pathlib, struct, tarfile
p=argparse.ArgumentParser();p.add_argument('tar',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);a=p.parse_args()
with a.tar.open('rb') as f:
    assert hashlib.file_digest(f,'sha256').hexdigest()=='1ebf9ab4bac5a27c4f90ef54878c960f5c605919a03f3ca4fc2e0ee0bf5b8aa4'
with tarfile.open(a.tar,'r:') as tar:
    first=tar.next();assert first.name=='index.bin' and first.offset_data==512
    index=tar.extractfile(first).read();entries=list(struct.iter_unpack('<QII',index));assert len(entries)==734
    members={m.offset_data:m.size for m in tar if m.name.endswith('.gph') and m.isfile()};assert len(members)==len(entries)
    assert all(members.get(off)==size and 0<size<=32*1024*1024 for off,_,size in entries)
ranges={}
with a.tar.open('rb') as f:
    for offset,size in [(0,512),(512,len(index))]+[(o,s) for o,_,s in entries]:
        f.seek(offset);b=f.read(size);assert len(b)==size
        ranges[f'{offset}:{size}']=hashlib.sha256(b).hexdigest()
a.output.write_text(json.dumps({'size':a.tar.stat().st_size,'sha256':'1ebf9ab4bac5a27c4f90ef54878c960f5c605919a03f3ca4fc2e0ee0bf5b8aa4','ranges':ranges},sort_keys=True,separators=(',',':'))+'\n')
