# Lane w9av: a new unit whose declared types admit none of lean's drawn inputs (result)

Start: lean 5d6fef8ef1. Branch `lane/w9av-admitted-inputs`.

## 1. The census, before any fix

The command (the same 8 dev PRs w9al ran; `--load-max 40` is the machine rule's load bar; the lean tree is a frozen
worktree of 7b9124b9fd, the start plus one added record field only):

    cd /root/runs/merge-da2/research/open-code-review/d3
    nice -n 15 python3 -I bench/new_unit_facts.py --lean <tree> --set dev --only n8n-io__n8n#42112,sveltejs__svelte#18881,mrdoob__three.js#34585,google-gemini__gemini-cli#26655,cline__cline#13827,n8n-io__n8n#42174,immich-app__immich#32498,facebook__react#36786 --jobs 2 --load-max 40 --out /root/da-bench/w9av/census-before --work /root/ramwork/w9av.work

The added field: the draw-phase coverage record of a unit with no closed call carries `params`, per declared
parameter: its type as written, how many refused inputs it answered yes / no / unknown, and the three commonest places
it did not answer yes (`exec/declared.mjs refusalAt`: the deepest path, the answer, the spec's kind there, its name,
`unresolved` for the checker's error type, what the value was there). The table reads it
(`/root/lanes/w9av-admitted-inputs/work/census_table.py`).

Log (verbatim):

```
[08:10:39] 8 PRs, lean 7b9124b9fd, jobs 2
[08:15:58] sveltejs__svelte#18881 ok: 12 units, 0 fact records, 79 s
[08:22:25] n8n-io__n8n#42112 ok: 61 units, 0 fact records, 466 s
[09:10:59] mrdoob__three.js#34585 ok: 18 units, 2 fact records, 720 s
[09:16:17] google-gemini__gemini-cli#26655 ok: 10 units, 0 fact records, 231 s
[09:33:37] cline__cline#13827 ok: 8 units, 0 fact records, 7 s
[09:33:51] immich-app__immich#32498 ok: 7 units, 0 fact records, 14 s
[09:33:58] facebook__react#36786 ok: 7 units, 0 fact records, 7 s
[09:34:13] n8n-io__n8n#42174 ok: 25 units, 0 fact records, 55 s
[09:34:13] done: {"ok": 8}
census census-before exit 0
```

The 28 units w9al counted are the same 28 here (the same names, `no drawn input is one the declared types say they
admit (30 of 30 ...)`).

| state of the NEW units (121) | units |
|---|---|
| admitted, every one reached the world | 65 |
| a closed call | 28 |
| no admitted input | 28 |

| cause (per parameter; a unit counts once per cause) | units | three examples (the parameters' declared types) |
|---|---|---|
| a type the program cannot resolve (a package type with no declarations in the checkout) | 28 | three.js#34585 `roughnessToMip` (maxLod: opaque; roughness: opaque; size: opaque)<br>n8n#42112 `AppAuthController.startSignIn` (req: Request; res: Response)<br>n8n#42112 `AppAuthController.completeSignIn` (req: Request; res: Response) |
| opaque past lean depth or budget | 4 | n8n#42112 `AppAuthService.authenticate` (req: AppRequest)<br>n8n#42112 `AppServingController.parseCookies` (req: AppRequest)<br>n8n#42112 `AppServingController.authenticate` (req: AppRequest) |
| an object type with no members lean reads (`object`, `{}`, an empty interface) | 1 | n8n#42112 `AppPublicationController.publish` (dto: PublishAppDto) |

Per unit (a unit counts once): 23 units have only the unresolved type; 4 (`AppRequest` of n8n#42112) also a field
lean cut at its depth limit (spec.mjs `depth > 5`), the deep leaf drawn as a fake; 1 (`AppPublicationController.publish`)
also `PublishAppDto`, a class whose members come from an unresolved base, so lean reads none. **No input is refused
because a drawn value is outside its declared type: every refusal is an `unknown`, a type lean cannot read.** The
unresolved types: express `Request`/`Response`/`NextFunction`, `@opentelemetry/*` `Span`, `Context`,
`ReadableSpan`, `Resource`, the `@microsoft/agents-*` types, three.js JSDoc `Node<float>` (`float` names no type)
and `Renderer` (no import in a JS file). The bench's checkout installs no package, so every package type is the
checker's error type; spec.mjs reads it `{ kind: 'opaque' }` (not `all`: `any`/`unknown` written by the author are
`all`, the error type is not), and `member` answers `unknown` for every value, lean's handle too.
