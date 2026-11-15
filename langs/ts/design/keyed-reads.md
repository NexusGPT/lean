# A table read by a computed key meets the table's keys (q-unreached, 2026-11-15)

## What was missing
A lookup written as a method (`m.get(k)`, `s.has(k)`, `xs.includes(k)`) is a meet site (search.mjs meetTable `lookup`): a
key the draws made apart from the collection's keys is recorded with the first of them, and the leaf holding the key
takes one. The same lookup written as an element read of a plain object, `FORMATS[c.format]`, `KINDS[entry.name]`,
`handlers[type](...)`, recorded nothing. Such tables are written at module level, outside the unit, so no literal of the
unit holds their keys and a drawn number or string is none of them: the read gives undefined on every input, and the gate
on it (`if (format === undefined) throw ...`, `if (!handler) return`) falls the same way on every run.
Read on three.js#34585 `createRawTexture` (KTX2Loader.js): every run of the search drew `container.vkFormat` as 66, 44,
114, 91, 106, ... and threw `Unsupported vkFormat` at `FORMAT_MAP[ vkFormat ] === undefined` (line 1101), so 15 changed
statements past it were never reached (PASS-bounded, proof/unreached-change).

## The rule
Every element read `T[k]` of a meet span whose key is no literal, that is no write (assignment target, destructuring
target, `delete`, `++`/`--`, a for-in/of head), no optional chain and no `super` read, is a `keyed` site (search.mjs
meetTable, keyedRead). The table is held (`state.mx`, run.mjs; search.mjs keyedHeld) and the key recorded against it
(`state.m`), each value back unchanged. A table is a plain object (its prototype Object's prototype of any realm, or
none): it is held with its first 16 own keys. A key that is a primitive and none of its own keys meets the first
MEET_KEYS of them (meetPairOf; a number key meets the keys that are canonical numbers, as numbers) as a lookup's argument
does: the input leaf or the world answer holding the key takes one (changesOf `meets`, worldMeetChanges). A list, a class's
instance, a Map or a handle is no table here: its read meets nothing (a list's index is a position, not a key).

## Count
The file-level count of this lane (final.md): 68 of the 140 files open as proof/unreached-change (b1-a-full 37 of 75,
rs-b-full 31 of 65) are held by named guards alone. A static census of every open piece (scripts/keyed-census.cjs: the
unit reads `T[k]` of a module-level object literal) finds 3 pieces, each the only piece of its file: three.js#34585
KTX2Loader.js (FORMAT_MAP, TYPE_MAP), n8n#42276 import-manifest-bridge.ts (SNAPSHOT_FILES, but its keys come from a real
`readdir` of the disk, not from a draw), svelte#18330 bracket.js (a table read, not the guard that holds it). Expected:
1 file.

## By hand (the bench pair, merge base vs PR head, check.mjs)
- three.js#34585 createRawTexture: PASS-bounded -> WITNESS; `LEAN_BREAK=keyed-reads`: PASS-bounded.
- n8n#42276 walkSnapshotCollections, svelte#18330 find_matching_bracket: PASS-bounded, unchanged (causes above).
- CPU, on vs off (user+sys of check.mjs and its workers): createRawTexture 73.5 s vs 72.1 s, mergeVertices (an indexed
  loop over arrays: each read probed, none a table) 36.9 s vs 40.5 s, svelte _mount 115.4 s vs 118.4 s: within noise.

## Limits
- A table that is a class's instance (`this.handlers[type]`), a Map read by `[k]`, a frozen enum of a package lean fakes
  (a handle): none.
- Keys past the first 16 own keys of a table are not offered; a number key meets the first 3 number keys only.
- A key the run builds from inputs (`T[a + b]`) is met only where a leaf holds the whole key.

## Switch and test
`LEAN_BREAK=keyed-reads`. `tests/keyed-reads.mjs`: a number key into `{ 1037, 1043, 1052 }` and a string key into
`{ workflows, credentials }`, both tables outside the unit: WITNESS; under the break no input passes the first gate (ASK).
