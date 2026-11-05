#!/bin/bash
# census_all.sh <lean tree> <out dir> <repo>...: the head census per repository, two at a time; a repository's worktree is
# removed after it (disk); exit codes kept in <out>/<repo>.exit
lean=$1; out=$2; shift 2
mkdir -p "$out"
run() { r=$1; NODE_OPTIONS=--max-old-space-size=3072 LC_ALL=C nice -n 15 node /root/da-bench/w9cu2/work/scripts/census_head.mjs "$lean" /root/da-bench/w9cu2/work/dev-units.jsonl "$r" - /root/da-bench/w9cu2/work/wt/"$r" "$out/$r.jsonl" > "$out/$r.log" 2>&1; echo $? > "$out/$r.exit"; rm -rf /root/da-bench/w9cu2/work/wt/"$r"; }
export -f run; export lean out
printf '%s\n' "$@" | xargs -P ${P:-2} -I{} bash -c 'run {}'
