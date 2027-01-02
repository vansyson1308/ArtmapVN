#!/usr/bin/env python3
"""Publish only exact, tested 0.2.0 artifacts, sequentially and with verification."""
import hashlib, json, os, pathlib, shutil, subprocess, tempfile, zipfile

R = os.environ["GH_REPO"]
m = json.loads(pathlib.Path(".github/ARTMAPVN-0.2.0-manifest.json").read_text())
tag = m["tag"]; target = m["target"]; tree = m["tree"]
def gh(*args, capture=True, **kwargs):
    p = subprocess.run(["gh", *args], check=True, text=capture, capture_output=capture, **kwargs)
    return p.stdout if capture else None
def api(path): return json.loads(gh("api", f"repos/{R}/{path}"))
def sha(p):
    with p.open("rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()
def checks():
    pr=api("pulls/2")
    assert pr["merged"] and pr["head"]["sha"]==target and pr["base"]["ref"]=="main", pr["state"]
    commit=api("git/commits/"+pr["merge_commit_sha"])
    assert commit["tree"]["sha"]==tree and target in [p["sha"] for p in commit["parents"]]
    assert api("git/ref/heads/main")["object"]["sha"]==pr["merge_commit_sha"]
    assert api("git/commits/"+target)["tree"]["sha"]==tree
    for run in m["verified_runs"]:
        r=api("actions/runs/"+str(run["id"]))
        assert r["head_sha"]==run["sha"] and r["status"]=="completed" and r["conclusion"]=="success", run
    tags=[r for r in api("git/matching-refs/tags/"+tag) if r["ref"]=="refs/tags/"+tag]
    existing=[r for r in api("releases?per_page=100") if r["tag_name"]==tag]
    assert len(existing)<=1 and len(tags)<=1
    if tags: assert tags[0]["object"]["sha"]==target
    if existing:
        assert existing[0]["target_commitish"]==target
        if not existing[0]["draft"]: assert tags
    else: assert not tags
    return existing[0] if existing else None
def extract(outer, member, output):
    with zipfile.ZipFile(outer) as z:
        names=z.namelist()
        assert len(names)==len(set(names))
        assert all(not pathlib.PurePosixPath(n).is_absolute() and '..' not in pathlib.PurePosixPath(n).parts for n in names)
        matches=[n for n in names if n==member or pathlib.PurePosixPath(n).name==member]
        assert len(matches)==1, (member,matches)
        with z.open(matches[0]) as src, output.open("wb") as dst:
            shutil.copyfileobj(src,dst,1024*1024)
def verify_desktop(p,spec,notices):
    with zipfile.ZipFile(p) as z:
        names=z.namelist()
        assert len(names)==len(set(names))
        assert all(n.startswith("ArtmapVN/") and '..' not in pathlib.PurePosixPath(n).parts for n in names)
        manifest=json.loads(z.read("ArtmapVN/BUILD.json"))
        assert manifest["sourceCommit"]==spec["source_sha"] and manifest["sourceTree"]==spec["source_tree"], manifest
        assert manifest["edition"]=="vietnam-mainland"
        assert manifest["requiredMap"]["sha256"]==m["map_sha"] and manifest["requiredMap"]["name"]=="vietnam-mainland-20270101.pmtiles"
        assert manifest["routeSource"]["sha256"]=="bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617"
        assert manifest["addressIndex"]["rows"]==76997
        sums=z.read("ArtmapVN/SHA256SUMS").decode().splitlines()
        rels={rel:h for h,rel in (line.split("  ",1) for line in sums)}
        assert len(rels)==len(sums)==75
        assert { "ArtmapVN/"+n for n in rels }==set(n for n in names if not n.endswith("/"))-{"ArtmapVN/SHA256SUMS"}
        for rel,expected in rels.items():
            with z.open("ArtmapVN/"+rel) as f: assert hashlib.file_digest(f,"sha256").hexdigest()==expected,rel
        for n in names:
            if n.startswith("ArtmapVN/licenses/") and not n.endswith("/") and z.getinfo(n).file_size<1024*1024:
                (notices/pathlib.PurePosixPath(n).name).write_bytes(z.read(n))
        return {"unpacked_bytes":sum(i.file_size for i in z.infolist()),"members":len(rels)}
def verify_apk(p):
    with zipfile.ZipFile(p) as z:
        names=set(z.namelist())
        assert "lib/arm64-v8a/libvalhalla-wrapper.so" in names
        assert "lib/x86_64/libvalhalla-wrapper.so" in names
        for name in ("hanoi-addresses","vietnam-addresses","vietnam-gazetteer"):
            assert z.read("assets/data/"+name+".json.pack").startswith(b"\x1f\x8b")
        assert "assets/packs/manifest.json" in names
        manifest=json.loads(z.read("assets/packs/manifest.json"))
        assert manifest["mapSha256"]==m["map_sha"]
        assert len(manifest["routeSha256"]) == 64
        assert manifest["sourcePbfSha256"]=="bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617"
        m["route_sha"]=manifest["routeSha256"]
        m["route_bytes"]=manifest["routeSize"]
def fetch_outer(spec,root):
    aid=spec["artifact_id"]; info=api("actions/artifacts/"+str(aid))
    assert not info["expired"] and info["name"]==spec["artifact_name"] and info["workflow_run"]["id"]==spec["run_id"] and info["workflow_run"]["head_sha"]==spec["run_sha"], info
    assert info["digest"]=="sha256:"+spec["outer_sha"]
    out=root/"outer.zip"
    # Do not retain or load the large outer zip in memory.
    with out.open("wb") as f:
        subprocess.run(["gh","api",f"repos/{R}/actions/artifacts/{aid}/zip"],check=True,stdout=f)
    assert sha(out)==spec["outer_sha"], spec["artifact_name"]
    return out
def upload_and_check(p,expected):
    assert p.stat().st_size<2*1024**3 and sha(p)==expected
    assets=api("releases/"+str(release_id)+"/assets?per_page=100")
    matches=[a for a in assets if a["name"]==p.name]
    assert len(matches)<=1
    if not matches:
        assert not release_was_public, "Cannot change public release"
        print("Uploading", p.name, p.stat().st_size, flush=True)
        gh("release","upload",tag,str(p),capture=False)
        matches=[a for a in api("releases/"+str(release_id)+"/assets?per_page=100") if a["name"]==p.name]
    assert len(matches)==1, p.name
    a=matches[0]
    assert a["size"]==p.stat().st_size and a["state"]=="uploaded", a
    if a.get("digest"):
        assert a["digest"]=="sha256:"+expected, a
    else:
        verification=p.parent/"draft-check"; verification.mkdir(exist_ok=True)
        import time
        for attempt in range(4):
            (verification/p.name).unlink(missing_ok=True)
            result=subprocess.run(["gh","release","download",tag,"--dir",str(verification),"--pattern",p.name])
            if result.returncode==0: break
            time.sleep(5*(attempt+1))
        assert result.returncode==0 and sha(verification/p.name)==expected
        (verification/p.name).unlink();verification.rmdir()
    print("Verified GitHub attachment",p.name,expected,flush=True)
existing=checks()
with tempfile.TemporaryDirectory(prefix="artmap-publish-") as td:
    root=pathlib.Path(td)
    if not existing:
        gh("release","create",tag,"--draft","--target",target,"--title",m["title"],"--notes-file",".github/ARTMAPVN-RELEASE-0.2.0.md",capture=False)
        existing=next(r for r in api("releases?per_page=100") if r["tag_name"]==tag)
    release_id=existing["id"]
    release_was_public=not existing["draft"]
    sums=[]; metrics={}
    notices=root/"third-party-licenses";notices.mkdir()
    for p in pathlib.Path(".github/artmapvn-v02-licenses").iterdir():
        if p.is_file():shutil.copyfile(p,notices/p.name)
    for spec in m["artifacts"]:
        outer=fetch_outer(spec,root)
        outputs=[]
        for file in spec["files"]:
            p=root/file["name"];extract(outer,file["member"],p)
            digest=sha(p)
            if file.get("sha"):assert digest==file["sha"],p.name
            if file["kind"]=="desktop":metrics[p.name]=verify_desktop(p,file,notices)
            if file["kind"]=="apk":verify_apk(p)
            if file["kind"]=="map":assert digest==m["map_sha"]
            if file["kind"]=="route":
                assert digest==m["route_sha"] and p.stat().st_size==m["route_bytes"]
            if file["kind"]=="manifest":
                data=json.loads(p.read_text())
                assert data["routeSha256"]==m["route_sha"] and data["routeSize"]==m["route_bytes"]
                assert data["mapSha256"]==m["map_sha"]
                assert data["sourcePbfSha256"]=="bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617"
            outputs.append((p,digest))
        outer.unlink()
        for p,digest in outputs:
            metrics.setdefault(p.name,{})["download_bytes"]=p.stat().st_size
            upload_and_check(p,digest)
            sums.append((p.name,digest)); p.unlink()
    # Source attribution and licenses accompany all platform packages.
    for file in m.get("extra_files",[]):
        p=root/file["name"];shutil.copyfile(file["source"],p)
        digest=sha(p);upload_and_check(p,digest);sums.append((p.name,digest));p.unlink()
    license_zip=root/"ArtmapVN-OpenSource-Licenses.zip"
    with zipfile.ZipFile(license_zip,"w",compression=zipfile.ZIP_DEFLATED) as z:
        for p in sorted(notices.iterdir()):
            info=zipfile.ZipInfo(p.name,date_time=(2027,1,1,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(info,p.read_bytes())
    digest=sha(license_zip);upload_and_check(license_zip,digest);sums.append((license_zip.name,digest));license_zip.unlink()
    metrics_file=root/"PACKAGE-SIZES.json"
    metrics_file.write_text(json.dumps(metrics,indent=2)+"\n")
    digest=sha(metrics_file);upload_and_check(metrics_file,digest);sums.append((metrics_file.name,digest));metrics_file.unlink()
    checksums=root/"SHA256SUMS.txt"
    checksums.write_text("".join(f"{h}  {n}\n" for n,h in sorted(sums)))
    digest=sha(checksums);upload_and_check(checksums,digest);sums.append((checksums.name,digest))
    assert set(a["name"] for a in api("releases/"+str(release_id)+"/assets?per_page=100"))==set(n for n,_ in sums)
    if not release_was_public: gh("release","edit",tag,"--draft=false",capture=False)
    release=json.loads(gh("release","view",tag,"--json","isDraft,tagName,url,assets"))
    assert not release["isDraft"] and release["tagName"]==tag
    assert api("git/ref/tags/"+tag)["object"]["sha"]==target
    assert set(a["name"] for a in release["assets"])==set(n for n,_ in sums)
    # Verify public downloads anonymously, one file at a time.
    for n,h in sums:
        p=root/"public-check"
        url=f"https://github.com/{R}/releases/download/{tag}/{n}"
        subprocess.run(["curl","-fLsS","--retry","4","--retry-all-errors","--max-time","90","--range","0-0",url,"-o",str(p)],check=True)
        assert p.stat().st_size>0
        p.unlink()
        print("Verified anonymous availability:", n, flush=True)
    print("Verified anonymous release URLs and server asset SHA256:",release["url"],flush=True)
