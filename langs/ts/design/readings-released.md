# readings-released (lane m-speed, 2026-11-17)

## What was held
n8n#42112's ledger worker held 10.2 GB before its first unit. LEAN_MEM_PROBE broke that down:
- the head readings (each file's keyReading): 5.8 GB;
- the base readings and the keys' loaded programs: 4.0 GB;
- the parse registry: 0.4 GB;
- in all, 16 programs and 53,943 source files.

They were kept through every unit so that each unit could compute its cache key (keySide) and its lint advice
(lintFile on its range) from them. In the stored pass the same worker passed the checker's 12 GB and died: 127 rows,
13 files.

## The rule (pr.mjs, before the units)
- For every unit of a file that a shared reading holds, its key sides and its lint advice are computed from the
  programs already read: one lintFile call per head file over all its unit ranges, the findings split by range.
- Then the readings are let go: each file's keyReading, the base readings, and the loaded keys.
- A unit whose key or advice is not computed here (a file read alone) reads as before.

LEAN_BREAK=readings-released: the readings are kept through the units, as before.

## Measured (n8n#42112 alone, machine 1, its stored install, 12 GB heap, budget 1200)
| | readings kept (c15924d94c) | readings released |
|---|---|---|
| heap at the first saved row | 10,179 MB | 5,246 MB |
| heap at the saves, max | 11,736 MB | 5,668 MB |
| rss at the saves, max | 12,359 MB | 7,786 MB |
| programs of the shared readings held during the units | 16 | 0 |
| units reached | 282 | 284 |
| rows reached in both that differ in verdict, coverage or advice | 0 of 282 | |

- The peak before the units stays: 10.9 GB at the release point, when the head and base readings are both still alive.
- Releasing the head readings before the base reading builds would lower it. Not done here.

## Test
tests/readings-released.mjs:
1. during the units no shared reading's program is held (programs 0, against 2 with the switch off);
2. the rows are the same with and without.
--break fails 1.

## The head readings let go before the base reading (2026-11-17)
- The head side's keys and lint advice are computed as soon as the units' order exists, and the head readings are let
  go before the base reading builds, so the two are never alive together.
- n8n#42112, the ledger worker's peak heap over every phase: 10.9 GB at the release point (d604e12310), now 7.2 GB at
  the head release. The base reading then builds on 5.8 GB, and the saves stay under 6.1 GB.
- At the base reading's start, 0 head readings are held.
- LEAN_BREAK=head-released-first: released after the base reading, as before. tests/readings-released.mjs, check 3.
