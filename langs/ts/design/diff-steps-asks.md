# diff-steps-asks: a differing try that set a reply body whose own run read a member the body lacks is a start (helper h30-reply, 29 Nov)

Switch `LEAN_BREAK=diff-steps-asks`. Code: exec/run.mjs `asksOf` (the search's `run` of a differing try), exec/search.mjs
`searchInputs` (the keep rule). Check: tests/diff-steps-asks.mjs on tests/fixtures/diff-steps-asks/reply_hunk.

## What was read

A trace trial of a missed hard-set pair (the three reply rules of design/reply-parse-reads.md, reply-member-texts.md and
reply-member-kinds.md on, 300 of 339 tries traced): the bodies that pass the outside client (a truthy flag and a payload
member) all read `diff`, because the pull request's own hunk on the way out of the unit differs on every input that gets
that far. None of them was a start: the members their own runs read on the payload were never set (no traced body holds
one), and the tries that followed were the flag, error and payload members of every kind, built from bases that read
`equal` (bodies the client refused). The unit's changed line sits behind a member text of that payload.

The keep rule of design/diff-steps.md "Bounded to aimed changes" makes a differing try a start only when its change was
at a frontier chain, unblocks, or is kept for its repair or past reach. A reply body is none of these: it is a `climb`
change, climbed when it reads `equal`.

## The rule

A differing try is also a start when its last change set the body of an outside reply (a world change at a reply path,
fake.mjs `replyText`, `env.replyPaths`) and the try's own run read, on that body's parse, a member the body lacks
(run.mjs `parsedReply`: `env.replyReads` at that path). The run itself named the next move, and it is a move of the same
answer: the body's next text (search.mjs `readTexts`). This is the aim the bounded rule asks for, read from the run, not
a sign that the run went further somewhere else. Syntax and world paths only: no repository, package, unit or member name
is read.

## Measured (stand-in, machine 1, --n 30, seed 1, --no-project)

- On: WITNESS, both hunks witnessed, tried 132, kept 1, stop "every hunk witnessed" (/root/fast/h0r-chain2-r1on.json).
- Off (LEAN_BREAK=diff-steps-asks): hunk 64 unreached, tried 390, kept 0, stop "every unreached target had its turn";
  the bodies are the cross product of the flag, reason and payload members, none holds a payload member
  (/root/fast/h0r-chain2-r1off.json), as on the tree before the rule (/root/fast/h0r-chain2-r3.json).
- Real case: see the helper's handoff (trace trial).
