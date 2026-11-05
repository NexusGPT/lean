#!/bin/bash
# one.py before (the shared head worktree) and after (the lane tree) on each id given: ba.sh <tag> <id>...
tag=$1; shift
W=/root/da-bench/w9cu3/work
for i in "$@"; do
  for side in before after; do
    tree=$([ $side = before ] && echo $W/lean-before || echo /root/lanes/w9cu3-construct-coverage/tree)
    LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 nice -n 15 python3 -I $W/scripts/one.py $tree "$i" >> $W/one-$tag.jsonl 2>> $W/one-$tag.err
    echo "$side $i exit $?" >> $W/one-$tag.log
  done
done
echo done >> $W/one-$tag.log
