#!/usr/bin/env node
// (lane h45, design/h45-corpus-names.md) lean's own code names no project of the corpus it is measured on. The names are
// data (tests/corpus-names.json); this file names none. Read: every tracked langs/ts/**/*.{mjs,ts,js} outside vendor/,
// tests/, fixtures/, node_modules/, design/, audit/, runs/ and the bench's case folders, each split into code and comments
// by the TypeScript parser lean ships (the comment ranges around every token, JSDoc included), never by a text pattern.
//   (a) code:       no match outside tests/corpus-names-declared.json `code` ({path, text, reason}); a declared entry that
//                   no longer matches fails too
//   (b) comments:   the matches per file equal tests/corpus-names-ceilings.json (a ratchet: a new one fails, a removed one
//                   fails until the ceiling is lowered)
//   (c) file names: no tracked file of langs/ts outside fixtures (tests/fixtures, tests/pairs, any fixtures/ folder),
//                   vendor/, runs/ and the bench's case folders names a project (the patterns, and the short names of
//                   `fileNames`), but those declared in `files`
// Test code is not read for (a) and (b): tests/, and a *.test.mjs beside its module.
//   node tests/corpus-names.mjs            the checks; exit 0 when all hold
//   node tests/corpus-names.mjs --counts   the comment counts per file as the ceilings file holds them
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here); // langs/ts
const ts = createRequire(import.meta.url)('../vendor/typescript/lib/typescript.js');
const load = (name) => JSON.parse(fs.readFileSync(path.join(here, name), 'utf8'));
const names = load('corpus-names.json');
const PATTERNS = [...names.repositories, ...names.ids, ...names.identifiers].map((p) => ({ name: p.name, rx: new RegExp(p.pattern, 'gi') }));
const matchesOf = (text) => { const out = []; for (const p of PATTERNS) { p.rx.lastIndex = 0; for (const m of text.matchAll(p.rx)) out.push({ text: m[0], at: m.index, name: p.name }); } return out; };

// the tracked files of langs/ts (a clean checkout of the commit under test)
const listed = spawnSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 });
if (listed.status !== 0) { console.log(`FAIL git ls-files: ${String(listed.stderr).slice(0, 200)}`); process.exit(1); }
const tracked = listed.stdout.split('\0').filter(Boolean);
const CASES = /^bench\/(?:hard|easy|aacr_heldout)\//; // never read (the bench's case folders)
const OUTSIDE = (f) => CASES.test(f) || /(^|\/)(vendor|node_modules|runs)\//.test(f);
const FIXTURE = (f) => /^tests\/(fixtures|pairs)\//.test(f) || /(^|\/)fixtures\//.test(f);
const CODE_FILES = tracked.filter((f) => /\.(mjs|ts|js)$/.test(f) && !/\.test\.mjs$/.test(f) && !OUTSIDE(f) && !FIXTURE(f) && !/^(tests|design|audit)\//.test(f)); // a *.test.mjs beside its module is test code

// one file split by the parser: the comment ranges around every token (leading and trailing trivia), the rest is code
function split(file) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const ranges = new Map();
  const add = (pos, end) => { ranges.set(pos, end); };
  const tokens = (n) => { const kids = n.getChildren(sf); if (!kids.length) { ts.forEachLeadingCommentRange(text, n.pos, add); ts.forEachTrailingCommentRange(text, n.end, add); return; } for (const k of kids) tokens(k); };
  tokens(sf);
  ts.forEachLeadingCommentRange(text, sf.endOfFileToken.pos, add);
  const comment = [...ranges].sort((a, b) => a[0] - b[0]);
  let code = text.split('');
  for (const [s, e] of comment) for (let i = s; i < e; i++) if (code[i] !== '\n') code[i] = ' ';
  code = code.join('');
  if (text.startsWith('#!')) code = ' '.repeat(text.indexOf('\n')) + code.slice(text.indexOf('\n')); // the shebang is no code
  return { text, code, comments: comment.map(([s, e]) => text.slice(s, e)) };
}

const lineOf = (text, at) => text.slice(0, at).split('\n').length;
const codeHits = [], commentCounts = {};
for (const f of CODE_FILES) {
  const s = split(f);
  for (const m of matchesOf(s.code)) codeHits.push({ path: f, line: lineOf(s.code, m.at), text: m.text, name: m.name });
  const n = s.comments.reduce((a, c) => a + matchesOf(c).length, 0);
  if (n) commentCounts[f] = n;
}
// file names: the patterns above and the short names a file name may carry (`fileNames`)
const FILE_PATTERNS = (names.fileNames ?? []).map((p) => ({ name: p.name, rx: new RegExp(p.pattern, 'gi') }));
const fileMatchesOf = (f) => matchesOf(f).concat(FILE_PATTERNS.flatMap((p) => { p.rx.lastIndex = 0; return [...f.matchAll(p.rx)].map((m) => ({ text: m[0], at: m.index, name: p.name })); }));
const fileHits = tracked.filter((f) => !OUTSIDE(f) && !FIXTURE(f)).flatMap((f) => fileMatchesOf(f).map((m) => ({ path: f, text: m.text, name: m.name })));

if (process.argv.includes('--counts')) {
  console.log(JSON.stringify(Object.fromEntries(Object.entries(commentCounts).sort(([a], [b]) => a.localeCompare(b))), null, 1));
  console.error(`code matches ${codeHits.length}; file-name matches ${fileHits.length}; files read ${CODE_FILES.length}`);
  for (const h of codeHits) console.error(`code ${h.path}:${h.line} ${h.text}`);
  for (const h of fileHits) console.error(`file ${h.path} ${h.text}`);
  process.exit(0);
}

let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const declared = load('corpus-names-declared.json'), ceilings = load('corpus-names-ceilings.json');
ok(CODE_FILES.length > 100, `the files read: ${CODE_FILES.length} code files of langs/ts`);
// (a) code
const isDeclared = (h) => (declared.code ?? []).some((d) => d.path === h.path && d.text.toLowerCase() === h.text.toLowerCase());
const undeclared = codeHits.filter((h) => !isDeclared(h));
ok(undeclared.length === 0, `code names no project of the corpus but those declared (${undeclared.length}): ${undeclared.slice(0, 30).map((h) => `${h.path}:${h.line} '${h.text}' (${h.name})`).join('; ')}`);
const staleCode = (declared.code ?? []).filter((d) => !codeHits.some((h) => h.path === d.path && h.text.toLowerCase() === d.text.toLowerCase()));
ok(staleCode.length === 0, `every declared code entry still matches (${staleCode.length} stale): ${staleCode.map((d) => `${d.path} '${d.text}'`).join('; ')}`);
ok((declared.code ?? []).concat(declared.files ?? []).every((d) => typeof d.reason === 'string' && d.reason.trim() && !d.reason.includes('\n')), 'every declared entry has one line of reason');
// (b) comments
const over = Object.entries(commentCounts).filter(([f, n]) => n > (ceilings[f] ?? 0));
ok(over.length === 0, `no file's comments name a project more often than its ceiling (${over.length}): ${over.map(([f, n]) => `${f} ${n} > ${ceilings[f] ?? 0}`).join('; ')}`);
const under = Object.entries(ceilings).filter(([f, n]) => (commentCounts[f] ?? 0) < n);
ok(under.length === 0, `every ceiling is the file's count: lower these (${under.length}): ${under.map(([f, n]) => `${f} ${commentCounts[f] ?? 0} < ${n}`).join('; ')}`);
// (c) file names
const fileUndeclared = fileHits.filter((h) => !(declared.files ?? []).some((d) => d.path === h.path));
ok(fileUndeclared.length === 0, `no file name names a project of the corpus but those declared (${fileUndeclared.length}): ${fileUndeclared.map((h) => `${h.path} '${h.text}'`).join('; ')}`);
// the test reads its names from the data file only: its own text names none
ok(matchesOf(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8')).length === 0, 'this test file names no project');
console.log(`corpus-names: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
