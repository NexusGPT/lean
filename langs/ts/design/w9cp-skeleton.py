# (lane w9cp) the census's trees: per PR, a skeleton of its head commit from the blob store (every path, empty; the
# contents of the manifests, tsconfigs, jsconfigs, declaration files and the unit files), then design/w9cp-census.mjs.
#   python3 -I w9cp-skeleton.py <work dir> <lean langs/ts dir>
import json, os, subprocess, sys, shutil
D3 = '/root/runs/truth-main/research/open-code-review/d3/bench'
STORES = '/root/da-calib/checkouts'
FULL = '/root/da-bench/w9bx/work/checkouts'
DEV = 'n8n-io__n8n#42112,sveltejs__svelte#18881,mrdoob__three.js#34585,google-gemini__gemini-cli#26655,cline__cline#13827,n8n-io__n8n#42174,immich-app__immich#32498,facebook__react#36786'.split(',')
HARD = [l.strip() for l in open('/root/da-bench/hour/hard-9168ebf6b2-da19c7c3d606-1/mutants.txt') if l.strip()]
SRC = ('.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx', '.mts', '.cts')
work, lean = sys.argv[1], sys.argv[2]

def git(store, *a, **k):
    return subprocess.run(['git', '-C', store] + list(a), capture_output=True, **k)

prs = {}
for i in DEV:
    d = json.load(open(f'{D3}/hard/instances/{i}.json')) if os.path.exists(f'{D3}/hard/instances/{i}.json') else json.load(open(f'{D3}/instances/{i}.json'))
    prs.setdefault(i, {'doc': d, 'sets': set(), 'files': set()})['sets'].add('dev')
for m in HARD:
    d = json.load(open(f'{D3}/hard/instances/{m}.json'))
    pid = d['parent_of']
    p = prs.setdefault(pid, {'doc': json.load(open(f'{D3}/hard/instances/{pid}.json')), 'sets': set(), 'files': set()})
    p['sets'].add('hard'); p['files'].add(d['edit']['path'])
args, meta = [], {}
for pid, p in sorted(prs.items()):
    d = p['doc']; repo = pid.split('#')[0]; store = f'{STORES}/blobs-{repo}'; head = d['head']
    if 'dev' in p['sets']:
        r = git(store, 'diff', '--name-only', d['merge_base'], head, text=True) if os.path.isdir(store) else None
        if r is not None and r.returncode == 0: p['files'] |= {f for f in r.stdout.split() if f.endswith(SRC) and '.d.' not in f}
    full = f'{FULL}/{pid}'
    if os.path.isdir(full) and git(full, 'rev-parse', 'HEAD', text=True).stdout.strip() == head:
        tree = full
        if 'dev' in p['sets'] and not p['files']:
            r = git(full, 'diff', '--name-only', d['merge_base'], head, text=True)
            if r.returncode == 0: p['files'] |= {f for f in r.stdout.split() if f.endswith(SRC) and '.d.' not in f}
    elif os.path.isdir(store):
        tree = f'{work}/skel/{pid.replace("#", "_")}'
        if not os.path.isdir(tree):
            os.makedirs(tree)
            names = git(store, 'ls-tree', '-r', '--name-only', head, text=True).stdout.split('\n')
            for n in filter(None, names):
                f = os.path.join(tree, n); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w').close()
            base = lambda n: n.rsplit('/', 1)[-1]
            specs = sorted({n for n in names if n and (base(n) == 'package.json' or (base(n).startswith(('tsconfig', 'jsconfig')) and n.endswith('.json')) or n.endswith('.d.ts'))} | (p['files'] & set(names)))
            a = subprocess.run(['git', '-C', store, 'archive', head, '--'] + specs, capture_output=True, timeout=1800)
            if a.returncode: print(pid, 'archive', a.stderr[-300:], file=sys.stderr)
            else: subprocess.run(['tar', '-x', '-C', tree], input=a.stdout, check=True)
    else:
        meta[pid] = 'no store, no checkout'; continue
    meta[pid] = {'sets': sorted(p['sets']), 'tree': tree, 'files': len(p['files'])}
    if p['files']: args.append(f'{tree}=' + ','.join(sorted(p['files'])))
json.dump(meta, open(f'{work}/census-trees.json', 'w'), indent=1)
r = subprocess.run(['node', 'design/w9cp-census.mjs', f'{work}/census.json'] + args, cwd=lean, text=True, capture_output=True)
print(r.stdout[-2000:], r.stderr[-3000:], r.returncode)
