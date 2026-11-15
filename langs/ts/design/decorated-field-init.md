# A decorated instance field's initializer (lane q-outside, round 2)

## What was missing

ci/ledger.mjs fieldConstructor gives an instance field's edit to its constructor unit, but never a decorated field's:
"a decorator runs at the class's evaluation too". edits-decorated-load then gave the decorator, the member's name and
type to the class's definition (the module unit), but the initializer still runs at construction, so an edit of
`@Env('X') interval: number = 3600` had no unit: the deferred unit's ASK `unassigned:class field`. n8n's `@Config`
classes are all such fields.

## The count

2 of the 50 deferred-sole files (q-outside scripts/files.tsv): n8n#42174 tracing-sources.config.ts, n8n#42644
skill-sync.config.ts (both decorated fields of a class with no written constructor, so implicit-constructor serves).

## The rule

An edit of a decorated instance field with an initializer is the constructor's (written or implicit) when the
field's decoration is not the edit's (`sameDecoration`): the other side holds the same field (class and name) with the
same text up to its initializer (decorators, modifiers, name, type: a changed type changes the `design:type` metadata
read at definition, so it is not the constructor's); or the other side holds no such field (an added field, an added
file) and no decorator of the field shares a line with its initializer, so the decorators are edits of their own
lines, which edits-decorated-load routes to the module unit. An edit is whole lines, so `interval: number = 60` holds
the name and type too: hence the comparison of the text rather than of the edit's span.

## Measured by hand (pr.mjs --units, switch off -> on, user CPU of the run)

| file | off | on | CPU |
|---|---|---|---|
| n8n#42174 tracing-sources.config.ts (two added `@Env` fields) | (deferred) ASK class field | TracingSourcesConfig.constructor WITNESS | 18.1 -> 20.1 s |
| n8n#42644 skill-sync.config.ts (added file) | (deferred) ASK class field | SkillSyncConfig.constructor NEW | 28.6 -> 31.0 s |

## Limits

- A decorator on the initializer's line of an added field (`@Env('X') x = 1`): the deferred unit's as before.
- A changed type or decorator with the initializer: the deferred unit's (pair decorated_field_init typed.ts).

## Test and switch

Pair `tests/pairs/decorated_field_init` driven by `tests/decorated-field-init.mjs` (6 checks; red before, red under
`--break`). `LEAN_BREAK=decorated-field-init`: a decorated field is never the constructor's.
