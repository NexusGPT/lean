# parser-input-texts: a plain string a built-in parser throws on is met by its value (the lead, 27 Nov)

## What stayed open

A built-in parser that refuses its argument with a throw ends the run there: `new URL` (Invalid URL), `JSON.parse`
(a SyntaxError), `new RegExp`. lean already had three answers (search.mjs PARSERS):
- the draws give a parser's text to a parameter the unit's own text hands to a parser (and one call deep);
- a handle handed to a parser is met at its path (parseMeetOf);
- a string made from one handle is met at that handle's path (parseMeetCoerced).

A string an INPUT leaf gave, parsed deeper in the program, was none of these. Pair url_callee2: `label(cfg)` calls
`siteHost(cfg.site)` of another file, which calls `hostOf(site.base)`, which does `new URL(base)`. Every drawn
`cfg.site.base` is a token, every run throws at the parser, the changed return is never completed: PASS-bounded, "no
input completes line 4". On the hard set one unit lost 21 of its 31 runs to `TypeError: Invalid URL` in a helper file.

## The rule

The sandbox's parsers see their argument at any depth (run.mjs parseSeen). When the argument is a plain string, no
handle and no handle's text, and the parser would throw on it, the run records a meet by value: `{ a: the string,
bs: [the parser's first accepted text] }` (search.mjs parseMeetInput). The search then gives the leaf that holds that
string the accepted text, as it gives an equality's other side. A URL the program built by appending to an input's text
(`base + '/status'`) is held whole by no leaf: it is met at the leaf whose whole text it starts with (three characters
or more), and that leaf takes the absolute URL (pair url_built; the trial of the first step on the hard case moved
nothing: 21 of 31 runs still ended on Invalid URL). A refused pair is never read backwards. Any other built string
moves nothing. A URL given with a base (`new URL(path, base)`): the first argument is not parsed
by itself and records nothing; the BASE is, and a base the parser refuses is recorded and met in the same way (pair
url_base; on the hard set 6 of 30 runs of one unit ended on Invalid URL at such a call). A parser that does not throw
(Number, Date) records none: its refusal ends no run.

Claims, and what would prove each wrong:
1. A run in which no parser throws records no new meet: nothing changes. Wrong if a pair with no parser throw changes.
2. One change reaches the code past the parser. Wrong if url_callee2 is not WITNESS by a search recipe that sets the
   leaf. (json_callee2 is a control: a drawn numeral is a JSON text, the draws reach it without the rule.)
3. The text given is one the parser accepts and the leaf's declared type admits (a string). Wrong if a recipe sets a
   leaf whose type is not a string.

Pairs: tests/fixtures/parser-inputs (url_callee2, json_callee2, url_callee, url_gate, url_plain).
Test: tests/parser-input-texts.mjs. LEAN_BREAK=parser-input-texts: no meet, as before.
