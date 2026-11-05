# one hard instance through hard_check.check_one on a w9bx checkout: python3 -I one.py <lean-root> <id> [K=V ...]
import json,os,sys
D3='/root/runs/truth-main/research/open-code-review/d3'
sys.path.insert(0, D3+'/harness'); sys.path.insert(0, D3+'/bench')
import common, hard_check
lean, i = sys.argv[1], sys.argv[2]
env = dict(x.split('=',1) for x in sys.argv[3:])
env.setdefault('NODE_OPTIONS', '--max-old-space-size=3072')
inst=json.load(open(f'{D3}/bench/hard/instances/{common.safe_id(i)}.json'))
root=f'/root/da-bench/w9cu3/work/co/{common.safe_id(inst["parent_of"])}'
os.environ['TMPDIR']='/root/da-bench/w9cu3/work/tmp'; os.makedirs(os.environ['TMPDIR'], exist_ok=True); import tempfile; tempfile.tempdir=os.environ['TMPDIR']
r=hard_check.check_one(lean, root, inst, env)
print(json.dumps(dict(r, id=i), sort_keys=True), flush=True)
