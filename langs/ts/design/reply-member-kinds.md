# reply-member-kinds: an absent member of an untyped reply takes each kind a JSON text holds (helper h29-parsed, 28 Nov)

Switch `LEAN_BREAK=reply-member-kinds`. Code: exec/search.mjs `MEMBER_KINDS`, `readTexts` (design/reply-parse-reads.md).
Check: tests/reply-member-kinds.mjs on tests/fixtures/reply-parse-reads/shape_check.

## What was read

The source of the missed hard-set pair of design/reply-parse-reads.md validates the parse of a member text with a
declared schema whose first member is a required text; the changed line reads an optional record member of the result.
(Source only: whether the trial's runs reach that schema is in the helper's handoff.) The reply rule gave an absent
member `true` and `{}`: a check of the member's kind refuses both. The stand-in shape_check (a validator of my own: a
required text, an optional record, an optional flag) shows it on reply-member-texts alone: PASS-bounded, tried 104,
"no change left", 48 traced tries end `revision expected string`, 26 `revision required`.

## The rule

readTexts gives an absent member, in turn, `true`, `{}`, a text (`"lean"`, the text kind lean sets elsewhere) and a number
(`1`), with twice the texts per body (8). A reply is untyped: no declared type says the kind, so each JSON kind is a
move. Syntax only: no repository, package, unit or member name is read.

## Measured (stand-in, machine 1, --n 30, seed 1, --no-project)

- On: WITNESS, tried 7, recipe body `{"revision":"lean","slots":{}}` (/root/fast/h9p-r3on.json).
- Off (LEAN_BREAK=reply-member-kinds): as on reply-member-texts, PASS-bounded, tried 104 (/root/fast/h9p-r3off.json).
