# The w9cu census report: the head re-lint of the dev units (census_head.mjs output dir) and lean's records of the easy
# and hard sets (census-records.json), per rule: distinct units it stops first, alone, at all; the class owner.
#   python3 -I census_report.py <head dir> <census-records.json> [--slots <rule>]
import json, sys, glob, collections, re
OWN = {'ts-strict': 'w9cr', 'read-after-call': 'w9cm', 'untyped-js': 'w9cl', 'global-read': 'w9cs', 'unresolved-module': 'w9cs', 'var': 'w9cn'}
head = [json.loads(l) for f in sorted(glob.glob(sys.argv[1] + '/*.jsonl')) for l in open(f)]
rec = json.load(open(sys.argv[2]))['units']
key = lambda u: (u['id'].split('~')[0], u['file'], u['unit'])
units = []
for u in head:
    if 'error' in u or not u.get('rules'): continue
    units.append({'set': 'dev', 'id': u['id'], 'file': u['file'], 'unit': u['unit'], 'first': u['first'], 'rules': u['rules'], 'findings': u['findings']})
units += [u for u in rec if u['set'] != 'dev']
def table(us):
    out = collections.defaultdict(lambda: {'first': set(), 'alone': set(), 'at_all': set()})
    for u in us:
        for r in u['rules']: out[r]['at_all'].add(key(u))
        out[u['first']]['first'].add(key(u))
        if len(set(u['rules'])) == 1: out[u['first']]['alone'].add(key(u))
    return out
if '--slots' in sys.argv:
    rule = sys.argv[sys.argv.index('--slots') + 1]
    c = collections.Counter(); ex = {}
    for u in units:
        if u['set'] != 'dev' or u['first'] != rule: continue
        f = next(f for f in u['findings'] if f['rule'] == rule)
        k = (f.get('slot'), re.sub(r'`[^`]*`', '_', f['msg'])[:60]); c[k] += 1; ex.setdefault(k, (u['id'], u['file'], f['line'], f.get('text')))
    for k, v in c.most_common(40): print(v, k, ex[k])
    sys.exit(0)
per = {s: table([u for u in units if s == 'all' or u['set'] == s]) for s in ('all', 'dev', 'easy', 'hard')}
n = lambda s, r, k: len(per[s][r][k]) if r in per[s] else 0
rows = sorted(per['all'], key=lambda r: (-n('all', r, 'alone'), -n('all', r, 'first'), -n('all', r, 'at_all')))
errs = collections.Counter(u['error'][:40] for u in head if 'error' in u)
print('dev units re-linted: %d (refused %d, admitted %d, not read %s); easy+hard refused units (records): %d' % (len(head), sum(1 for u in head if u.get('rules')), sum(1 for u in head if 'error' not in u and not u.get('rules')), dict(errs), len([u for u in rec if u['set'] != 'dev'])))
print('distinct refused units: %d' % len({key(u) for u in units}))
print()
print('| # | rule | class | all: first / alone / at all | dev (head) | easy | hard |')
print('|---|---|---|---|---|---|---|')
for i, r in enumerate(rows, 1):
    c = lambda s: '%d / %d / %d' % (n(s, r, 'first'), n(s, r, 'alone'), n(s, r, 'at_all')) if r in per[s] else '-'
    print('| %d | %s | %s | %s | %s | %s | %s |' % (i, r, OWN.get(r, 'language (w9cu)'), c('all'), c('dev'), c('easy'), c('hard')))
