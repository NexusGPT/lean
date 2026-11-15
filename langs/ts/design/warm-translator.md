# warm-translator: lane A's translations of one process share what they parsed

## What was missing

Lane A translates a unit's two sides with `node translate/translate.mjs` (check.mjs `tr`), a fresh process each time,
two to four times a unit (agreeCore: the parent, the candidate, then a round on each side whose core differs). Each
fresh process builds the project's TypeScript program from nothing before it translates one function. Measured on
machine 1 (n8n#41816's checkout, `packages/cli/src/services/user.service.ts`, unit `UserService.getManager`, a one-line
getter): the program holds 10,238 files; its first build costs 25.94 CPU s; a second build in the same process costs
4.18 CPU s (common.mjs sharedParses keeps the parsed files); one translation child costs 44.15 CPU s, so more than half
of it is the build. On n8n#42224 (machine 1, lean 5e72b5803f, the bench's command, `--time-budget 1200`), four units
spent 296 s in `translate` (certificate.timing) out of the run's 1,200 CPU s budget; the run reached 35 of 306 units.

## The rule

The translations of one process go to one translator process that stays: a child of the process
(`node check.mjs --translator <dir> <pid>`) that runs translate.mjs's `translate()` on each request as translate.mjs's
command line does (the same flags, the same files written, the same words, status 0, or status 1 with
`translate: <why>` for the translator's refusal). The child keeps the files TypeScript parsed between requests, so the
second side of a unit, the agreement rounds and every later unit of the same project read the program at the cost of a
rebuild over parsed files, not a parse. The pull request's worker (pr.mjs) runs every unit's lane A in one process, so
one translator serves the whole run.

Anything the command line would end otherwise (an error that is not the translator's refusal, a usage error) and a
translator process that ended are answered by a fresh `node translate.mjs` exactly as before; the translator process
is replaced. A request has the fresh child's bound (120 s); past it the translator process is killed and the answer is
a timeout, as spawnSync's was. The translator leaves with its parent (an exit hook kills it; a parent that dies leaves
it with another parent id, and it exits).

## The count

The cause it serves is the budget's: files whose last open piece is proof/not-reached with detail budget, 37 on the
even half (machine 3 rs-a-full) and 38 on the odd half (machine 2 rs-b-full), 75 in all. It flips a file only where the
CPU it saves before a budget stop lets the stopped units begin; it saves CPU only on units whose lane A translates
(paired units lane B did not end with a WITNESS that answers alone). A pass with five times the time per file decided
17 of 68 such files on the even half (machine 3 nr-a-full against rs-a-full): no speed-up of lane A alone flips more
than that share. Not measured on the benches: the lead's batch measures it.

## Limits

- The timeout counts the translation alone: a translation that took more than 120 s with the program's build and less
  without it now ends where before it timed out (an answer where there was a timeout).
- The translator process holds the parsed files for the run (the registry's bound, common.mjs parseCap, a share of its
  heap); a fresh child held them for one translation.
- An ended translator is found by /proc (a zombie is ended) on Linux; elsewhere by signal 0, which a zombie passes: there
  an ended translator is found only at the request's bound, then the fresh child answers.
- A translation's seconds (certificate.timing.translate) change. The requests the translator answered and the files it
  parsed and shared for them are a property of the certificate object (`translations`), which no JSON carries: no row,
  no record and no timing key changes (tests/certificate-timing.mjs reads the timing keys). The rows' verdicts and lane A records are the
  fresh child's (tests/warm-translator.mjs compares them).

## Switch

`LEAN_BREAK=warm-translator`: a fresh `node translate.mjs` for each translation, as before. Test:
`tests/warm-translator.mjs` (`--break` must fail).
