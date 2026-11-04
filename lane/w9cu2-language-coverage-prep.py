# prep.py <id>...: an easy or hard instance's PR checkout under work/checkouts, by the harness's own common.checkout
import json, sys, os
D3 = '/root/runs/truth-main/research/open-code-review/d3'
sys.path.insert(0, D3 + '/harness'); import common
for i in sys.argv[1:]:
    p = f'{D3}/bench/hard/instances/{common.safe_id(i)}.json'
    if not os.path.exists(p): p = f'{D3}/bench/instances/{common.safe_id(i)}.json'
    inst = json.load(open(p))
    dest = f'/root/da-bench/w9cu2/work/checkouts/{common.safe_id(inst["parent_of"])}'
    if os.path.isdir(dest): print('have', dest); continue
    print(i, common.checkout(dest, inst['repo'], inst['base'], inst['head']), flush=True)
