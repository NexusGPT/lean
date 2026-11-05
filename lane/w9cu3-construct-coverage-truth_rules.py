# The hard truth units (ledger rows) and the rules refusing them: python3 -I truth_rules.py <run dir> [rule ...]
import json, sys, os
run = sys.argv[1]; want = set(sys.argv[2:])
L = json.load(open(run + '/ledger/ledger.json'))
for r in L['rows']:
    unit = (r.get('edit') or {}).get('unit'); path = (r.get('edit') or {}).get('path')
    f = '%s/cause/instances/%s/lean/%s.json' % (run, r['id'], r['id'])
    if not os.path.exists(f): continue
    for row in json.load(open(f)).get('lean_rows') or []:
        if row.get('unit') != unit or not str(row.get('file', '')).endswith(path.split('/')[-1]): continue
        cov = row.get('coverage', ''); rules = sorted({a['rule'] for a in row.get('advice') or []} | ({cov[8:]} if cov.startswith('refused:') else set()))
        if not want or want & set(rules): print(r['id'], unit, row.get('verdict'), cov, rules, r.get('cause'))
