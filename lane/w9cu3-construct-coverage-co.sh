#!/bin/bash
# blobless depth-1 checkout of a hard instance's `commit` under co/<safe parent id>: co.sh <instance id>
set -u
D3=/root/runs/truth-main/research/open-code-review/d3
f="$D3/bench/hard/instances/$1.json"
read repo commit parent < <(python3 -I -c "import json,sys;i=json.load(open(sys.argv[1]));print(i['repo'],i['commit'],i['parent_of'])" "$f")
dest=/root/da-bench/w9cu3/work/co/$parent
[ -d "$dest/.git" ] && [ "$(git -C "$dest" rev-parse HEAD)" = "$commit" ] && { echo "have $dest"; exit 0; }
rm -rf "$dest"; mkdir -p "$dest"
git -C "$dest" init -q && git -C "$dest" config filter.lfs.process '' && git -C "$dest" config filter.lfs.smudge cat && git -C "$dest" config filter.lfs.required false && git -C "$dest" remote add origin "https://github.com/$repo.git" && nice -n 15 git -C "$dest" fetch -q --depth 1 --filter=blob:none origin "$commit" && nice -n 15 git -C "$dest" -c advice.detachedHead=false checkout -q --detach "$commit"
echo "exit $? $1 $dest $(du -sh "$dest" | cut -f1)"
