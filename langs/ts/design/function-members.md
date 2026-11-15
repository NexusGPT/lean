# A function member read as a value and called later is the member's mock (lane p-hard-newunit, 2026-11-15)

## What was missing
`this.fetchImpl = options.fetch ?? fetch` then `this.fetchImpl(url)`, or `this.options.isTool?.(name)`: the unit reads an
optional function member of a handle the test restates (a constructor's options `ctor0`, an argument) as a value, and
calls that value. Lean answers the read with a function handle of its own, `ctor0.fetch#fn` (the read is held: w9ec),
and the call is a request at that handle's path. inputOf took the path below the root (`.fetch#fn`) as no member path
and refused the case: "a member of an argument read by index or through a call".

## Count (census refusedall.py / refusedlist.py over every proposed test's world.refused, both halves)
The most frequent refusal of the writer's world in the odd half: 17 refusals in 16 units (cline#13799 ×2, cline#13855 ×5,
cline#14417 ×3 `call ctor0.fetch#fn`; n8n#42381, n8n#42507 ×3 `this.factory#fn`, n8n#42617 ×2
`ctor0.isIntegrationActionTool#fn`), and in the even half cline#14078 ×2, cline#14638, cline#13684. These are pieces of tests
that exist (the cases refused), not files left open.

## The rule
inputOf: a call at `<root><member path>#fn` whose member path reads as segments is that member's call
(`{ kind: 'input', root, segs, fnMember }`). inputsOf: the member's node becomes `vi.fn()` / `jest.fn()` answering the
calls in order. The held read of the same member (an empty held node, w9ec) is that mock, and a held read after the
calls keeps it. The case meets its gates as before: it is re-observed on its literals (w9eb) and the self-check runs it.

## Limits
- A function handle held below a read's answer (not a member of an input) is held-functions'.
- A call's answer that is a function the unit calls (`getFormatter()#1`, `useTranslation()#1.t#fn`) is not covered: none
  measured.

## Switch and test
`LEAN_BREAK=function-members`. `tests/function-members.mjs` (3 checks on worldOf and stubsOf; `--break` fails the first).

## Measured by hand (check.mjs --candidate, --n 30)
- n8n#42617 `AgentChatStreamConsumer.noteReplyFiles` (e53d4f3f25): off 1 case, 2 of 5 statements; on 5 cases, 5 of 5
  (mutants 3 of 8 both; the file is decided in rs-b-full already).
- cline#14417 `CloudSessionApi.request` / `.history`: the `ctor0.fetch#fn` refusal is gone. The same statements are
  reached, because the deeper cases stop at timers ("a function the unit handed out is driven after the timers").
- n8n#42507 `SkillSourceCredentialsProxy.listUsable` / `.resolve`, cline#14638 `readCurrentMessages`: already every
  statement, same before and after (one case more on readCurrentMessages).
