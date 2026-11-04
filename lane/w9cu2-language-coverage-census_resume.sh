#!/bin/bash
# census_resume.sh <lean tree> <out dir>: wait for the running census_all (pid in <out>/all.pid), then rerun census_all on
# every repository until each has all its units in <out> (census_head.mjs skips the units already written); runs only
# while /root/runs/LIFT exists and / has 41 GB free, else waits
lean=$1; out=$2
while kill -0 "$(cat $out/all.pid)" 2>/dev/null; do sleep 60; done
repos="cline__cline n8n-io__n8n facebook__react mrdoob__three.js microsoft__typescript-go sveltejs__svelte immich-app__immich bluewave-labs__Checkmate google-gemini__gemini-cli nodejs__node"
for round in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  todo=$(python3 -I - "$out" $repos <<'PY'
import json, sys, collections, os
out = sys.argv[1]; want = collections.Counter(json.loads(l)['repo'] for l in open('/root/da-bench/w9cu2/work/dev-units.jsonl'))
for r in sys.argv[2:]:
    p = f'{out}/{r}.jsonl'; have = sum(1 for _ in open(p)) if os.path.exists(p) else 0
    if have < want[r]: print(r)
PY
)
  [ -z "$todo" ] && { echo "all units written $(date)"; exit 0; }
  while [ ! -e /root/runs/LIFT ] || [ "$(df -BG --output=avail / | tail -1 | tr -dc 0-9)" -lt 41 ]; do echo "wait $(date) $(df -BG --output=avail / | tail -1)"; sleep 300; done
  echo "round $round $(date): $todo"
  bash /root/da-bench/w9cu2/work/scripts/census_all.sh "$lean" "$out" $todo
done
