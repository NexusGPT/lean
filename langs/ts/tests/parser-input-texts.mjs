// (the lead, design/parser-input-texts.md) A PLAIN STRING A BUILT-IN PARSER THROWS ON IS MET BY ITS VALUE. Pairs
// (tests/fixtures/parser-inputs, unit `label`), each with a changed return past a parse:
//   url_callee2   the parse is `new URL` two calls deep in another file, on a field of a nested record of the input;
//   url_built     the parse is of a text the program built by appending to the input's field (`site.base + '/status'`):
//                 no leaf holds the refused text whole; it starts with the leaf's text, and that leaf is met;
//   url_base      the input's field is the BASE of a URL (`new URL('/status', site.base)`): a base the parser
//                 refuses is met like a text parsed alone;
//   json_callee2  the same with JSON.parse: a control (a drawn string is sometimes a JSON text already, a numeral, so
//                 the draws reach the change with no search; the rule changes nothing there);
//   url_callee    one call deep, a direct field: the draws already give a parser's text (unchanged by the rule);
//   url_plain     no parser: the control, a difference on a drawn input.
// With the rule the search sets the leaf the parser threw on to a text it accepts and the change is reached: WITNESS,
// its recipe naming that leaf. Without it every run ends at the parser: PASS-bounded, no input completes the return.
//   node tests/parser-input-texts.mjs            green
//   node tests/parser-input-texts.mjs --break    LEAN_BREAK=parser-input-texts (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
import {parseMeetInput, meetValues} from '../exec/search.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'parser-input-texts'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/parser-inputs/', import.meta.url));
const pair = async (name) => {
  const f = await check({unit: 'label', parent: path.join(here, name, 'parent.ts'), candidate: path.join(here, name, 'candidate.ts'), n: 8, seed: 1, project: false});
  const w = f.witness ?? null;
  return {verdict: f.verdict, reason: String(f.reason ?? f.certificate?.lanes?.B?.reason ?? '').slice(0, 160), changes: w?.input?.changes ?? null, source: w?.input?.source ?? null,
    parent: w?.where?.parent?.returned ?? null, candidate: w?.where?.candidate?.returned ?? null};
};
const said = (r) => JSON.stringify(r).slice(0, 360);
for (const [name, leaf, text] of [['url_callee2', 'arg0.site.base', 'https://example.com/'], ['url_built', 'arg0.site.base', 'https://example.com/'], ['url_base', 'arg0.site.base', 'https://example.com/']]) {
  const r = await pair(name);
  ok(r.verdict === 'WITNESS', `${name}: the change past the parser is reached and differs (${said(r)})`);
  ok(r.source === 'search' && (r.changes ?? []).some((c) => c.includes(leaf) && c.includes(JSON.stringify(text))), `${name}: the recipe sets the leaf the parser threw on to a text it accepts (${said(r)})`);
  ok(/:old:/.test(String(r.parent)) && /:new:/.test(String(r.candidate)), `${name}: the two returned texts differ by the change (${said(r)})`);
}
{ const r = await pair('json_callee2'); ok(r.verdict === 'WITNESS' && /:old:/.test(String(r.parent)) && /:new:/.test(String(r.candidate)), `json_callee2: reached and differs, with or without the rule (${said(r)})`); }
{ const r = await pair('url_callee'); ok(r.verdict === 'WITNESS' && r.source !== 'search', `url_callee: one call deep the draws already give the parser's text, with no search (${said(r)})`); }
{ const r = await pair('url_plain'); ok(r.verdict === 'WITNESS' && r.source !== 'search', `url_plain: with no parser nothing changes (${said(r)})`); }
// the meet itself
if (!BREAK) {
  ok(JSON.stringify(parseMeetInput('abc', 'url')) === JSON.stringify({a: 'abc', bs: ['https://example.com/'], refused: 'url'}), 'a string new URL throws on is met with an absolute URL');
  { const m = [parseMeetInput('tok9/status', 'url')];
    ok(JSON.stringify(meetValues(m, 'tok9')) === JSON.stringify(['https://example.com/']), 'a refused URL is met at the leaf whose whole text it starts with');
    ok(meetValues(m, 'to').length === 0 && meetValues(m, 'status').length === 0, 'a leaf under three characters, or one the text does not start with, is not met');
    ok(meetValues(m, 'https://example.com/').length === 0, 'a refused pair is never read backwards');
    ok(meetValues([parseMeetInput('{x', 'json')], '{').length === 0, 'only a URL is met by its head'); }
  ok(parseMeetInput('https://a.example/x', 'url') === null, 'a string the parser accepts is no meet');
  ok(parseMeetInput('{', 'json', ['{"k":1}'])?.bs[0] === '{"k":1}', "a JSON text the unit's own shapes name comes first");
  ok(parseMeetInput('(', 'regexp')?.bs[0] === 'lean', 'a pattern with a syntax error is met');
  ok(parseMeetInput('abc', 'number') === null && parseMeetInput('abc', 'date') === null, 'a parser that does not throw records no meet');
  ok(parseMeetInput(12, 'url') === null && parseMeetInput({}, 'json') === null, 'only a plain string is met');
} else ok(parseMeetInput('abc', 'url') === null, 'with the rule off a refused string is no meet');
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`parser-input-texts: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break parser-input-texts: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
