# A receiver field the constructor leaves null takes a handle (p-reach-guards, q-unreached, 2026-11-15)

## What was missing
A class whose constructor leaves fields null that a later `init()` fills (`this.gl = null; this.state = null;`, set by
`init(renderer)` from a context lean never makes) has methods that read them first thing: `const { gl, state } = this;
state.bindFramebuffer(gl.FRAMEBUFFER, fb)`. Lane B's receiver answers such a field as the constructor left it, or as its
declared type draws it (`?WebGLState`: null), so every input throws `Cannot read properties of null (reading
'bindFramebuffer')` before the changed code. The unblock moves (search.mjs unblockChanges, design/deref-unblock.md) hand
a handle only to answers the world listed in `answered`; a receiver field is none of them.
Read on three.js#35204 and #34585 `WebGLBackend._setFramebuffer` (WebGLBackend.js, each its file's only open piece): 522
of the search's runs threw at `state.bindFramebuffer`, `this.state` read null from the world (run.mjs keepBlock: the
field was no own field of the receiver, `env.cache` held `this.state` = null). p-reach-guards built the move for the form
`this.<f>.k` (m/own-deref-unblock.patch, not landed: no traced case moved): the case here reads through a local bound
from the receiver, which a text match of `this.<f>.k` never sees.

## The rule
- The plan reads, per member `k` the unit reads on a field of the receiver, that field (search.mjs ownDerefReads, both
  sides' units, syntax only): `this.f.k`, `this.f?.k`, `this.f['k']`, and through a local the unit binds from the
  receiver: `const { f, g: h } = this` (h names g), `const h = this.f`. At most 4 fields per member.
- A run that stops at `Cannot read properties of null|undefined (reading 'k')` (run.mjs keepBlock derefMember) keeps, of
  the fields the plan names for `k`, those the run's receiver holds null or undefined (an own field the constructor set,
  or a field the world answered `this.<f>` with null: env.cache), OWN_DEREF_PER_RUN (3) at most (ownDerefFields).
- Each becomes a change in the unblock tier (ownDerefChanges): an own field `{ at: ['world', 'this', f], value:
  OWN_HANDLE_MARK }` that pickUnit's handOwn sets to a handle (`env.fake('this.<f>')`) before the call; a world-answered
  field the same mark at `this.<f>`, which fake.mjs edited turns into a handle where the world would answer null.

## Count
Static: the guard-only and threw-before pieces of the 140 files (final.md) read by hand: 2 one-piece files stop on a
null receiver field set by init() (three.js#35204, #34585 WebGLBackend.js). Expected: 2 files.

## By hand (bench pair, merge base vs PR head, check.mjs, scripts/byblob.sh)
| unit | before (switch off) | after |
|---|---|---|
| three.js#35204 WebGLBackend._setFramebuffer | PASS-bounded (`isCube` never false; 522 runs threw at `state.bindFramebuffer`) | WITNESS |
| three.js#34585 WebGLBackend._setFramebuffer | PASS-bounded (`isCube` never true) | WITNESS |
| three.js#34630 WebGPUBackend.finishRender | PASS-bounded | PASS-bounded (stops at `resolveQuerySet is not a function`, a handle's member) |
| three.js#34734 WebGPUAttributeUtils.updateAttribute | PASS-bounded | PASS-bounded (`updateRanges.length === 0`, reading 'start' of an element) |
CPU on vs off (user+sys, check.mjs and its workers): 111.0 vs 115.1 s, 116.0 vs 114.3 s, 115.9 vs 116.8 s, 50.6 vs
50.5 s: within noise.

## Limits
- A field read through a call (`this.getState().k`) or a getter is not named; nor a field another object holds.
- The handle is a fake: a method that needs the field's real behaviour (a WebGL state machine) reaches only as far as a
  fake answers.
- A field's handle is the same on both sides; a change that differs only in how init() builds it is no witness here.

## Switch and test
`LEAN_BREAK=own-deref-unblock`. `tests/own-deref-unblock.mjs` (function level): the plan names `state` for
`bindFramebuffer` read on `const { state: st } = this`, `gl`, `ctx` (an alias) and `nodes` (direct); the run picks the
receiver's own null field, skips a field holding a value, picks a world-answered null; the change edits `this.state`.
Under the break no field is named. An end-to-end toy does not separate on and off (its receiver's typed fields are drawn
as handles, so the draws already pass the read); the move is measured on the two bench pairs above.
