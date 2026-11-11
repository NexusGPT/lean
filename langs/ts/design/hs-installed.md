# hs-installed: a package's value stands in as lean's handle, with or without the install

Lane hs-installed. The hard set had always run lean with no install linked, while DA on real pull requests links the
side's install (harness/lean_installed.py). The lead ran the hard set both ways on one tree (lean 2712c66f62):
installs off 83 hits of 106, installs on 77. This note gives what the install changes in lean, the one rule that
removes the new-code losses, and what stays out.

## What the install changes

The install changes two things lean reads, and nothing it runs:

- **the type program** reads the installed packages' declaration files (`node_modules/typescript/lib/typescript.d.ts`,
  `@types/vscode`, `@types/node`); without the install those names are the checker's error type;
- **the memory** of the process that builds those programs: an n8n side's ledger worker peaked at 7.2 GB with the
  install and 4.9 GB without (n8n#42024~h3 by hand).

The loader does not change: new-unit.mjs `resolveModule` answers every declared package with lean's handle (a
recording fake) before it asks where the package resolves, so no installed package's code runs in either condition.

So with the install, a new unit (a unit with no parent) that takes a value a package makes, a `ts.SourceFile`, a
`vscode.TextDocumentChangeEvent`, an `AbortSignal`, is drawn as a structural object of the declared interface: an
object no caller can pass, because only the package makes one, and that the package's own functions (handles in the
run) take and answer as the world. gemini-cli#27631~h3: `collectEvalCalls(sourceFile: ts.SourceFile, …)` is drawn
structurally, "every admitted input reached the world (30 of 30)", and the proposed test has 2 cases that never run
`onCall` (line 233); without the install `ts.SourceFile` is the error type, lean's handle stands for it (w9av rule 1),
the callbacks the handle is handed are restated, and the test has 6 cases reaching every statement. n8n#41805~h2: the
structural draws of `SandboxWorkspace` give cases that fail under the runner model and are dropped.

## The rule

On the path of a unit with no parent (new-unit.mjs: the unit, a caller route, a class's constructor), an object type
that only the side's install declares (common.mjs `installedDeclaration`: every declaration of the type's symbol is in a
file under a `node_modules` folder that is not one of the compiler's own libraries) and that carries behaviour (a
method, or a member whose type a call reads) reads as the error type (spec.mjs `packageValue`): lean's handle stands for
it, exactly as without the install. A class the package declares handed as a value (its constructor type, `typeof C`)
is the package's code itself and reads so too (added after the first measure: n8n#41805~h2 came back only with it,
`measure/scripts/exp.sh`). A plain-data type the package declares (an options record, a DTO, a union of literals) and
a function type (a callback a caller writes) are still drawn from their declaration.

Why the new-unit path only: on a pair (lane B), both versions get the same drawn input, and a difference stands on
that input whatever made it; a structural draw serves the differential (it reaches deeper than a handle). A unit with
no parent has no other version: the proposed test claims the unit's behaviour on its input, and a value the package
never makes is no input a caller can give.

Why behaviour: a value whose interface has methods is made by the code behind the methods, the package's; plain data
is made by whoever calls (a caller writes an options literal). The rule reads the declaration only, never a package's
name, a repository or a unit.

LEAN_BREAK=hs-installed-package-values: every installed type is drawn from its declaration, as before.

## Claims and what would prove them wrong

1. With the install linked, a new unit's reading of a package value equals its reading without the install.
   Wrong if: on the fixture (tests/hs-installed.mjs `package-values`) the installed and bare draw records differ, or
   on a hard-set row the head's install run differs from the off run at a parameter of such a type.
2. The rule loses no hit and no witness: every change is a new unit's input becoming lean's handle. Wrong if: a
   control (a hit in both bench runs) or a 40-PR new unit with a proposed test reaching its statements loses it.
3. The rule restores the new-code losses whose cause is a package value's structural draw (27631~h3, 41805~h2). Wrong
   if: their head install run still differs from the off run.
4. Plain-data package types keep their typed draws (`data-drawn`). Wrong if: such a unit turns to stand-ins.

## What stays out (each measured, step 1 of final.md)

- The two `ASK crash` rows (n8n#41890~h1, n8n#42024~h3): SIGKILL by the machine's memory (min available 2.4 GB in
  the installs-on run, 14.2 GB in the off run, 12 sides at once), not a lean bound; by hand both run to their bench
  verdict. lean's part is the program size the install brings (w9ee); the side count is hour.py's.
- gemini-cli#29612~h3 REFUSE render-impure: `new Date()` inside a `useMemo` callback, lean's React model has no memo
  slot (lane hs-host2 found it in every installed run); a React model rule, not the install's.
- n8n#41990~h2/~h3: see final.md (the writer's drive route with @types/node's typed `parseArgs`).
