# hs-compared-members: a compared member as a search move

## The gap

A target condition that reads a member of an input and compares it with a literal or a type
(`typeof obj.action !== 'string' || !['COMMENT', 'LABEL', 'PATCH'].includes(obj.action)`, `m.channel === 'billing'`,
`score >= 90`, `Array.isArray(payload.items)`, `isRecord(payload.meta)`, `String(request.body).trim().startsWith('{')`)
is decided by the member's value. The reach search (exec/search.mjs changesOf) gives a leaf the values its declared type
admits: the unit's literals for a string or a number, a type's members and boundaries, `true` for a truth key
(hs-truth-keys), presence for an own-property key (hs-guard-shapes-own-keys). When the declared type says nothing of
the member (a parameter typed `unknown` or `any`, an untyped JavaScript parameter, a dictionary of `unknown` values, a
field typed `unknown`) the leaf is `opaque`: `leafValues` has no value for it, the walk stops at a leaf held
`undefined` or `null`, and a plain object with no record option is not walked into. The writer's spec is not shaped by
the unit's reads (exec/new-unit.mjs specOf without `usage`), so the draws are `undefined`, `{}` and primitives, none
holds the member, and the search has no change at all: gemini#28167 `isEgressEvent(obj: unknown)` tried 0 moves
(`no change left`), its two cases (`undefined`, `{}`) both `false`, lines 75-79 unreached.

## The rule

unitBranches reads, in each target condition (`comparedMembers`), every comparison of a read with a literal or a type,
and the values that decide it:

| comparison | values |
|---|---|
| `x.k === L` (`!==`, `==`, `!=`), a `switch (x.k)` with literal cases | L, each case's literal |
| `typeof x.k === 'T'` | a value of T: one the condition also compares x.k with, else a string (number) literal of the target conditions, else `'lean'` (1); `true` for boolean, `{}` for object |
| `[L1, L2].includes(x.k)`, `new Set([...]).has(x.k)`, `indexOf`; the list or Set inline or a `const` of the unit or file | the elements |
| `x.k.startsWith(L)`, `endsWith(L)`, `includes(L)` | L |
| `x.k < N` (`<=`, `>`, `>=`, either side) | N, N - 1, N + 1 |
| `Array.isArray(x.k)` | `[]` |
| a predicate `is…(x.k)` (a call by name, any receiver but Array/Object/Reflect) | `isArray`/`isList` `[]`; `isString` a string; `isNumber`/`isFinite`/`isInteger` a number; `isBoolean` `true`; `isFunction`, `isNaN`, `isNil`, `isNull`, `isUndefined`, `isEmpty`… none; any other `is…` `{}` |

The compared read is followed to what it reads (`subjectsOf`, READ_HOPS deep): a member by its name (`x.k`,
`x['k']`, a parameter's or a declaration's pattern `{ k }`), a parameter by its index, through the unit's locals and
their assignments, `?:`, `??`, `||`, `&&`, and the text transforms that keep a literal (`String(…)`, `trim…`,
`toString`, `valueOf`, `normalize`; `toLowerCase`/`toUpperCase` only for a literal they leave unchanged). `length`,
`constructor`, `prototype` and `Object.prototype`'s names are no member. Each entry is `{ key, values }` or
`{ param, values }`, in source order, at most MEMBER_KEYS (16) entries and MEMBER_VALUES (4) values each.

changesOf (`members`), in the meets' tier (`member: true`):
- on every plain object, for each compared key the declared type says nothing of (no record option, a record the reads
  shaped, a dictionary's value, a declared field of an opaque type; never a member a declared record does not name):
  the key set to each value, absent or holding another primitive, when the field's or the dictionary value's spec
  admits it;
- a leaf held `undefined` or `null` whose spec has an opaque option: `{ [key]: value }` for each key (its first value),
  when the spec admits it, so one step reaches the member;
- a parameter compared itself (`Array.isArray(value)`, `isRecord(value)`, `path === '/v1/batch'`) whose spec has an
  opaque option: each value its spec admits;
- an object of no declared shape (no record, no dictionary option) is walked into: its held members (MEMBER_KEYS at
  most) as opaque leaves, so a member set by one step is compared in the next.

Syntax and the seed only: the values are a function of the source, the moves of the drawn input. No name of a unit, a
file or a repository. LEAN_BREAK=hs-compared-members: no entry is read, no move is made, no opaque object is walked.

## What it does not do

- A member read by a computed key (`direction[component]`, three.js#34402 `sampleDirectional`), a `this.` field, a
  member on which a method is called (a handle; the writer's `handles: false`), a value derived through any other call
  (`hostname.replace(...)`, `charCodeAt(3) >= 65`, `JSON.parse(text)`, `gunzipSync(bytes)`).
- The survivor search keeps only tier-0 changes (exec/new-test.mjs :2073); MEET_TIER is -1, so these moves (as `owns`
  and `truths`) never reach it.
- The pair path: searchPlan merges `near` field by field (search.mjs :939) and does not carry `members`; the line it
  would need is in the lane's final.md.
- A unit reached only through an exported caller (`through`) runs no own search.

## The pairs

Each a candidate-only unit (vitest), red at 032bc9b9df, green with the rule, red under the break; each asserts no
statement missed or unreached and the mutant counts:

| pair | shape | before | with the rule |
|---|---|---|---|
| new_unit_test_compared_equal | `m.channel === 'billing'`, `message: unknown` | line 10 unreached, 11/14 | `arg0.channel set "billing"`, 6/6, 14/14 |
| new_unit_test_compared_typeof | `typeof e.size === 'number'` | line 9 unreached, 12/16 | `arg0.size set 1`, 6/6, 16/16 |
| new_unit_test_compared_list | `LOUD.has(level)` (module Set), `['debug','trace'].includes(level)` | lines 10, 13 unreached, 11/17 | `level` `"error"`, `"debug"`, 8/8, 16/17 |
| new_unit_test_compared_text | `String(request.body).trim().startsWith('{')`, untyped JS | line 7 unreached, 3/6 | `arg0.body set "{"`, 4/4, 6/6 |
| new_unit_test_compared_number | `score >= 90` | line 9 unreached, 10/16 | `arg0.score set 90`, 6/6, 15/16 |
| new_unit_test_compared_predicate | `Array.isArray(payload.items)`, `isRecord(payload.meta)` | lines 12, 15 unreached, 10/13 | `items set []`, `meta set {}`, 7/7, 13/13 |

## Measured

Twelve dev-corpus units, check.mjs on the PR head file with `--unit`, n 30, seed 1, the PR's tests, before
(032bc9b9df) and after (8f8046c6c3); the full table is in the lane's final.md. One unit moves: gemini#28167
`isEgressEvent` 4/8 → 8/8 statements, 4 → 0 gaps, 2 → 4 cases, 5 → 8 of 24 mutants killed (recipes
`arg0.action set "COMMENT"`, then `arg0.payload set {}`). The other eleven are unchanged, each for a reason outside
this rule: a member of a `Record<string, unknown>` (cline#13652 `resolveStdioTransport`, n8n#42094
`buildAlwaysAllowKey`) is set by the rule but the writer's admission refuses the input (declared.mjs `member`:
`case 'opaque': return spec.all ? 'yes' : 'unknown'`, and only a top-level `unknown`/`any` parameter or a pattern's
member carries `all`, spec.mjs :282/:298; the dictionary's value spec is spec.mjs :79's bare opaque). With that
line marking every non-error `any`/`unknown` spec `all` (not landed; the line is in final.md), `resolveStdioTransport`
goes 3/38 → 31/38 statements, 2 → 16 killed, and `buildAlwaysAllowKey`'s search reaches 16/29 but the writer's bar
then proposes no test. n8n#41990 `toRecords`: lean proposes `{ event: string }[]` for the untyped `body`, so
`body.batch` is a member the (proposed) declared type does not name and the rule leaves it. `decodeBody`'s gap is a
JSON.parse that throws; `topLevelTypeToEventName` needs `charCodeAt(3)` in a range (a call); the rest were fully reached
before.

A text value that meets none of an entry's literals (so a string-typed member takes the literal's other arm) was tried
and reverted: no unit moved with it (resolveStdioTransport stacked: 31/38 without, 30/38 with).
