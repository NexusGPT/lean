# Lane hs-cov-newcode: a new function or a new file gets a decision on real pull requests

Census (report /root/lanes/hs-cov-newcode/final.md, step 1): of the 38 pull requests' 32 proof/new-code files, the
causes left once the candidate and hs-newunit-world count are: every call of the unit asks lean's world (5 files), the
proposed test leaves statements unreached or none is proposed below the bar (5 files and 2 sharing a file), a script
module, a test fixture read as code, no runner, a module whose evaluation throws, a literal class field. On the 447
(older lean) the same two lead: 284 pieces every call asks the world, 58 below the bar.

## Rule 1: a URL built in a local callee is a URL the draws meet

What was wrong. A member that requests through its class's own helper (`await this.request('/rest/settings')`, the
helper `fetch(`${this.baseUrl}${path}`)`) never met a URL: the URL strings (spec.mjs URL_STRINGS, lane w9al) joined a
unit's strings only when the unit's own body calls the platform's `fetch`, `new URL` or `new Request`. Every draw built
a URL from a drawn word, the platform's Request refused it (TypeError), and no statement after the request completed:
the proposed test asserted the TypeError alone (n8n#42484 N8nClient.canCreateTeamProjects: 0 of 3 statements).

The rule (exec/spec.mjs specOf). The parse is looked for, as before, in the unit's own body, and now also in the
functions of local files the unit calls, followed as a date string's parser is (sinkLeaves: to PARSED_DEPTH calls, the
arguments bound). A constructor meets the URL strings when a member of its class hands a string to the parser: what a
constructor is handed is the state those members read (`constructor(readonly baseUrl: string)`), and the writer builds
a constructed receiver by its arguments. The strings join the unit's pool as before (a share of the string draws), so
nothing else of the draw changes.

What it claims. Nothing new is claimed: a URL the unit could be handed is drawn; the cases it gives are cases as every
other (admitted by the declared types, replayed, self-checked).

What would prove it wrong. A unit whose verdict moves because its draws now hold a URL where none was read (a string
pool shift on a unit that parses no URL): the rule only adds the strings when a parse is found on the path.

Pair: tests/new-unit-test.mjs `hs-cov-newcode-url-callees` (fixture url-callees.ts StatusClient.settingsStatus: base
0 of 2 statements, 1 case; with the rule 2 of 2, 3 cases). LEAN_BREAK=hs-cov-newcode-url-callees.

## Rule 2: the platform's RegExp is drawn as patterns

What was wrong. A parameter typed by the platform's RegExp was read as a record (spec.mjs recordSpec): its `exec` and
`test` are methods, so the draw was an object of handles, the test stubbed `exec` and asserted lean's answers to it, and a
unit whose path turns on a match (`const match = re.exec(label); if (match === null) ...`) met the world, not a match
(react#36944 highlightLabel: `fault arg1.exec`, 4 of 6 statements, below the bar).

The rule. The platform's RegExp (its declarations all in declaration files) is the kind `regexp`, as Date is `date`:
gen.mjs draws one of the file's own patterns (spec.regexes) or one of REGEXP_PATTERNS (every text, one letter, any
character, the empty text, a word) with one of the flags '' and 'i' (no `g`/`y`: a pattern holding `lastIndex` answers a renderer's second render
other than its first, an impurity of lean's input), patterns with one group and an optional second among them; declared.mjs admits a RegExp and its edge values
are the pattern every text matches and one none does. The writer prints a RegExp as its literal (toSource `$regex`).

What would prove it wrong. A unit that reads a RegExp member lean's patterns lack (a named group, `sticky`), now never
taking that branch where a handle took both: the census of the 38 and the unit runs are read for it.

Pair: tests/new-unit-test.mjs `hs-cov-newcode-regexp` (fixture pattern.ts highlight: base stubs `input_arg1.exec`;
with the rule `highlight("a", /(?:)/)` and the like, 6 of 6). LEAN_BREAK=hs-cov-newcode-regexp.
