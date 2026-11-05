# The census table: per rule, units (rows) and distinct units (one PR's file and unit, its mutants counted once), first /
# alone / at all; rules ordered by distinct units stopped alone. python3 -I census_table.py census-records.json [owners.json]
import json, sys, collections
d = json.load(open(sys.argv[1])); units = d['units']
key = lambda u: (u['id'].split('~')[0], u['file'], u['unit'])
def counts(us):
    out = collections.defaultdict(lambda: collections.defaultdict(set))
    for u in us:
        for r in u['rules']:
            out[r]['at_all'].add(key(u))
        out[u['first']]['first'].add(key(u))
        if len(u['rules']) == 1: out[u['first']]['alone'].add(key(u))
    return out
per = {s: counts([u for u in units if s == 'all' or u['set'] == s]) for s in ('all', 'dev', 'easy', 'hard', 'devmut')}
rows = sorted(per['all'], key=lambda r: (-len(per['all'][r]['alone']), -len(per['all'][r]['first']), -len(per['all'][r]['at_all'])))
print('distinct refused units:', len({key(u) for u in units}), '; rows:', len(units))
print('| rule | distinct: first / alone / at all | dev | easy | hard | dev mutants |'); print('|---|---|---|---|---|---|')
for r in rows:
    c = lambda s: '%d / %d / %d' % tuple(len(per[s][r][k]) for k in ('first', 'alone', 'at_all')) if r in per[s] else '-'
    print('| %s | %s | %s | %s | %s | %s |' % (r, c('all'), c('dev'), c('easy'), c('hard'), c('devmut')))
