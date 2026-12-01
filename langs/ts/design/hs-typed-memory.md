# The typed reading's checkers bounded (lane hs-typed-memory, 2026-11-12)

## What killed the worker

n8n-io__n8n#42224 (95 changed files, 507 units): the worker of pr.mjs is ~9.5 GB when the typed reading starts (the head
readings, the lint, the parse registry; design/hs-worker-memory.md). The typed reading (typed.mjs) of packages/cli's
project makes a head and a parent program over the project's 4,776 roots (9,961 files with the install's declarations)
and reads the first changed file's reach: 1,906 files, each emitted on both sides. Measured stage by stage (LEAN_MEM_TRACE,
typed.mjs memAt; run d3000 of the lane, lean 16fb9cd779):

| stage | heap used |
|---|---|
| cli group start | 6.9 GB |
| both programs made and bound | 7.7 GB |
| the first file's reach emitted on both sides | 14.1 GB |
| its (module) unit read | 14.2 GB (rss peak 15.7 GB) |

The trees and the binding of the whole project are ~0.8 GB; the +6.4 GB is the two checkers. TypeScript type-checks
every file it emits (typescript.js getEmitResolver calls getDiagnostics for the file unless a forced declaration emit:
an import is kept or elided by what checking marked referenced), and a checker keeps every type it computed for as long as
its program lives. The head's checker, the parent's and each unit's reverted head each grew to the whole reach.

## The rule

A program is read through a side reader (typed.mjs sideReader) that counts the text of the files its checker has checked
(emitted or asked for diagnostics). Past TYPED_CHECK_CHARS (8,000,000 characters; 4,000,000 in e4ca7a5454) the side goes on with a fresh program
over the same trees: sideProgram with the program as its old one, every file the same text, so every SourceFile is taken
over (TypeScript's structure reuse, the language service's own way of making a program after an edit) and only the
checker is new. Nothing is kept past its last reader:
- the parent's program goes once every file of the group is read (its last readers: the files' emits and diagnostics);
- the head's checker goes before the units (renewed): the units read the head's emit hashes the file readings already
  computed, and its trees as their old program;
- each unit's reverted head is a side reader too, bounded the same way.

Why every row is the same: a file's emit is a function of the program's trees and options; which checker instance
answers the emitter's questions does not change the answers (each checker computes them from the same trees). The hashes
the units read from the file readings are the hashes a re-emit computes (the same `emitted` text). The cost is the new
checker's re-check of what the next files read (the shared imports), once per renewal.

LEAN_BREAK=hs-typed-checker: one program per side for the whole group, the parent kept to the group's end, each unit's
head emits again, as before. tests/hs-typed-memory.mjs: the reading byte-equal with the bound at 1 character (a fresh
checker before every file) and under the break; renewals > 0 and 0; fewer emits. tests/typed-reuse-gate.mjs `first`: a unit
whose change runs costs 1 emit now (its reverted head's own file), 2 under the break.

A program keeps its host, and sideProgram's host read its old program: a renewed side kept every program before it,
checker and all (the first version's by-hand run grew as before). The host now lets the old program go once
createProgram returns.

## The bound against the share

A renewal costs the new checker's re-check of what the next files read, paid inside the typed reading's share of the
budget (a quarter of its CPU seconds). n8n#42224, whole run at 3,000 CPU s, 8 unit jobs:

| run | peak worker rss | cli file read (wall) | units reached |
|---|---|---|---|
| unbounded (before) | 15.99 GB | 102 s | 50 of 306 |
| 4 M characters | 11.36 GB | 339 s | 49 of 306 |
| 8 M characters | 12.93 GB | 115 s | 52 of 306 |

8 M is kept: the run stays far under a 16 GB worker, and the reading costs about what it did.

## Measured

See /root/lanes/hs-typed-memory/final.md (n8n#42224 before / after at 3,000 CPU s; the unit checks).
