# A function handed to a decorator's call (lane q-outside, round 2)

## What was missing

common.mjs callbackUnits gives a callback the nearest enclosing function, static block or field as its scope, and
lists it only when that scope is a unit (or the module). A decorator's call (`@ManyToOne(() => Target, {...})`,
`@ForeignKeyColumn(() => UserTable, ...)`, `@Column({ transformer: { to: (v) => ... } })`, a parameter's
`@Inject(() => Service)`) sits inside the member it decorates, so its callback took the field (no unit) as its scope
and was dropped, or the method as its scope and was listed as the method's nested unit, though a decorator's call runs
when the class is defined, never when the method runs. An edit in such a callback was the deferred unit's ASK
`unassigned:object-literal member` (TypeORM entities, immich's schema tables).

## The count

3 of the 50 deferred-sole files: immich#32194 auth-challenge.table.ts and passkey.table.ts, n8n#41972
agent-file-grant.entity.ts (all added files).

## The rule

Walking up from the call for the scope, a decorator steps past the member it decorates (and past a decorated
parameter's function): the scope is the class's, the module's for a top-level class. The callback is then listed as one
of the module's own calls is, named by its call (`ManyToOne()#0`, `@n` in order when several share a key) and, with
literal-callbacks, by the keys that reach it (`column()#0{name:'label'}.fallback`).

## Measured by hand

n8n#41972 agent-file-grant.entity.ts (added file), pr.mjs --units, switch off -> on: (deferred) ASK object-literal member
-> `ManyToOne()#0` NEW; user CPU of the run 17.1 -> 23.9 s. immich has no blob store on this machine (not run).

## Limits

- Lane B renders a class it returns as a function handle, so `() => Target` and `() => Other` compare equal (a
  PASS-bounded the reach rule turns ASK: a concise body has no statement mark); the pair uses returned strings.
- Callbacks of decorators on methods were nested units of their method before; no pair held that shape.

## Test and switch

Pair `tests/pairs/decorator_callbacks` driven by `tests/decorator-callbacks.mjs` (2 checks; red 2/2 before, red under
`--break`). `LEAN_BREAK=decorator-callbacks`: the decorated member is the scope, as before.
