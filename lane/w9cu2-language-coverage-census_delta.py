# census_delta.py <before.jsonl> <after.jsonl>: per rule first/alone/at all before -> after on the units both hold; the units
# whose rules changed (admitted, or the next rule they stop at)
import json, sys, collections
def load(p): return {(r['id'], r['file'], r['unit']): r for r in map(json.loads, open(p)) if not r.get('error')}
B, A = load(sys.argv[1]), load(sys.argv[2]); keys = sorted(set(B) & set(A))
def tab(R):
    f, a, t = collections.Counter(), collections.Counter(), collections.Counter()
    for k in keys:
        r = R[k]; rs = r['rules']
        if r['first']: f[r['first']] += 1
        if len(rs) == 1: a[rs[0]] += 1
        for x in rs: t[x] += 1
    return f, a, t
fb, ab, tb = tab(B); fa, aa, ta = tab(A)
print(f'units {len(keys)}; admitted {sum(1 for k in keys if not B[k]["rules"])} -> {sum(1 for k in keys if not A[k]["rules"])}')
print('| rule | first | alone | at all |'); print('|---|---|---|---|')
for r in sorted(set(tb) | set(ta), key=lambda x: (-tb[x], x)):
    if (fb[r], ab[r], tb[r]) != (fa[r], aa[r], ta[r]) or tb[r] >= 5: print(f'| {r} | {fb[r]} -> {fa[r]} | {ab[r]} -> {aa[r]} | {tb[r]} -> {ta[r]} |')
print('\nunits whose rules changed:')
for k in keys:
    if B[k]['rules'] != A[k]['rules']: print(f'- {k[0]} `{k[2]}`: {B[k]["rules"]} -> {A[k]["rules"] or "ADMITTED"}')
