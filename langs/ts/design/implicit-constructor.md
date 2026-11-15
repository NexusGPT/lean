# An instance field of a class with no constructor of its own (lane q-outside, round 2)

## What was missing

An instance field's initializer runs at construction. hs-edits-outside (rule 3, `fieldConstructor`) gave such an edit to
the class's constructor unit `C.constructor`, but common.mjs lists a constructor only when the class writes one: a class
that declares none (a repository whose methods are arrow-function fields, `findById = async (id) => {...}`; an n8n
credential or node description, `properties = [...]`; a migration's `withFKsDisabled = true`) had no unit for its
fields, so every edit there was the deferred unit's: PASS-typed when its own hunks emit the head's JavaScript, else ASK
`unassigned:class field` / `unassigned:object-literal member` ("code outside every listed unit that runs only through
a later call"), forever.

## The count (b1-a-full even half, rs-b-full odd half, file level)

The deferred unit holds "proof/edits-outside-units" (38 files where it is the last open piece) and "code outside units"
(16). Of the 50 such files outside vendored CommonJS, 21 hold no deferred edit but instance fields (no `static`, no
decorator) of named class declarations that declare no constructor: 12 Checkmate Mongo repositories, n8n credentials,
nodes, migrations and services, react's ErrorBoundary, immich's schema index. Census: q-outside scripts/shape.mjs (the
census of hs-edits-outside2), agg.py, cover.py.

## The rule

`implicitConstructorUnit(cls)` (common.mjs): a named class declaration, not `declare`, with no constructor declaration
and at least one instance field holding an initializer, has the unit `C.constructor` the language writes for it (empty
for a base class, `constructor(...args) { super(...args); }` for a derived one): no parameters, `implicit: true`, its
node and its body the class (whose fields it runs). It is never one of topLevelFunctions (whose 150 readers keep their
units): `unitNamed(sf, name)` finds it by name, and only where an edit was routed to it:

- ci/ledger.mjs `fieldConstructor`: with no listed constructor, the class's implicit one (`implicitCtor`: the class's
  lines, no span of its own, so no edit touches it and only this route names it).
- pr.mjs `implicitCtorUnits`: the routed implicit constructors are units of the file (no lint finding: no text).
- exec/spec.mjs `specOf`: found by name; its return is the class's instance type.
- exec/run.mjs `parentHolds`, the parent-holds test of the pair and `paramForms`: found by name on each side.

Lane B then runs it as it runs a written constructor (pickUnit: `Reflect.construct(Cls, [])`, the instance compared whole,
every function-valued field driven on drawn arguments). Lane A has no text to translate ("no top-level function or class
method named C.constructor"), so the verdict is lane B's or the typed reading's (the unit's own hunks put back).

## Measured by hand (pr.mjs --units on blobless checkouts, switch off -> on, user CPU of the whole run)

| file | off | on | CPU |
|---|---|---|---|
| Checkmate#3424 MongoStatusPagesRepository.ts | (deferred) ASK object-literal member | C.constructor WITNESS (`toEntity` returns `showInfrastructure`) | 3.8 -> 9.9 s |
| Checkmate#3534 MongoNotificationsRepository.ts | (deferred) ASK object-literal member | C.constructor WITNESS | 10.1 -> 11.6 s |
| Checkmate#3715 status-page-repository.mongo.ts | (deferred) ASK class field (35 edits) | C.constructor WITNESS | 8.1 -> 13.3 s |
| n8n#42608 McpOAuth2Api.credentials.ts | (deferred) ASK object-literal member | C.constructor WITNESS (the changed `displayName`) | 16.6 -> 19.2 s |

## Limits

- A derived class's implicit constructor is run with no argument, so its base constructor sees none: a field whose
  value depends on what the base made of its arguments is compared on that one construction only.
- An equal rewrite of a function-valued field is never PASS-bounded: the search's statement targets are the
  constructor's own span (exec/search.mjs unitBranches), which holds no field, so reach-row.mjs reads "the change holds
  no statement lane B marks" (ASK). A written constructor has the same limit (pair implicit_ctor same.ts; checked on
  an explicit-constructor copy).
- A class expression (`const C = class {...}`), an anonymous default class, a decorated field, a static field: not this
  rule (the deferred unit, the module unit, edits-decorated-load, static-field-load).

## Test and switch

Pair `tests/pairs/implicit_ctor` driven by `tests/implicit-constructor.mjs` (10 checks; red before the change, red
again under `--break`). `LEAN_BREAK=implicit-constructor`: no implicit constructor unit, the fields' edits are the
deferred unit's as before. Pairs edits_deferred and edits_field_inner now expect the constructor unit for their
ctor-less classes; edits_deferred gained gauge.ts (a class expression's field) so `--break edits-deferred` still bites.
