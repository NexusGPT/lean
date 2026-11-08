// Fixture inputs (lane hs-fixture-inputs, design/hs-fixture-inputs.md): the literal values a package's own tests and fixture
// files hold, as draw options. Lean drew a value from its declared type, the unit's own literals and the type's boundaries
// alone; a gate that needs a real session, a parseable config, a command with its arguments or a record of a given state
// holds a value only a test or a fixture states. Before the draw, the module's package is read (no run, no type checker):
//   test files     the files whose imports reach the module (observed.mjs findTests, as the runners' `related` rules follow
//                  them), parsed with TypeScript's parser alone; every object literal is a record of its literal
//                  properties, every call whose callee is the unit's name is a call template (its literal arguments)
//   fixture files  the JSON files under a fixture folder (`fixtures`, `__fixtures__`, `fixture`, `testdata`, `test-data`)
//                  in the module's folder or a test file's folder or above them in the package; every object a file holds
//                  is a record
// A literal is a string, a number, a boolean, null, an object or array literal of literals, `JSON.stringify(<literal>)`
// (the text it writes) and a template without substitutions; anything else (a name, a call, a function) is a hole: its key
// is kept, its value is the draw's. The harvest is a function of the files (file order, then text order), bounded per
// kind (MAX_RECORDS, MAX_CALLS, FIELD_VALUES per field name); gen.mjs takes a harvested value as one option of a leaf
// beside its declared draw, on a stream of its own, so every other value of an input is the one drawn before.
// Nothing here names a repository, a package, a file or a unit: the shape read is a literal in a test or fixture file of
// the same package, matched to the draw by field names and the unit's name. LEAN_BREAK=hs-fixture-inputs: no harvest
import fs from 'node:fs';
import path from 'node:path';
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';
import { findTests, optionsFor } from './observed.mjs';

export const MAX_TEST_FILES = 12, MAX_FIXTURE_FILES = 40, MAX_FILE_BYTES = 262144, MAX_RECORDS = 400, MAX_CALLS = 12, FILE_CALLS = 64, FIELD_VALUES = 8, MAX_DEPTH = 6;
const FIXTURE_DIRS = new Set(['fixtures', '__fixtures__', 'fixture', 'testdata', 'test-data']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.lean', '.lean-run']);
// a hole: a value the test computes (a name, a call, a function); its key stays, the draw gives its value
export const HOLE = Object.freeze({ $hole: true });
export const isHole = (v) => v === HOLE;

// the literal value of an expression, HOLE when it is not one (depth-bounded)
function literalOf(n, d = 0) {
  if (!n || d > MAX_DEPTH) return HOLE;
  while (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression?.(n) || ts.isNonNullExpression(n) || ts.isTypeAssertionExpression?.(n)) n = n.expression;
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  if (ts.isNumericLiteral(n)) return Number(n.text);
  if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(n.operand)) return -Number(n.operand.text);
  if (n.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (n.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (n.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(n)) { const xs = []; for (const e of n.elements) { if (ts.isSpreadElement(e)) return HOLE; const v = literalOf(e, d + 1); if (isHole(v)) return HOLE; xs.push(v); } return xs; }
  if (ts.isObjectLiteralExpression(n)) { const o = objectOf(n, d); return o.holes.length || o.spread ? HOLE : o.value; }
  // JSON.stringify(<literal>): the text it writes
  if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'JSON' && n.expression.name.text === 'stringify' && n.arguments.length === 1) { const v = literalOf(n.arguments[0], d + 1); if (!isHole(v)) { try { return JSON.stringify(v); } catch { return HOLE; } } }
  return HOLE;
}
const keyText = (name) => (ts.isIdentifier(name) || ts.isPrivateIdentifier(name) ? name.text : ts.isStringLiteral(name) || ts.isNumericLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name) ? name.text : null);
// an object literal: its literal properties (value), the keys whose value is not a literal (holes), whether it spreads
function objectOf(n, d = 0) {
  const value = {}, holes = []; let spread = false;
  for (const p of n.properties) {
    if (ts.isSpreadAssignment(p)) { spread = true; continue; }
    const k = p.name ? keyText(p.name) : null; if (k === null || k === '__proto__') continue;
    if (ts.isPropertyAssignment(p)) { const v = literalOf(p.initializer, d + 1); if (isHole(v)) holes.push(k); else value[k] = v; }
    else holes.push(k); // a shorthand, a method, an accessor: computed by the test
  }
  return { value, holes, spread };
}
// a call argument's form: a literal; an object literal with literal and hole keys ({ $object, $holes }); else HOLE
function argOf(n) {
  let e = n; while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression?.(e))) e = e.expression;
  if (e && ts.isObjectLiteralExpression(e)) { const o = objectOf(e); if (!o.holes.length && !o.spread) return o.value; return { $object: o.value, $holes: o.holes }; }
  return literalOf(n);
}

const fieldsOf = new WeakMap();
// the harvest of one module's package for one unit: { records: [{ keys, value, holes, from }], fields: { name: [v] },
// calls: [{ args: [arg form], from, file }], files: { tests, fixtures } }, or null when nothing is read
export function harvest(modules, unit, { project = true } = {}) {
  if (broken('hs-fixture-inputs')) return null;
  // a temporary sibling pr.mjs reads a version from (`.lean_head_<pid>_<name>`, `.lean_base_<pid>_<name>`) stands for the
  // file of the repository's own name, the one the tests import
  const named = modules.filter(Boolean).flatMap((f) => { const r = path.resolve(f), b = path.basename(r).replace(/^\.lean_(?:head|base)_\d+_/, ''); return b !== path.basename(r) ? [r, path.join(path.dirname(r), b)] : [r]; });
  const abs = [...new Set(named.filter((f) => fs.existsSync(f)))];
  if (!abs.length) return null;
  let tests = [];
  // the test files are lane w9cz's (observed.mjs findTests): LEAN_BREAK=w9cz-observed finds none, so none is read here either
  if (!broken('w9cz-observed')) try { tests = findTests({ targets: abs, options: optionsFor(abs[0], project) }).tests.map((t) => t.file).slice(0, MAX_TEST_FILES); } catch { tests = []; }
  const segs = String(unit).split('.'), last = segs.at(-1), callee = last === 'constructor' ? segs.at(-2) : last; // the name a test calls the unit by
  const records = [], fields = new Map(), byFile = [], seenRec = new Set(), seenCall = new Set();
  const addField = (k, v) => { if (v === null || typeof v === 'object') return; const xs = fields.get(k) ?? (fields.set(k, []), fields.get(k)); if (xs.length < FIELD_VALUES && !xs.includes(v)) xs.push(v); };
  const addRecord = (value, holes, from) => {
    const keys = [...Object.keys(value), ...holes]; if (!Object.keys(value).length || records.length >= MAX_RECORDS) return;
    const sig = JSON.stringify([value, holes]); if (seenRec.has(sig)) return; seenRec.add(sig);
    records.push({ keys, value, holes, from });
    for (const [k, v] of Object.entries(value)) addField(k, v);
  };
  for (const file of tests) {
    let text; try { const st = fs.statSync(file); if (st.size > MAX_FILE_BYTES) continue; text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, /\.[cm]?tsx$|\.jsx$/.test(file) ? ts.ScriptKind.TSX : undefined);
    const rel = path.basename(file), mine = []; byFile.push(mine);
    const walk = (n) => {
      if (ts.isObjectLiteralExpression(n)) { const o = objectOf(n); addRecord(o.value, o.holes, rel); }
      if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && mine.length < FILE_CALLS) {
        const c = n.expression; const name = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : null;
        if (name === callee && (last !== 'constructor') === ts.isCallExpression(n)) { const args = (n.arguments ?? []).map(argOf); const sig = JSON.stringify(args); if (args.length && !args.every(isHole) && !seenCall.has(sig)) { seenCall.add(sig); mine.push({ args, from: rel, file }); } }
      }
      ts.forEachChild(n, walk);
    };
    walk(sf);
  }
  // fixture files: JSON under a fixture folder of the module's folder, a test file's folder or a folder above them in the package
  const fixtures = [];
  // the package folder: the nearest folder holding a package.json above the module, else the module's own folder (a
  // folder above the package is another package's or the repository's)
  const pkg = (() => { let d = path.dirname(abs[0]); for (let i = 0; i < 12; i++) { if (fs.existsSync(path.join(d, 'package.json'))) return d; const up = path.dirname(d); if (up === d) break; d = up; } return path.dirname(abs[0]); })();
  const inside = (d) => d === pkg || d.startsWith(pkg + path.sep);
  const near = new Set(); for (const f of [...abs, ...tests]) { let d = path.dirname(f); for (let i = 0; i < 4 && inside(d); i++) { near.add(d); if (d === pkg) break; d = path.dirname(d); } }
  for (const d of [...near].sort()) {
    let entries; try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) if (e.isDirectory() && FIXTURE_DIRS.has(e.name)) {
      const todo = [path.join(d, e.name)];
      while (todo.length && fixtures.length < MAX_FIXTURE_FILES) {
        const cur = todo.shift(); let xs; try { xs = fs.readdirSync(cur, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)); } catch { continue; }
        for (const x of xs) { const p = path.join(cur, x.name); if (x.isDirectory() && !SKIP.has(x.name)) todo.push(p); else if (x.isFile() && x.name.endsWith('.json') && !fixtures.includes(p) && fixtures.length < MAX_FIXTURE_FILES) fixtures.push(p); }
      }
    }
  }
  for (const file of fixtures) {
    let data; try { if (fs.statSync(file).size > MAX_FILE_BYTES) continue; data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
    const rel = path.basename(file);
    const visit = (v, d) => { if (!v || typeof v !== 'object' || d > MAX_DEPTH) return; if (Array.isArray(v)) { v.forEach((x) => visit(x, d + 1)); return; } addRecord(v, [], rel); for (const x of Object.values(v)) visit(x, d + 1); };
    visit(data, 0);
  }
  // the calls in turn across the files (the nearest importers first, findTests's order), so every file's first call comes
  // before any file's second (at most FILE_CALLS of a file); templateInputs picks the inputs among them
  const calls = []; for (let r = 0; byFile.some((xs) => xs.length > r); r++) for (const xs of byFile) if (xs[r]) calls.push(xs[r]);
  if (!records.length && !calls.length) return null;
  return { records, fields: Object.fromEntries(fields), calls, files: { tests: tests.length, fixtures: fixtures.length } };
}

// the primitive literals of the conditions that enclose a changed line of the unit (an if's or a loop's condition, a
// conditional's, a case's label): the branch the change sits in. `lines` holds 1-based lines of `file`
export function guardLiterals(file, unit, lines) {
  const out = new Set(); if (!lines || !lines.size) return out;
  let sf; try { sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); } catch { return out; }
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const holds = (n) => { const a = lineOf(n.getStart(sf)), b = lineOf(n.getEnd()); for (const l of lines) if (l >= a && l <= b) return true; return false; };
  const lits = (e) => { const w = (n) => { const v = ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : ts.isNumericLiteral(n) ? Number(n.text) : undefined; if (v !== undefined) out.add(v); ts.forEachChild(n, w); }; w(e); };
  const walk = (n) => {
    if (!holds(n)) return;
    if (ts.isIfStatement(n) && (holds(n.thenStatement) || (n.elseStatement && holds(n.elseStatement)))) lits(n.expression);
    else if ((ts.isWhileStatement(n) || ts.isDoStatement(n)) && holds(n.statement)) lits(n.expression);
    else if (ts.isConditionalExpression(n) && (holds(n.whenTrue) || holds(n.whenFalse))) lits(n.condition);
    else if (ts.isCaseClause(n) && n.statements.some(holds)) lits(n.expression);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return out;
}
// the template inputs of a pair (run.mjs): at most `max` calls, the calls holding a literal argument of a condition that
// encloses a changed line first (guardLiterals), then the rest, each in harvest order; a call whose literal arguments are
// those of a call already taken (its computed parts aside) is taken after every new one
export function templateInputs(fx, guard, max = MAX_CALLS) {
  if (!fx?.calls?.length || max <= 0) return [];
  const prims = (c) => JSON.stringify(c.args.map((a) => (a === null || typeof a !== 'object' ? a : null)));
  const hits = (c) => c.args.some((a) => (a === null || typeof a !== 'object') && guard.has(a));
  const out = [], seen = new Set(), later = [];
  for (const c of [...fx.calls.filter(hits), ...fx.calls.filter((c) => !hits(c))]) { const k = prims(c); if (seen.has(k)) later.push(c); else { seen.add(k); out.push(c); } }
  return [...out, ...later].slice(0, max);
}
// a spec with its harvest: `fixtures` (not enumerable, so a spec's serialised form, records and caches are unchanged), the
// harvest read once per process for one module set and unit
const harvested = new Map();
export function attachFixtures(spec, modules, unit, opts = {}) {
  if (!spec || broken('hs-fixture-inputs')) return spec;
  const key = JSON.stringify([modules.filter(Boolean).map((f) => path.resolve(f)), unit, opts.project ?? true]);
  if (!harvested.has(key)) { let fx = null; try { fx = harvest(modules, unit, opts); } catch { fx = null; } harvested.set(key, fx); }
  const fx = harvested.get(key);
  if (fx) Object.defineProperty(spec, 'fixtures', { value: fx, enumerable: false, configurable: true });
  return spec;
}
// the harvested records a record spec's fields name: every key of the record is a field of the spec, and they share at
// least two fields (one when the spec has one); cached per spec object
export function recordsFor(fx, spec) {
  if (!fx || !spec?.fields) return [];
  let byFx = fieldsOf.get(spec); if (byFx && byFx.fx === fx) return byFx.list;
  const names = Object.keys(spec.fields), need = Math.min(2, names.length);
  const list = need ? fx.records.filter((r) => r.keys.every((k) => Object.hasOwn(spec.fields, k)) && Object.keys(r.value).length >= need) : [];
  fieldsOf.set(spec, { fx, list });
  return list;
}
