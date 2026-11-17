# m-reach-class-meets: a class test the run evaluates false on a handle is a meet (lane m-reach)

## The gap

A unit hands its input to a function that checks the input's class and throws otherwise:

    export function getNodeId(node: Node): string {
        if (!(node instanceof RemoteNode)) throw new Error("getNodeId requires a RemoteNode");
        return node.id;
    }

The input's declared type is an interface (`Node`), so lane B draws it as a handle of the world. A handle is no object
of any program class, so every input throws at the guard, and no search move turns a handle into an object of the class.
On run15 (lean 47bbd31611) typescript-go#4569 holds four units stopped there (`Checker.getResolvedSignature`,
`getTypeFromTypeNode`, `getTypeOfSymbolAtLocation`, `getSignatureFromDeclaration`): "every input threw before it
(first: Error: getNodeId requires a RemoteNode)", 0 search tries, `no change left`.

The instance move of hs-planted-reach (search.mjs classTests, changesOf `instance`) reads `instanceof` only in the
unit's own target conditions, by syntax, and only on a leaf whose declared type is opaque. The guard here is in a callee
of another file, and its leaf is an interface type.

## The rule

1. **The site.** search.mjs meetTable: `x instanceof C` whose two sides are names is a meet site of kind `class`, in the
   unit's spans and in the callee files' spans (lane hs-meet-callees already probes the functions the changed functions
   call, across files). meetMarks probes it with a comma before the test, `(state.mr(file, k, x, C), x instanceof C)`
   (run.mjs `mr`): the test's own text stays whole, because lane w9bf (exec/instances.mjs) reads the emitted text for a
   parameter tested against a class and draws instances of it; a first form that wrapped the test's left and right in
   probes hid the test from it, and type_tests' `subclassTest` lost its WITNESS (fixed in the next commit). Names only,
   because each side is read twice.
2. **The pair.** search.mjs classPairOf: when the left is a handle of the world (an input the draw made a handle, or an
   answer) and is no object of the class, the pair `{ at: <the handle's path>, cls: <the class's name> }`. A plain
   object, a right that is no class, an object of the class: none.
3. **The change.** search.mjs classMeetChanges: each pair gives `{ at: ['world', <path>], op: 'world-kind', value:
   'proto:<name>' }` in the meets' tier (CLASS_PER_RUN at most). The search tries it as every meet change.
4. **The handle of the class.** fake.mjs protoAt: a handle whose path a recipe set to `proto:<name>` answers its
   prototype with the class's prototype (the class of that name in the side's realm: the unit file's `instanceof`
   operands, the classes the loader met, a global), so `instanceof` holds. It stays the world's handle: every member the
   program reads is answered as before (a getter of the class does not run: the handle answers the member). An answer at
   a path set to `proto:` is the handle, as `fake` is.

Nothing names a class, a file or a package: the class is the one the program's own test names, met at run time.
`LEAN_BREAK=m-reach-class-meets`: no class site, no pair, no change, no prototype.

## What it claims, and what would prove it wrong

Claim: a unit whose input reaches a class test of the program (its own or a callee's) on a handle now has a move that
passes the test, and the code past it is reached and compared. The witness's input is "the handle, an object of class C
whose members the world answers": a value of the program's own class where the program's declared type is an interface
the class implements, or opaque. Wrong if (1) a decided unit of the measured set loses its decision; (2) a WITNESS whose
recipe sets `proto:C` on a value whose declared type C does not satisfy (the rule does not check assignability; the pair
path records the recipe, `world <path> := proto:C`, so such a witness names its class); (3) a WITNESS that rests on a
member the class computes (a getter) answered by the world differently on the two sides (both sides answer one path
alike, so the answer cannot differ by side).

## Pair and test

`tests/pairs/world_class_meet`: `typeOf(node: Node, client, cache)` hands the node to `nodeId` (node.ts), which throws
unless the node is a RemoteNode; the parent tells the cache, the candidate drops the touch. 47bbd31611 and the break: ASK
(no input reached the body). With the rule: WITNESS. `tests/m-reach-class-meets.mjs` (and `--break`).

## Not built

A plain record the draw made (a record type) that a class test rejects: the same pair with the record's place in the
inputs, and the record given the class's prototype. Its own fields would shadow the class's getters.

## Measured

See /root/lanes/m-reach/out/progress.md.
