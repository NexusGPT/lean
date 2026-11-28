# reply-parse-reads: a member read on the parse of a reply body is a member of the body's text (helper h29-parsed, 28 Nov)

Switch `LEAN_BREAK=reply-parse-reads`. Code: exec/run.mjs `parsedReply`, `replyOfText`, `watchReply` (beside the
sandbox's parsers), exec/fakes/web/fetch.mjs `json()` of the world's response, exec/search.mjs `replyChanges` and
`readTexts`. Check: tests/reply-parse-reads.mjs on tests/fixtures/reply-parse-reads (text_parse, library_parse).

## What was read

A missed hard-set pair (trace trial hs211a, 28 Nov, 219 tries, stop "no change left"): the runs reach an outside call
in a callee file, whose reply is parsed (a request library's `data`) and refused unless the parse holds a truthy flag
and a payload member. The body moves (design note of lane m-hard-ask-shape-gaps, search.mjs replyChanges) give the
texts the UNIT's own reads of a parse shape (spec.mjs jsonTexts), else `"{}"`. The reads sit in the callee: the only
body ever set was `"{}"`, and those runs ended on the client's refusal (`API error: undefined`); the other runs ended on
`Invalid response` (a text the library leaves unparsed) or on a status error. The changed line is never reached.

## The rule

- run.mjs: while the search records meets (siteState.meets, not meetOnly), a `JSON.parse` in the sandbox whose argument
  is the text the world answered at a reply path (env.replyPaths, by value) hands back the parse watched: a Proxy that
  reads as the record does (records only, no list; one view per record, so identity holds). The fetch fake's `json()`
  hands its parse to the same hook. A member the program reads on it that the record lacks (no own or inherited key)
  is noted in `env.replyReads` with the reply path and the keys down to the record, in read order, 8 per body at most.
  Names a platform or lean's own code asks of any value are no read: `then`, `toJSON`, `constructor`, `__*`, `$*`, `@@*`.
- search.mjs replyChanges: each noted read gives the body a text: the parse of its current text (an empty record when
  it is no JSON record) with the member set to `true` (a flag a truthiness test reads) and to `{}` (a value whose members
  are read next), the records on the way made; at most READ_TEXTS (4) per body, in the meets' tier, climbed. So a chain of
  reads is met one member per step: `"{}"`, then `{"ok":true}`, then `{"ok":true,"result":true}`.

It generalises two notes: parser-input-texts (a parser's argument is met at the place that holds it) and copy-source
(a member of a derived object is a member of its source): a parse is derived from the body text, so its member is a
member of that text. Syntax and identity only: no repository, package, unit or member name is read.

Claims, and what would prove each wrong:
1. A run that parses no reply text notes nothing and its changes are as before. Wrong if a pair without an outside reply
   changes (the pair checks lead-pairs.sh and w9cz-inputs-from-observation are run).
2. Each noted read leads to a body that holds the member. Wrong if text_parse is not WITNESS with a recipe whose body
   holds both members read.
3. The view changes no outcome by itself: off the search (no meets recorded) the platform's parse is handed out.

## Measured (stand-ins, machine 1, --n 30, seed 1, --no-project)

- text_parse (fetch, `JSON.parse(await res.text())`): on, WITNESS, tried 4, recipe
  `response:<id>#text = "{\"ok\":true,\"result\":true}"`; off, PASS-bounded, tried 474, kept 0, stop "no change left",
  271 of the 300 traced tries end `service refused: undefined`, 29 `malformed prefs reply` (the record's line).
- library_parse (the vendored request library, fetch adapter): on, WITNESS, tried 96, kept 1; off, ASK, hunk
  unreached, tried 509, stop "no change left", the traced ends status errors and `malformed prefs reply`.

The real case: see the trace trial named in the helper's handoff (w2-parsed/handoff.md).
