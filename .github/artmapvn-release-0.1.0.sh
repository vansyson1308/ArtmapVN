#!/usr/bin/env bash
set -euo pipefail
tag=artmapvn-v0.1.0
pr="$(gh api repos/$GH_REPO/pulls/1)"
jq -e --arg sha "$SOURCE" '.merged and .head.sha==$sha and .base.ref=="main" and (.merge_commit_sha|type=="string")' <<< "$pr"
merge="$(jq -er '.merge_commit_sha' <<< "$pr")"
gh api repos/$GH_REPO/git/commits/$merge | jq -e --arg tree "$TREE" --arg sha "$SOURCE" '.tree.sha==$tree and any(.parents[]; .sha==$sha)'
gh api repos/$GH_REPO/git/ref/heads/main | jq -e --arg merge "$merge" '.object.sha==$merge'
gh api repos/$GH_REPO/git/commits/$SOURCE | jq -e --arg tree "$TREE" '.tree.sha==$tree'
for run in $CANDIDATE_RUN $PRIMARY_RUNS; do
  gh api repos/$GH_REPO/actions/runs/$run | jq -e --arg sha "$SOURCE" '.head_sha==$sha and .status=="completed" and .conclusion=="success"'
done
# Explicit owner-approved Windows/Linux release scope. Only the twice-cancelled
# non-target macOS job may be absent; all 11 other engine checks must succeed.
# If the entire native matrix succeeds, that is also acceptable.
gh api repos/$GH_REPO/actions/runs/$NATIVE_RUN | jq -e --arg sha "$SOURCE" '.head_sha==$sha and .status=="completed" and (.conclusion=="success" or .conclusion=="failure")'
gh api repos/$GH_REPO/actions/runs/$NATIVE_RUN/jobs | jq -e '
  .jobs | length==12 and ([.[].name]|unique|length)==12 and
  (map(select(.name=="test (macos-latest)"))|length)==1 and
  all(.[]; .status=="completed" and (if .name=="test (macos-latest)" then (.conclusion=="cancelled" or .conclusion=="success") else .conclusion=="success" end))'
gh api repos/$GH_REPO/actions/runs/$CANDIDATE_RUN/jobs | jq -e '[.jobs[]|{name,conclusion}]|length==2 and all(.[]; .conclusion=="success") and (map(.name)|sort)==["prepare-and-linux","windows"]'
# Existing release or tag is a hard stop. Never overwrite any existing release.
if gh release view "$tag" --json tagName; then exit 1; fi
gh api repos/$GH_REPO/git/matching-refs/tags/$tag | jq -e --arg ref "refs/tags/$tag" 'all(.[];.ref!=$ref)'
mkdir assets
verify_artifact() {
  local platform="$1" id="$2" outersha="$3" innersha="$4"
  local rc="ArtmapVN-Hanoi-$platform-RC"
  local dst="ArtmapVN-Hanoi-$platform-x64-v0.1.0.zip"
  gh api repos/$GH_REPO/actions/artifacts/$id | jq -e --arg sha "$SOURCE" --arg digest "sha256:$outersha" --arg name "$rc" --argjson run "$CANDIDATE_RUN" '.name==$name and .digest==$digest and .expired==false and .workflow_run.id==$run and .workflow_run.head_sha==$sha'
  gh api repos/$GH_REPO/actions/artifacts/$id/zip > "$platform-outer.zip"
  echo "$outersha  $platform-outer.zip" | sha256sum -c -
  python - "$platform" "$rc" "$dst" "$innersha" <<'PY'
import sys,zipfile,hashlib,json,os,pathlib
platform,rc,dst,sha=sys.argv[1:]
with zipfile.ZipFile(platform+'-outer.zip') as outer:
    assert outer.namelist()==[rc+'.zip']
    data=outer.read(rc+'.zip')
    assert hashlib.sha256(data).hexdigest()==sha
    pathlib.Path('assets',dst).write_bytes(data)
with zipfile.ZipFile(pathlib.Path('assets',dst)) as z:
    names=z.namelist()
    assert len(names)==len(set(names))
    assert all(n.startswith('ArtmapVN/') and '..' not in pathlib.PurePosixPath(n).parts and not n.endswith('/') for n in names)
    prefix='ArtmapVN/'
    m=json.loads(z.read(prefix+'BUILD.json'))
    assert m['sourceCommit']==os.environ['SOURCE'] and m['sourceTree']==os.environ['TREE']
    assert m['routerBuildPlatform']==platform.lower()+'-x64' and m['routerDefault'] and m['integratedLauncher']
    lines=z.read(prefix+'SHA256SUMS').decode().splitlines()
    hashes={rel:digest for digest,rel in (line.split('  ',1) for line in lines)}
    assert len(lines)==len(hashes)==89 and {prefix+n for n in hashes}==set(names)-{prefix+'SHA256SUMS'}
    for rel,digest in hashes.items():
        assert hashlib.file_digest(z.open(prefix+rel),'sha256').hexdigest()==digest,rel
    assert hashes['data/hanoi-20270101.pmtiles']=='0f742449dd82405460f84987b200870d7400a5c33aceab00e339ddbb72b277af'
    assert hashes['router/data/hanoi-motorcycle.osm.pbf']=='60adf0ea4d7117d555f575382eae0f825a381d00daade7b20e91470940b91fd2'
    assert {'START-ARTMAPVN.cmd','START-ARTMAPVN.sh','START-HERE.txt','RELEASE-START.md','OFFLINE-DATA.md','dist/index.html','dist/assets/OpenSans-OFL.txt','router/data/hanoi-motorcycle.osrm.mldgr','router/README.md','router/LICENSE-ODbL-1.0.txt','router/OSRM-LICENSE.txt','licenses/Ezu-LICENSE-MIT','licenses/Ezu-LICENSE-APACHE','licenses/Leaflet-LICENSE.txt','licenses/PMTiles-LICENSE.txt','licenses/fflate-LICENSE.txt','licenses/Brush-CREDITS.md'}<=set(hashes)
    assert not any(n.startswith('start-artmap') for n in hashes)
    print(platform,len(hashes),'verified members')
PY
}
verify_artifact Linux 18450979563 e7c5d1b354f93fa08be30c107aefdd533e6207ec2c8cd6c1298cc25ff7f92bd9 218559476769507a138c16fbabca674aca0371c03d1c2ca860d80d91aae60396
verify_artifact Windows 18453462571 89a587f9ff6825639fa6cc83e05df4f7b2be0e95753dca50f230375ea0b05216 849b15305b63d3d9d525e8f1c0a6104824e20d668dc0bbd479740287f416ac2b
(cd assets && sha256sum ArtmapVN-*.zip > SHA256SUMS.txt)
gh release create "$tag" --draft --target "$SOURCE" --title "ArtmapVN 0.1.0 — Hanoi Offline Edition" --notes-file .github/ARTMAPVN-RELEASE-0.1.0.md
gh release upload "$tag" assets/ArtmapVN-*.zip assets/SHA256SUMS.txt
gh release view "$tag" --json isDraft,tagName,targetCommitish,assets | jq -e --arg sha "$SOURCE" --arg tag "$tag" '.isDraft and .tagName==$tag and .targetCommitish==$sha and (.assets|length)==3'
mkdir download-check
gh release download "$tag" --dir download-check --pattern 'ArtmapVN-*.zip' --pattern SHA256SUMS.txt
cmp assets/SHA256SUMS.txt download-check/SHA256SUMS.txt
(cd download-check && sha256sum -c SHA256SUMS.txt)
# Only after draft asset integrity has been independently checked, publish.
gh release edit "$tag" --draft=false
gh release view "$tag" --json isDraft,tagName,url --jq '.'
gh api repos/$GH_REPO/git/ref/tags/$tag | jq -e --arg sha "$SOURCE" '.object.sha==$sha'
mkdir public-check
for asset in assets/*; do
  name="$(basename "$asset")"
  curl --fail --location --retry 3 --retry-all-errors --max-time 180 "https://github.com/$GH_REPO/releases/download/$tag/$name" -o "public-check/$name"
done
cmp assets/SHA256SUMS.txt public-check/SHA256SUMS.txt
(cd public-check && sha256sum -c SHA256SUMS.txt)
echo "Verified anonymous public downloads: https://github.com/$GH_REPO/releases/tag/$tag"
