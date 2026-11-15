# interface-return-witness: a return-type-only interface change is answered by lane B's witness

**What was missing.** check.mjs withholds a unit's lemma when its interface differs (spec/theorem.py `interface differs:
<parts>`) and, without an adapter, returns `ASK` "interface: ..." whatever lane B found, because a changed parameter list
makes lane B's same-input comparison ill-posed. Two exceptions already answered with lane B (lane w9di: every part a
parameter's default; lane hs-signature-pair: every part a parameter's, mapped by name). A difference that is the return
type's alone (`void` -> `boolean`, an arrow returning an object with one more key) changes no input: lane B ran both
sides on the same arguments, and the difference it found is what the unit now returns or does. It stayed ASK.
Second defect on the same rows: pr.mjs built the row's reason as `lanes.A.detail ?? lanes.B.reason`; an ASK:interface
has no lane A detail and a WITNESS lane B no reason, so the row had none (the checker's `proof/no-verdict`).

**Count** (rs-a-full + rs-b-full): all 11 files whose only open piece is `proof/no-verdict` are rows of this shape
(lane A `ASK:interface`, lane B `WITNESS`, no reason): cline#13974, #14716, #14359, #15041; n8n#41864 x2, #42024,
#41805, #42349, #42507, #42529. By hand 3 of 3 read flip to WITNESS.

**Rule.** check.mjs `returnOnly`: every part of the withheld line is `return type ...` or `Dafny return type ...`; with
lane B's WITNESS and no adapter, the verdict is lane B's WITNESS (lane A recorded as `ASK:interface`, answered by lane B).
pr.mjs `checkReason`: an ASK row with neither a lane A detail nor a lane B reason takes check.mjs's own reason.

**Limits.** A return type change together with any parameter, receiver or decorator change stays ASK:interface (now with
its reason). Lane B PASS-bounded under a return-type change stays ASK (no proof across differing signatures).

**Switches.** `LEAN_BREAK=interface-return-witness` (ASK:interface as before), `LEAN_BREAK=check-reason-kept` (no reason
as before). Test `node tests/interface-return-witness.mjs` (pair `tests/pairs/interface_return_witness`: remove void ->
boolean = WITNESS; label parameter and return types = ASK with reason `interface: `; count parameters only = WITNESS by
hs-signature-pair) 3 pass; `--break`: each switch turns the pair red. hs-signature-pair, hs-budget-units, pairs
alias_result, prelude_unit, adapters, default_change_witness green.

**By hand** (pr.mjs `--units`; before = both switches off):
- n8n#41864 `promotion-environment.repository.ts` deleteEnvironment: ASK (no reason) -> WITNESS
- n8n#41864 `promotion-provider.repository.ts` deleteProvider: ASK (no reason) -> WITNESS
- cline#13974 `remote-config/utils.ts` clearRemoteConfig: ASK (no reason) -> WITNESS
