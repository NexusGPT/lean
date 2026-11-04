# w9cm: a value read after a call that may change it, taken as the call left it

Lane w9cm, 2026-11-04, on c8eb6a1eef. The rule is `common.mjs readAfterCall` (one decision for the lint and the
translator, design/alias-result.md, design/w1g-opaque-handed.md, design/world-write.md). It refuses a read the value
reading would take from before a call that may change the object it reads. Which calls may change which objects is read
off the values the run hands the outside (`handed`) and the types they reach. This lane reads three things the rule
read only by type before. Each is one rule of the code, never of a repository.

## Case 1: the callee is in the reached code

- **A same-file callee hands the outside what its body's own outside calls take** (`reachedHands`, hook `h.reached`,
  translate.mjs `reachedCallee`). Before, a call of a same-file unit that reaches outside code (its own outside call, a
  `throw new UserError(...)`) handed the outside every argument. Now lean reads the callee's body. The values the
  outside may keep or change at the call are the arguments and receivers of that body's outside calls, followed through
  the same-file units it calls in turn and through the functions it makes (they run inside it). This reads the text, so
  it holds for an opaque body too. When the body cannot be read that way, every argument is handed as before:
  - the body writes into an object it did not make (a parameter, `this`, an element it walks);
  - it rebinds a name outside itself (module state);
  - it is generic;
  - it is a `this` method a subclass may replace (`thisRequest`);
  - the reading goes deeper than four calls or meets a cycle.
  Break: `reached-callee`, which makes the callee hand nothing (pair `read_after_call_reached` viaCallee proves falsely;
  `tests/w9cm-read-after-call.mjs` stashAll and fillAll are translated).
- **An object the unit made and has not let out is changed by no call** (`madeHere`, `letsOut`, `unheldAt`). The object
  is a local bound once to an array or object literal (no accessor) or a `new Map/Set/Array()`. It is let out by:
  - an argument to or the receiver of an outside call;
  - a library method that may hand it to a callback;
  - a store, an alias, or a return;
  - a use in a function the unit makes.

  Before it is let out, two kinds of use are the value reading's own, never a world write and never refused, whatever
  the types say:
  - a write on the object itself: `xs.push(x)`, `m.set(k, v)`, `o.f = v`;
  - a use of its own slots (`ownSlot`): `push`, `unshift`, `add`, `set`, `clear`, `length`, `size`, a field or element
    write.

  A read through it to an element stays under the rule: the element may be the world's. A let-out use counts at a
  later point, or at any point a loop holding both repeats, unless the loop holds the binding, since each pass makes
  another object. Break: `fresh-unheld` (pair lengthAfterHand proves falsely; the script's leak is translated).
- **A primitive literal reaches no object** (`primLiteral` in `takes`). A string, number or bigint literal, a template,
  `true`, `false` or `null` handed to an outside call. Before, when the read object's type was open (any inside), every
  handed value reached it, the literal too, so `vscode.l10n.t("...")` refused the next read. Break: `literal-argument`
  (the script's labelled is refused again).

## Case 2: the callee is the world's

A read after an outside call (an import, a global, a method of a value whose code lean does not read) already takes the
object as the world holds it when the read is a world form (`ext_now_<T>(wld, x)`, design/alias-result.md). This lane
adds one form: `x[k] = v` one level (common.mjs `worldForm` 'write', translate.mjs element write). The element is written
into the object as the world holds it, read after the key and the value are, and the world is told the new state
(`put`), as `x.f = v` is. The map form is the same. Break: `element-world-write` (with `world-write`, the store of a held
write, which tells the world too: pair stamp proves falsely only when both are off).

## Case 3: the callee is unknown and the object goes to it

The refusal stays, and its message names the call: "`p` is read here after `keep(xs)` (line N) ... it is handed `xs`".
This covers an outside callee handed the object, a same-file callee that stores it or writes into it, a `this` method a
subclass may replace, and an array let out before its push (`tests/w9cm-read-after-call.mjs`, five cases).

## What it does not do

Lane A has no fakes. "The object as the call left it" is the world's answer, `ext_now`, the same uninterpreted state
on both sides. Lane B's fakes already run the call. A unit this lane admits gets a lemma. When its body is otherwise
opaque (WorkflowExecute.handleNodeErrorOutput: an alias mutation, `items.shift()` on an element of the parameter), the
lemma is one uninterpreted block keyed by its text, so a planted change leaves it unproved, not witnessed.
