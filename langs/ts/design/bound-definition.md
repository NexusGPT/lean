# Named definitions after an import changes

The module evaluation can observe two exported functions as handles without calling them. When an import has changed, the checker needs evidence of the definition to which the unchanged caller now refers.

The cold module load retains up to 1,024 importer/specifier pairs per side, including the actual file supplied for a resolved repository alias. Conflicting answers, virtual modules, missing answers and failed loads supply no new proof. A named forwarder must lead to the actual declaration. In the two versions the comparator reads only small source files, at most 12 per binding, with 64 lookup calls and bounded recursion. It requires equal declaration text and recursively equal free bindings in the supported declarative subset. A closed const arrow can be read directly even when its file has other imports. Literal whitespace is preserved by the new comparison.

An effectful initializer, mutable variable, different closure, default/named mismatch or unknown binding leaves the changed import open. Erased import specifiers still follow import-bind-type-only. A successful new reading is recorded in bound.equalBindings. LEAN_BREAK=bound-definition disables the extra comparison, the cold-load ledger and the stricter moved-initializer check. Earlier module observations, including load differences, still apply.
