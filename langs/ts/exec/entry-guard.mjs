// (lane w9dl, design/w9dl-entry-guard.md) a run-as-main guard read as the repository's test runner reads it.
//
// A module may be both a library (its exported functions) and a program (run as the process's entry): it ends with
// `if (require.main === module) main();`, `if (import.meta.main) ...`, `if (process.argv[1] && fileURLToPath(import.meta
// .url) === realpathSync(process.argv[1])) await main();`. Under the repository's runner (vitest, jest, mocha, node:test
// import the module) the process's entry is the runner, never the module: the guard is false and the guarded statement
// never runs. Lean's sandbox models `process` as the world's, so before this rule the guard asked the world at load
// (`get module:process.argv`) and every unit of the file was refused on its load.
//
// When the unit's environment states a runner (exec/environment.mjs environmentOf: `runner` not null), every expression
// of a loaded module that compares the process's entry with the module's own identity is its value under the runner
// (`false` for an equality, `true` for an inequality), rewritten in the source text before the loader compiles it
// (exec/new-unit.mjs loadCandidate, exec/run.mjs loadInner), each character of the expression replaced and every line
// break kept, so every position and line of the file stands (the probes' tables, the statement marks). With no runner
// stated nothing changes: the program may really be the process's entry.
//
// The shapes, a closed syntactic list (SHAPES): each a comparison of the process's entry (`process.argv[1]`,
// `require.main`, `import.meta.main`, `module.parent`) with the module's own identity (`module`, `import.meta.url`,
// `import.meta.filename`, `import.meta.path`, `__filename`, `module.filename`, a literal naming the file's own base
// name), never a repository's name:
//   require-main    `require.main === module`, `module == require.main` (`!==`: true)
//   module-parent   `!module.parent` (a module some other module required has a parent; the runner requires it)
//   import-meta     `import.meta.main` (Deno, Bun: true only for the entry module)
//   argv-self       `process.argv[1]` on one side, the module's identity on the other, each side through calls,
//                   member reads and templates of nothing else (`realpathSync(process.argv[1])`, `path.resolve(...)`,
//                   `pathToFileURL(process.argv[1]).href`, `fileURLToPath(import.meta.url)`, `` `file://${...}` ``)
//   argv-self-call  the same two sides joined by a string test, `a.endsWith(b)`, `a.includes(b)`, `a.startsWith(b)`
//   argv-flag       `process.argv.includes('<literal>')` as the whole condition of a top-level `if`: the program's flag,
//                   which the runner's argv does not hold
// A guard joined by `&&` to reads of the same roots only (`process.argv[1] && <argv-self>`, `typeof require !==
// 'undefined' && require.main === module`) is rewritten whole, so the guard reads nothing of the world at load; joined
// to anything else, only the shape is rewritten and `&&` / `||` evaluate the rest as the runner would.
// LEAN_BREAK=w9dl-entry-guard: no rewrite, as before.
import path from 'node:path';
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';

const EQ = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken]);
const NE = new Set([ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
const STRING_TESTS = new Set(['endsWith', 'includes', 'startsWith']);
const strip = (n) => { while (n && (ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n) || ts.isAsExpression(n) || (ts.isSatisfiesExpression?.(n) ?? false) || ts.isTypeAssertionExpression?.(n))) n = n.expression; return n; };
const isIdent = (n, name) => !!n && ts.isIdentifier(n) && n.text === name;
const isMember = (n, owner, name) => !!n && ts.isPropertyAccessExpression(n) && n.name.text === name && (typeof owner === 'function' ? owner(n.expression) : isIdent(n.expression, owner));
const isImportMeta = (n) => !!n && ts.isMetaProperty(n) && n.keywordToken === ts.SyntaxKind.ImportKeyword && n.name.text === 'meta';
const isArgv = (n) => isMember(strip(n), 'process', 'argv');
// the roots a side of a comparison reads: the process's entry, or the module's own identity
function rootOf(n) {
  n = strip(n);
  if (ts.isElementAccessExpression(n) && isArgv(n.expression) && ts.isNumericLiteral(strip(n.argumentExpression)) && strip(n.argumentExpression).text === '1') return 'entry';
  if (isMember(n, 'require', 'main')) return 'entry';
  if (isMember(n, isImportMeta, 'url') || isMember(n, isImportMeta, 'filename') || isMember(n, isImportMeta, 'path')) return 'self';
  if (isIdent(n, '__filename') || isMember(n, 'module', 'filename')) return 'self';
  return null;
}
// the roots of a side: every leaf an entry or self root, joined by calls, member reads, templates and string literals
// (a callee's own name is never a root); null when the side reads anything else
function sideRoots(n, file) {
  const roots = new Set();
  let other = false;
  const walk = (x) => {
    if (other) return;
    x = strip(x);
    const r = rootOf(x);
    if (r) { roots.add(r); return; }
    if (ts.isStringLiteralLike(x)) { if (file && ownName(x.text, file)) roots.add('self'); return; }
    if (ts.isCallExpression(x)) { calleeOk(x.expression); x.arguments.forEach(walk); return; }
    if (ts.isPropertyAccessExpression(x)) { walk(x.expression); return; }
    if (ts.isTemplateExpression(x)) { x.templateSpans.forEach((s) => walk(s.expression)); return; }
    other = true;
  };
  // `realpathSync(...)`, `path.resolve(...)`, `fs.realpathSync.native(...)`: a callee named by identifiers, or a member of a side
  const calleeOk = (c) => { c = strip(c); if (ts.isIdentifier(c)) return; if (ts.isPropertyAccessExpression(c)) { const o = strip(c.expression); if (ts.isIdentifier(o) || ts.isPropertyAccessExpression(o) && ts.isIdentifier(strip(o.expression))) { if (rootOf(o)) roots.add(rootOf(o)); return; } walk(o); return; } other = true; };
  walk(n);
  return other || !roots.size ? null : roots;
}
// a literal naming the file itself: its base name, with or without its extension (`'sink.mjs'`, `'/sink'`)
function ownName(text, file) {
  const base = path.basename(file), stem = base.replace(/\.[^.]+$/, '');
  const t = text.replace(/\\/g, '/');
  return t.length > 0 && (t === base || t === stem || t.endsWith('/' + base) || t.endsWith('/' + stem));
}
const oneRoot = (s, r) => !!s && s.size === 1 && s.has(r);
// the shape an expression is and its value under the runner, or null
export function shapeOf(n, file, { topIf = false } = {}) {
  n = strip(n);
  if (ts.isBinaryExpression(n) && (EQ.has(n.operatorToken.kind) || NE.has(n.operatorToken.kind))) {
    const value = EQ.has(n.operatorToken.kind) ? 'false' : 'true';
    const l = strip(n.left), r = strip(n.right);
    if ((isMember(l, 'require', 'main') && isIdent(r, 'module')) || (isMember(r, 'require', 'main') && isIdent(l, 'module'))) return { shape: 'require-main', value };
    const a = sideRoots(l, file), b = sideRoots(r, file);
    if ((oneRoot(a, 'entry') && oneRoot(b, 'self')) || (oneRoot(a, 'self') && oneRoot(b, 'entry'))) return { shape: 'argv-self', value };
    return null;
  }
  if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken && isMember(strip(n.operand), 'module', 'parent')) return { shape: 'module-parent', value: 'false' };
  if (isMember(n, isImportMeta, 'main')) return { shape: 'import-meta', value: 'false' };
  if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(strip(n.expression)) && n.arguments.length === 1) {
    const callee = strip(n.expression), method = callee.name.text;
    if (STRING_TESTS.has(method)) {
      const a = sideRoots(callee.expression, file), b = sideRoots(n.arguments[0], file);
      if ((oneRoot(a, 'entry') && oneRoot(b, 'self')) || (oneRoot(a, 'self') && oneRoot(b, 'entry'))) return { shape: 'argv-self-call', value: 'false' };
    }
    if (topIf && method === 'includes' && isArgv(callee.expression) && ts.isStringLiteralLike(strip(n.arguments[0]))) return { shape: 'argv-flag', value: 'false' };
  }
  return null;
}
// a read of the guard's own roots alone (`process.argv[1]`, `require.main`, `typeof require !== 'undefined'`): it asks
// nothing a rewritten guard needs, so a `&&` chain of such reads and a false shape is false whole
function rootRead(n, file) {
  n = strip(n);
  if (sideRoots(n, file)) return true;
  if (ts.isTypeOfExpression(n)) return ['require', 'module', 'process'].some((x) => isIdent(strip(n.expression), x));
  if (ts.isBinaryExpression(n) && (EQ.has(n.operatorToken.kind) || NE.has(n.operatorToken.kind))) return [n.left, n.right].every((s) => rootRead(s, file) || ts.isStringLiteralLike(strip(s)) || strip(s).kind === ts.SyntaxKind.UndefinedKeyword || isIdent(strip(s), 'undefined') || strip(s).kind === ts.SyntaxKind.NullKeyword);
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.GreaterThanToken && ts.isPropertyAccessExpression(strip(n.left)) && strip(n.left).name.text === 'length' && isArgv(strip(n.left).expression)) return true; // `process.argv.length > 1`
  return false;
}
const andOperands = (n) => { n = strip(n); return ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? [...andOperands(n.left), ...andOperands(n.right)] : [n]; };

// the guards of a module's source: [{ start, end, value, shape, line, text }], outermost first, none overlapping
export function entryGuards(src, file) {
  const kind = /\.tsx$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?ts$/.test(file) ? ts.ScriptKind.TS : /\.jsx$/.test(file) ? ts.ScriptKind.JSX : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
  const out = [];
  const add = (node, value, shape) => out.push({ start: node.getStart(sf), end: node.getEnd(), value, shape, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text: node.getText(sf).replace(/\s+/g, ' ').slice(0, 160) });
  const topIfs = new Set(sf.statements.filter(ts.isIfStatement).map((s) => s.expression));
  const visit = (n) => {
    if (ts.isExpression(n) || ts.isMetaProperty(n)) {
      const topIf = topIfs.has(n);
      // a `&&` chain holding a false shape and reads of its roots alone: false whole
      const ops = andOperands(n);
      if (ops.length > 1 && ts.isBinaryExpression(strip(n))) {
        const shapes = ops.map((o) => shapeOf(o, file, { topIf }));
        if (shapes.some((s) => s?.value === 'false') && ops.every((o, i) => shapes[i] || rootRead(o, file))) { add(n, 'false', shapes.find((s) => s?.value === 'false').shape); return; }
      }
      const s = shapeOf(n, file, { topIf });
      if (s) { add(n, s.value, s.shape); return; }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
// the source with each guard replaced by its value, every other character of the guard a space and every line break
// kept (positions and lines stand)
export function rewriteGuards(src, guards) {
  let out = '', at = 0;
  for (const g of guards) {
    const span = src.slice(g.start, g.end);
    out += src.slice(at, g.start) + g.value + span.slice(g.value.length).replace(/[^\r\n]/g, ' ');
    at = g.end;
  }
  return out + src.slice(at);
}

const memo = new Map(); // file -> { src, out }: the loader reads a file once per draw
// the source a loader compiles: as the runner the environment states reads it (`reading.runner`), or as given. The guards
// rewritten are noted on the environment's record (`did.entryGuards`: file -> [{ line, text, shape }]; environmentRow)
// when the file is the repository's (`did` given)
export function asRunnerReads(src, file, reading, did) {
  if (!reading?.runner || broken('w9dl-entry-guard') || !/\b(?:argv|main|parent)\b/.test(src)) return src;
  let m = memo.get(file);
  if (!m || m.src !== src) {
    let guards = [];
    try { guards = entryGuards(src, file); } catch { guards = []; }
    m = { src, out: guards.length ? rewriteGuards(src, guards) : src, guards: guards.map(({ line, text, shape }) => ({ line, text, shape })) };
    memo.set(file, m);
  }
  noteGuards(file, reading, did);
  return m.out;
}
// the guards of a file the loader compiled before (its compile cache) noted on this load's record
export function noteGuards(file, reading, did) {
  const m = memo.get(file);
  if (!reading?.runner || broken('w9dl-entry-guard') || !m?.guards.length || !did) return; // `did` null: a text of lean's own (a mutant, a proposed test), rewritten but never named
  (did.entryGuards ??= new Map()).set(file, m.guards);
  runNoted.set(file, m.guards);
}
// every guard a run's loads rewrote (a unit's draws, its test's load), whichever load the run's record is read from
// (exec/new-unit.mjs runNew: the record names the last load's environment, which a test file that failed to link
// never took past its own module)
const runNoted = new Map();
export const notedGuards = () => new Map(runNoted);
export const resetNoted = () => runNoted.clear();
