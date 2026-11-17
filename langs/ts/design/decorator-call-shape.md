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
