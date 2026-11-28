# reply-member-texts: a member of a reply's parse handed to a parser is a text of the body (helper h29-parsed, 28 Nov)

Switch `LEAN_BREAK=reply-member-texts`. Code: exec/run.mjs `memberText`, `noteRead`, `lastRead` (beside `watchReply`
of design/reply-parse-reads.md), exec/search.mjs `TEXT_SEG`, `setIn`, `readTexts`. Check: tests/reply-member-texts.mjs
on tests/fixtures/reply-parse-reads/member_text.

## What was read

Services often carry a JSON-encoded text inside a JSON reply (a stored setting, a document): the client parses the reply,
then parses one of its members again and reads the members of that second parse. The source of the missed hard-set
pair of design/reply-parse-reads.md does so past the reply gates (a member text parsed, then validated by a schema
whose member the changed line reads). With reply-parse-reads alone the stand-in member_text shows the stop: 33 of the
209 traced tries end `SyntaxError: "undefined" is not valid JSON`, 32 `"[object Object]" is not valid JSON` (the member
was given `true` or `{}`, the values of a member read), and the changed compare is reached with no difference: no try
gives the inner record the member it compares.

## The rule

- run.mjs: every read of a watched view (a reply's parse) leaves `lastRead` (the reply path, the keys, the member, the
  value handed out). A `JSON.parse` whose argument is that value (by identity) parses a member of the reply: when the
  member holds no text, the read is noted as a TEXT read; when it holds a text, its parse is watched below it, keys
  `[...keys, member, TEXT_SEG]`, so the reads of the inner record are noted against the same body.
- search.mjs readTexts: a TEXT read takes the parser's text (`{}`, PARSERS json); a read below a TEXT_SEG is set in the
  parse of the member text and the text written back (setIn). The body is one text: every change is a text of it.

Syntax and identity only: no repository, package, unit or member name is read.

Claims, and what would prove each wrong:
1. Off the reply parse nothing changes: claims 1 and 3 of design/reply-parse-reads.md hold.
2. member_text is WITNESS with a recipe whose body holds the member text and, inside it, the compared member.

## Measured

See the helper's handoff (w2-parsed/handoff.md), section Rule 2.
