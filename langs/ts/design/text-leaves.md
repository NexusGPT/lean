# text-leaves: a member the unit, or a callee it is handed to, reads as a text takes the unit's own texts (h29-text, 28 Nov)

## What was read

An open pair of the hard set: the unit is a reader method of a parser. Its receiver is a world value of a declared
class (each member a `typed` world choice: the position a number, the source a string, the lenient flag a boolean).
The unit hands the receiver's source text, with the position, to functions of another file (a statement parser, a
bracket matcher) that scan it for a closing delimiter and throw when there is none; a fallback branch calls one text
method on it. The changed statement (a dropped call on the receiver) lies after all of that. A trace trial showed
every run leaving at the callee's throw before the changed statement, and 0 of 206 traced tries setting the source
text: no gate of the unit reads it, so no pair names it, and a typed string leaf takes only a pair's values
(search.mjs worldMeetRead, `meetValues`).

## The rule (`LEAN_BREAK=text-leaves` turns all of it off)

1. **Text leaves** (`spec.mjs textLeaves`, built on `sinkLeaves`, the walk parsedLeaves and pathLeaves use). A member
   or a parameter is a text leaf when the unit, or a function of a local file it is handed to (followed with its
   arguments bound, to PARSED_DEPTH calls), reads it as a text: calls a method only a string has (`startsWith`,
   `charCodeAt`, `split`, `replace` and the like, TEXT_ONLY), or indexes it, or calls `.slice`, `.indexOf`,
   `.includes`, `.at`, `.concat` on it (TEXT_SHARED) when the checker types it a string and not `any` (a list has
   those too). The key is the member's name, in any record the input or the world holds.
2. **Its texts.** The unit's own string literals (24 characters at most), shortest first, eight at most
   (TEXT_SINGLES); then two of the first four non-empty ones joined, eight at most (TEXT_JOINS). Shortest first puts
   a unit's delimiters first: a callee that scans for one finds it.
3. **The change** (`search.mjs worldMeetRead`, both callers: run.mjs for the pair path, new-unit.mjs for the
   written-test path). A string leaf of the world whose last key, or the last member of its path (`arg0.text`), is a
   text leaf's key takes each text it does not already hold, in the meets' tier (`world arg0.text = ")"`). The spec
   holds the leaves as a non-enumerable `texts` (a spec's serialised form is unchanged).

Claims, and what would prove each wrong:
1. A unit that reads no member as a text has no `texts`; nothing changes. Wrong if a pair with no text read changes.
2. A member handed only to a callee that scans it is set to a unit text, and the code past the scan is reached.
   Wrong if callee_only is not WITNESS by a recipe that sets the text.
3. A list of strings the callee indexes is no text leaf. Wrong if list_control has a try setting the list to a text.

## Measured

Stand-in (untracked, tests/fixtures/zz-probe-wide/text1, the same files as method_and_callee): off PASS-bounded,
32 tries, 0 setting the text, "no input completes line 17 (`s.skipSpaces();`): every input that took its guard
(line 6) left before it (first: threw Error: unclosed group"; on WITNESS on try 2, `world arg0.text = ")"`,
"returned @18; differs: trace@17".
Fixtures (tests/fixtures/text-leaves): callee_only off PASS-bounded 32 tries 0 on the text, on WITNESS on try 2 (the
same change); method_and_callee the same as the stand-in; list_control no try sets the list, the same verdict on and
off. Test: tests/text-leaves.mjs (11 checks green; --break 6 of 8 checks fail).

## Limits

- A text that must also match a callee's pattern (a label checked by a regular expression) is not built: the
  callee's patterns are not among the texts. A first stand-in with such a check stayed PASS-bounded with the rule
  (the try reached the pattern's throw, `bad label`).
- The texts are set alone: when the scan starts at a position the world drew past the text's end, the text change
  needs the position change too (`world arg0.pos = 0`), and the search composes the two only as it composes any two
  changes.
