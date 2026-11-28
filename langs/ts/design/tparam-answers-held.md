# tparam-answers-held: a call's place names the answer of a generic method of a value the unit holds (the lead, 28 Nov)

## The gap

A method whose declared answer is a bare type parameter, or a promise of one (`request<T>(name, payload): Promise<T>`),
names no shape by its declaration. design/reach-gates.md gave such a method its SITES: every call of it in the unit's
file, keyed by the call's literal arguments, with the return type the checker resolved at that place; a call answers by
the site its arguments match. It did so for IMPORTED BINDINGS only (`Container.get<T>(Token)`).

The same method on a value the unit holds had no site: a member of the receiver (`this.client.request<Resp>('update',
q)`), a parameter (`client.request<Resp>(...)`). Its answer was lean's handle, every member of the reply a handle
again. A unit that keeps a part of the reply (`this.released.push(snap.id)`) or hands it on then holds a value no test
restates. Read with the measuring aid on a trace of the hard set (28 Nov): a new method that asks its receiver's client
with the reply's type named at the call; 60 tries ran the method whole and each was refused for a member of the reply.

## The rule

exec/spec.mjs (the walk of design/reach-gates.md): the holder of `X.m(...)` is the imported binding X names, as
before, or else the spec of the type of the expression X (a member of the receiver, a parameter, any expression whose
type lean reads as a service). The site is recorded as an imported binding's is: only for a member whose declared
answer is a bare type parameter or a promise of one, keyed by the call's literal arguments (a call with none is no
site), with the return type the checker resolved at the call, answering only a call its key matches (`exact`).

The types only: no repository, package, unit or member name is read. Switch `LEAN_BREAK=tparam-answers-held`.

## The budget (`sites-own-budget`, 28 Nov)

lean reads the shapes of a unit's types in a budget of 20000 nodes; past it a shape is cut to an opaque leaf. The
sites are read after the unit's own shapes. In a class whose types pass the budget the walk found it spent: the
holder's spec, read again, was cut (no member to hold a site), and a site's return type was cut too. The call then
answered lean's handle, as without the rule. Read on the hard set (28 Nov, the trace after this rule): nothing had
changed on the real unit; its written test restated the reply as a record of a boolean, an empty record and 0.

The rule: the holder of a call on a held value is the spec lean ALREADY read for that type (by its key; read again
only when none is known), and the walk's own shapes are read in a budget of their own (SITES_BUDGET = 4000 nodes), as
the reached files' are. Switch `LEAN_BREAK=sites-own-budget`.

Limit: a holder whose own spec was cut before the walk (a field declared after the budget was spent) has no member
to hold a site.

## Test

tests/tparam-answers-held.mjs on tests/fixtures/tparam-answers-held (6 checks; `--break` fails the first two and the
large class). Checks 4 to 6: the same unit in a class of 330 more wide fields: 8 of 8 statements with the own budget,
3 of 8 with `sites-own-budget` off. Measured
on the stand-in, in a package that runs node's own runner: without the rule the written test reaches 3 of 8 statements
and kills 7 of 15 mutants; with it 8 of 8 and 15 of 15.
