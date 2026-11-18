# The written stand-in answers nothing only to a decorator's own call (m-hard-ask, 17 Nov)

lean's handle, as a written test restates it (exec/new-test.mjs handleSource), answers a call with a handle, except a
decorator's call: there it answers nothing, so the decorated class or member stays as it was (TypeScript's __decorate
keeps the target where a decorator returns undefined).

The call was read as a decorator's by its argument shape alone: any object first and a string or a symbol second. Two
calls that are not decorators have that shape:

- a tagged template: its first argument is the array of strings, the second a value (`sql\`... ${x}\`.as('y')`). It
  answered undefined: "Cannot read properties of undefined (reading 'as')";
- a decorator factory handed an options object and a string (`@Endpoint({ ... }, 'v1')`). It answered undefined and
  __decorate threw "decorator is not a function".

The rule now: a decorator's own call is a class handed alone (as before), or a decorated member's target with the
member's key and, at most, its property descriptor or undefined (the forms __decorate uses). The target is a class's
prototype (an object whose own `constructor` has it as its `prototype`) or the class itself (a static member). Every
other call answers a handle. The mock of a name no case calls answers through the same handle (uncalled-name-handle).

Switch: LEAN_BREAK=decorator-call-shape (the shape rule as before). Test: tests/decorator-call-shape.mjs, which runs the
written factory texts: red on 47bbd31611 (9 of 12) with the two messages above. The rule is untested in the repository's
runner until a pass: the two tests that showed it (immich#32523, immich#32194) did not reach the runner on machine 1.

## A static member's target is a class (m-hard-ask, 18 Nov)

8447ec8909 read any function first as a static member's decorator target (`(Class, key, descriptor?)`). lean's handle is a
callable Proxy, so a factory handed lean's handle and a string also matched:
`Timed(Container.get(Logger), 'Slow database query')`, a decorator factory n8n builds at load (utils/timed-query.ts).
That call answered nothing, the module's `TimedQuery` was undefined, and the written test file did not load in lean's
runner model ("TimedQuery is not a function"). n8n#41862's WorkflowRepository.findInFoldersForTransfer lost its test on
batch 16 (45 reobserved calls dropped).

The target must now be a class: a function whose own source is a class, or whose own prototype's constructor is itself
(a class a compiler lowered). lean's handle is neither (its `prototype` is another handle). Switch:
LEAN_BREAK=decorator-class-target (any function, as before). Test: tests/decorator-class-target.mjs. It checks the stand-in
text, and runs pr.mjs on a class whose method carries a decorator built at load by a package's factory: red on
bee51cc988 (3 of 5), green.

