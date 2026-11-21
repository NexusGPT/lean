# parser-coerced: a parser meets a string made from a world answer (m-merge-lean, 2026-11-21)

Part (b) of design/target-reach.md. The parser meet (m-hard-ask-next-gates: run.mjs parserGlobals, search.mjs
parseMeetOf, PARSERS) meets a handle handed to a built-in parser at the handle's path, and the world's answer there takes
the parser's text. A handle turned into a string first (`String(x)`, `` `${x}` ``, `'' + x`) reaches the parser as a
string. That string is no handle, so it got no meet: the statements past the parse stayed unreached (tests/target-reach.mjs
url_coerced_string and url_coerced_template on b7a13653bf: 270 tries, "every unreached target had its turn").

## The rule
- fake.mjs `coerced` keeps the text a handle gave on a string coercion, by the handle's path (env.coercedTexts). Texts
  shorter than 3 characters are not kept, and at most 256 texts are kept a run.
- run.mjs `parseSeen`: when a parser's argument is no handle, search.mjs `parseMeetCoerced` looks for kept texts inside
  the string. When the texts found are one handle's alone, the meet is at that handle's path, with the parser's first
  accepted text (for JSON the unit's own first shape). The world's answer there then is that text, and the string the unit
  builds from it is parsed again. When two handles' texts are in the string, or one text came from two handles, lean
  cannot tell whose the text is: no meet.
- One meet a parser and path (the existing dedupe), one text a meet, so at most one change. It goes in the meets' tier,
  inside the input search's budget and turns. A unit whose run parses no such string adds nothing.
- The search's own keep rule decides: the run is kept when it completes a target, or goes further.
- Idle-moves (candidate 31): a change that gets the run past the parse is not idle. One that does not is idle, tried once
  a start and never climbed.

## Evidence
The parser's text comes from the PARSERS table: built-ins only, never a package's, so the answer is one a real
environment can give. Both sides get the same answer (fake.mjs), and a difference counts only by the witness rule.

LEAN_BREAK=parser-coerced: no text kept, no meet, as before. tests/target-reach.mjs --break runs every row under it.
