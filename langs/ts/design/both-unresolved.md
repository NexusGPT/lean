# A module neither version resolves is the environment's (lane m-hard-survivors-both-unresolved)

**What was refused.** A unit the change adds to a modified file has no parent unit, so lane B hands it to the new-unit
loader (exec/run.mjs runPairOnce: `runNew`), which loads the NEW version alone and resolves its imports as Node does. An
import of an alias id (a tsconfig `paths` entry onto a source path) that names a file the tree does not hold failed the
load: `REFUSE: <file>: Cannot find module '<id>'` (world.mjs lackingKind `missing`, the one kind the loader does not
answer). On the restart's records 9 files of 6 pull requests hold such rows (whether the old version of each imports
the same id, the records do not say). Lane B's own sandbox, which loads both versions, already answers such a module as
the environment's (exec/run.mjs loadOrEnvironment, repositoryModule).

**The rule.** At the loader's unresolved-source failure (exec/new-unit.mjs resolveModule), a `missing` module reached by a
bare specifier through the project's alias is the environment's when NEITHER version resolves it: the old version of the
importing file imports the same specifier, and no path the resolution looked for is a file of the old tree (the base
commit's file list). Its kind is then `both-unresolved`, which the loader answers with a handle as it answers the world's
modules (lackingAnswered): the unit's draws read the handle, whose answers lean draws. pr.mjs hands the old version to
the loader (`oldTree`: the base commit's file list, a temporary sibling in the sources root as the parent texts are; the
sources root; each changed file's parent text, null for an added file); check.mjs passes it on.

**What the row says.** A record `new:both-unresolved`: each module (`specifier`, the importing file `from`, how many paths
the resolution `looked` for) and the claim: neither version resolves it; it is the environment's, a handle whose answers
lean draws, never the module's own code.

**The written test.** As for a module lean held as a handle that the runner cannot resolve (exec/new-test.mjs
heldUndeclared, loadWorld `lacking`): the test mocks the specifier with lean's handle, so it loads under the runner,
and its first line names the module absent at the checkout. A stub of a value read from the module is never written
(new-test.mjs: `a module neither version of the code resolves`), so no case asserts a stand-in's answer.

**What it does not let through.** A module only the new version imports (pair both_unresolved_new_only), one the old tree
holds and the change deletes (both_unresolved_removed), a relative path, and an absent named export (the ESM link:
absent_export's plain/ control, where both versions import a name the module lacks, stays REFUSE: design/absent-export.md)
stay the refusal they are.

**Switch.** `LEAN_BREAK=both-unresolved`: the old version is never handed over, the module stays `missing`, REFUSE as
before. Test `node tests/both-unresolved.mjs` (pairs both_unresolved_alias, both_unresolved_new_only,
both_unresolved_removed): 12 checks; `--breaks`: the alias pair red.
