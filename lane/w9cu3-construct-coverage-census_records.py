# The w9cu census from lean's own records: every refused unit of the dev PRs (the calibration records), the easy set and
# the hard set; per rule: first (the row's coverage rule), alone (the unit's refusing rules are only that one), at all.
# A refused row's advice is its refusing findings (pr.mjs: u.findings.slice(0, 8)); a row with 8 is marked capped.
#   python3 -I census_records.py <out.json>
import json, glob, os, sys, collections
D = '/root/runs/truth-main/research/open-code-review/d3'
SETS = {
    'dev': [('%s/calib/records/lean/%s.json' % (D, pr), pr) for pr in json.load(open(D + '/calib/tables/fire.json'))['input_prs']],
    'easy': [(f, os.path.basename(f)[:-5]) for f in sorted(glob.glob('/root/da-bench/hour/s75-cc324c1c28-dac7578e2a57-1/cause/instances/*/lean/*.json'))],
    'hard': [(f, os.path.basename(f)[:-5]) for f in sorted(glob.glob('/root/da-bench/hour/hard-all-f2ddb887d4-daa34681e63c-1/cause/instances/*/lean/*.json'))],
    'devmut': [(f, os.path.basename(f)[:-5]) for f in sorted(glob.glob('/root/da-bench/hour/dev-f2ddb887d4-daa34681e63c-1/cause/instances/*/lean/*.json'))],
}
units = []
for s, files in SETS.items():
    for f, rid in files:
        r = json.load(open(f))
        for row in r.get('lean_rows') or []:
            cov = row.get('coverage', '')
            if not cov.startswith('refused:') or 'covered-by' in row: continue
            adv = row.get('advice') or []
            rules = sorted({a['rule'] for a in adv} | {cov[8:]})
            units.append({'set': s, 'id': rid, 'file': row['file'], 'unit': row['unit'], 'first': cov[8:], 'rules': rules,
                          'capped': len(adv) >= 8, 'verdict': row.get('verdict'),
                          'advice': [{'line': a.get('line'), 'rule': a['rule'], 'msg': (a.get('msg') or '')[:160]} for a in adv]})
table = {}
for s in list(SETS) + ['all']:
    us = [u for u in units if s == 'all' or u['set'] == s]
    first = collections.Counter(u['first'] for u in us)
    alone = collections.Counter(u['rules'][0] for u in us if len(u['rules']) == 1)
    atall = collections.Counter(r for u in us for r in u['rules'])
    ids = collections.defaultdict(set)
    for u in us:
        for r in u['rules']: ids[r].add(u['id'])
    table[s] = {'units': len(us), 'records': len({u['id'] for u in us}), 'rules': {r: {'first': first[r], 'alone': alone[r], 'at_all': atall[r], 'records': len(ids[r])} for r in atall}}
json.dump({'units': units, 'table': table}, open(sys.argv[1], 'w'), indent=1)
for s in table: print(s, table[s]['units'], 'units on', table[s]['records'], 'records')
