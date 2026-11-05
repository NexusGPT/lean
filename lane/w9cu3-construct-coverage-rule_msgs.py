# Full refusing messages of one rule (first rule of a refused row), per distinct unit, from the sets the census reads.
#   python3 -I rule_msgs.py <rule> <start> <len>
import json, glob, os, sys, collections, re
sys.argv += []
D = '/root/runs/truth-main/research/open-code-review/d3'
SETS = {
    'dev': ['%s/calib/records/lean/%s.json' % (D, pr) for pr in json.load(open(D + '/calib/tables/fire.json'))['input_prs']],
    'easy': sorted(glob.glob('/root/da-bench/hour/s75-cc324c1c28-dac7578e2a57-1/cause/instances/*/lean/*.json')),
    'hard': sorted(glob.glob('/root/da-bench/hour/hard-all-f2ddb887d4-daa34681e63c-1/cause/instances/*/lean/*.json')),
    'devmut': sorted(glob.glob('/root/da-bench/hour/dev-f2ddb887d4-daa34681e63c-1/cause/instances/*/lean/*.json')),
}
rule, a, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
seen = {}
for s, fs in SETS.items():
    for f in fs:
        r = json.load(open(f)); rid = os.path.basename(f)[:-5]
        for row in r.get('lean_rows') or []:
            if row.get('coverage') != 'refused:' + rule or 'covered-by' in row: continue
            k = (rid.split('~')[0], row['file'], row['unit'])
            m = [x.get('msg') or '' for x in row.get('advice') or [] if x['rule'] == rule]
            rules = sorted({x['rule'] for x in row.get('advice') or []} | {rule})
            seen.setdefault(k, (s, rid, rules, m[0] if m else '(none)', row.get('reason', '')))
c = collections.Counter(re.sub(r'`[^`]*`', '_', v[3])[a:a + n] for v in seen.values())
for h, k in c.most_common():
    ex = [(kk, v) for kk, v in seen.items() if re.sub(r'`[^`]*`', '_', v[3])[a:a + n] == h]
    print('%3d alone %3d | %s' % (k, sum(1 for _, v in ex if len(v[2]) == 1), h))
    for kk, v in ex[:6]: print('      %s %s %s %s' % (v[0], v[1], kk[1].split('/')[-1], kk[2]))
