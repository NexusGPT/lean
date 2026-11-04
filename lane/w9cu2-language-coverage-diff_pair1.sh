#!/bin/bash
# diff_pair1.sh <pair> <out dir>: one pair's sides translated by the before lean and the lane's lean (diff_pairs.sh's body)
H=/root/lanes/w9cu2-language-coverage/tree/langs/ts; B=/root/da-bench/w9cu2/work/lean-before/langs/ts; A=/root/da-bench/w9cu2/work/lean-after/langs/ts; p=$1; O=$2
for side in parent candidate; do
  f=$H/tests/pairs/$p/$side.ts; [ -f $f ] || continue
  heap=--heap; grep -q '"heap": *false' $H/tests/pairs/$p/expect.json 2>/dev/null && heap=
  (cd $B && LC_ALL=C nice -n 15 node translate/translate.mjs $f --core --suffix $side $heap --out $O/$p.$side.base.dfy 2>&1 | grep -v '^wrote ' > $O/$p.$side.base.log; echo "exit ${PIPESTATUS[0]}" >> $O/$p.$side.base.log)
  (cd $A && LC_ALL=C nice -n 15 node translate/translate.mjs $f --core --suffix $side $heap --out $O/$p.$side.head.dfy 2>&1 | grep -v '^wrote ' > $O/$p.$side.head.log; echo "exit ${PIPESTATUS[0]}" >> $O/$p.$side.head.log)
  cmp -s $O/$p.$side.base.dfy $O/$p.$side.head.dfy || echo "DIFF-DFY $p.$side"
  cmp -s $O/$p.$side.base.log $O/$p.$side.head.log || echo "DIFF-LOG $p.$side"
done
