# typed-reach-both-sides: a changed file's reach through both versions' importers

## What was wrong

The typed reading decides a change erased when every file of its reach (the importer closure: the changed file and
every file that imports it, transitively) emits the same on both sides. The closure was walked as
`while (queue.length) for (const g of by) for (const imp of g.get(queue.shift()) ?? [])`, where `by` holds the head's
and the parent's importer maps. Each map took a new file off the queue, so one file was expanded through the head's
importers only and the next through the parent's only.

An importer that exists on one version alone, such as a file the pull request adds, was lost whenever the file it
imports came off the queue on the other map's turn. The change could then be called erased (PASS-typed) while a file
that reads it was never compiled. A small case of it:
- a.ts changes a const enum's value (its own emit is unchanged);
- b.ts re-exports the enum;
- the head adds c.ts, which reads `E.X`.

a.ts is expanded through the head's map (b.ts found), then b.ts through the parent's map (no c.ts). The reading called
a.ts erased with a reach of 2 files.

The same loop is copied in reachSizeOf (typed-smallest-reach's order).

## The rule

typed.mjs expandReach walks both sites: each file is taken off the queue once and expanded through every map.

## Switch

`LEAN_BREAK=typed-reach-both-sides`: the loop before. Test: `tests/typed-reach-both-sides.mjs`. 2 checks: a.ts is not
erased, and its reach holds c.ts. Both are red under `--break`.
