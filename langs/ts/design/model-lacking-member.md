# A model row's module answers a member it lacks by the recording proxy (q-unreached, 2026-11-15)

## What was missing
The library fakes (design/w2d-library-rows.md) answer a package by lean's own module: a vendored copy (lodash, zod,
dayjs, luxon, date-fns, axios) or a model (uuid: its vendored 9.0.1 under a seeded crypto; express). A vendored row's
module answers a member its copy lacks by the recording proxy (fake-callable-member, index.mjs withRecorded: zod 4's
`z.email` where zod 3 is vendored), but a model row's module was handed as it is. A project that imports a member a
later version added reads undefined: uuid 10 added `v7`, n8n pins uuid 11.1.1, and every run of a unit that calls `v7()`
throws `(0, uuid_1.v7) is not a function` before its changed code.
Read on n8n#42644 `SkillSourceService.importSkills` (skill-source.service.ts, its file's only open piece): 360 of 360
runs threw at `uuidv7()`; "no input completes line 282: every input threw before it (first: TypeError)".

## The rule
A model row's module object goes through the same withRecorded as a vendored row's: a member it holds is its own; a
member it lacks is the recording proxy's (`module:uuid.v7`, a handle; its call a world ask recorded on the trace). A
model that is a function (express) is handed as it is (withRecorded reads objects only).

## Count
Open files (any reason, both halves, data/open-*.jsonl) whose head text imports from 'uuid' a member 9.0.1 lacks (v6,
v7, v1ToV6, v6ToV1, MAX): 5 (n8n#42644 skill-source.service.ts proof/unreached-change, 1 piece; n8n#42505 and #42507
the same file as new-code / not-reached with 11 and 13 pieces; n8n#42112 app.repository.ts and #42216
agent-task-cancellation.service.ts new-code, 2 pieces each). A unit that reaches `v7` through a callee is not counted.
Expected: 1 file measured by hand; the four new-code files not measured.

## By hand (bench pair, merge base vs PR head, check.mjs)
- n8n#42644 SkillSourceService.importSkills: PASS-bounded -> WITNESS; LEAN_BREAK=model-lacking-member: PASS-bounded.
  CPU on vs off: 43.6 vs 53.9 s (the runs no longer stop at the throw).

## Limits
- A member the model holds at another shape than the later version (a changed signature) is the model's.
- A model whose module is a function answers its members itself.

## Switch and test
`LEAN_BREAK=model-lacking-member`. `tests/model-lacking-member.mjs`: a unit calling uuid's `v7()` and `v4()` before a
changed line: WITNESS; under the break every input throws before the change (PASS-bounded).
