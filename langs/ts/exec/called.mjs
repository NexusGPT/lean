// The members a statement calls (design/w9bd-early-exit.md, fake-callable-member). A statement such as
// `const v = config.get("path")` or `await this.client.restart()` reads a member of a value and calls it: in the world the
// program was written for that member is a function (its declared type says so when lean can read it; exec/fake.mjs
// typed answers keep to the type). An untyped member the world answers (fake.mjs Environment.answer) is drawn from the
// varied menu (a handle, null, an empty list, '', 0, false, ...), and a dead value there makes the call throw
// `x is not a function` on the world's account, not the program's. So while a statement runs, a member it calls, and
// nowhere reads as a value (a truth test, `typeof`, an argument, a further member: `if (o.m) o.m()` keeps the menu,
// the guard asks whether it is there), is answered a handle, callable, its call answered as every world call is.
//
// Syntax only, per statement: the call expressions of the statement's own expressions (a nested statement has its own
// site; a concise arrow body belongs to the statement it is written in, as it runs under that statement's mark), a call
// `a.m(...)`, `a?.m(...)`, `a.m<T>(...)`; an optional call `a.m?.(...)` asks whether `m` is there and is no such call. The
// key of a statement is the one exec/patch.mjs statementMarks gives its site: the start line and the text from its start.
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';

const sources = new Map(); // absolute file -> its source text, as the loader compiled it (exec/run.mjs compileWithSites)
const tables = new Map();  // absolute file -> { src, byKey: Map(site key -> { calls, reads }) }
// (lane m-hard-ask) the program files' texts as loaded, read-only (exec/bridge.mjs programWrites)
export const programSources = () => sources;
// (lane m-hard-survivors, design/thrown-record.md) the compiled text of a file, and the modules the loader took from the
// test configuration's aliases (specifier -> the file it loaded, relative to the root): the behaviour record names a
// stand-in that lacks what the unit calls
export const compiledSource = (abs) => sources.get(abs);
export const testStandIns = new Map();
export function noteSource(abs, src) { if (sources.get(abs) !== src) { sources.set(abs, src); tables.delete(abs); } }

const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isTypeAssertionExpression?.(e) || ts.isSatisfiesExpression?.(e))) e = e.expression; return e; };
const siteKey = (line, text) => `${line}:${text.slice(0, 200)}`;

// whether, in the outermost function holding `st`, a method is called on an identifier of text `name`
function methodCalledOn(name, st) {
  let f = null; for (let p = st.parent; p; p = p.parent) if (ts.isFunctionLike(p) && p.body) f = p;
  if (!f) return false;
  let hit = false;
  const walk = (n) => { if (hit) return; if (ts.isCallExpression(n)) { const c = strip(n.expression); if (c && ts.isPropertyAccessExpression(c)) { const r = strip(c.expression); if (r && ts.isIdentifier(r) && r.text === name) { hit = true; return; } } } ts.forEachChild(n, walk); };
  walk(f.body);
  return hit;
}
export function calledTable(src, fileName) {
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, /x$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const byKey = new Map();
  const own = (st) => { // the member names the statement's own expressions call, and those it reads otherwise
    const calls = new Set(), reads = new Set();
    const walk = (n) => {
      if (n !== st && ts.isStatement(n) && !ts.isBlock(n)) return; // a nested statement: its own site
      if (n !== st && ts.isBlock(n)) return; // a block's statements are nested statements
      if (ts.isPropertyAccessExpression(n)) {
        let up = n.parent; while (up && (ts.isParenthesizedExpression(up) || ts.isNonNullExpression(up) || ts.isAsExpression(up))) up = up.parent;
        const callee = up && ts.isCallExpression(up) && strip(up.expression) === n;
        if (callee && !up.questionDotToken) calls.add(n.name.text);
        else if (!(up && ts.isBinaryExpression(up) && up.left === n && up.operatorToken.kind === ts.SyntaxKind.EqualsToken)) reads.add(n.name.text); // an assignment target is no read
      }
      ts.forEachChild(n, walk);
    };
    ts.forEachChild(st, walk);
    // (design/bound-receivers.md) a `const`/`let` bound once to a call's result (`const l = m?.get(k)`, `await` allowed)
    // whose name a method is called on (`l.undo(...)`, `l?.undo(...)`) anywhere in the outermost function that holds
    // the statement, by the name's text (through an object it is carried in and a destructured parameter of the same
    // name in a nested callback): the called member's name (`get`) is kept as `bound`
    const bound = new Set();
    if (ts.isVariableStatement(st) && !broken('bound-receivers')) for (const d of st.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || !d.initializer) continue;
      let e = strip(d.initializer); if (e && ts.isAwaitExpression(e)) e = strip(e.expression);
      if (!e || !ts.isCallExpression(e)) continue;
      const callee = strip(e.expression); if (!callee || !ts.isPropertyAccessExpression(callee)) continue;
      if (methodCalledOn(d.name.text, st)) bound.add(callee.name.text);
    }
    return { calls: new Set([...calls].filter((k) => !reads.has(k))), reads, bound };
  };
  const keyOfStatement = (n) => { const pos = n.getStart(sf); return siteKey(sf.getLineAndCharacterOfPosition(pos).line + 1, sf.text.slice(pos, n.end)); };
  const visit = (n) => {
    if (ts.isStatement(n) && !ts.isBlock(n)) byKey.set(keyOfStatement(n), own(n));
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return byKey;
}

// (design/bound-receivers.md) whether the statement a site names binds the result of a call of member `name` to a
// name a method is later called on (calledTable `bound`): false when the site is unknown
export function boundForMethods(site, name) {
  if (!site || typeof site.file !== 'string' || typeof site.text !== 'string') return false;
  const src = sources.get(site.file); if (src === undefined) return false;
  let t = tables.get(site.file);
  if (!t) { try { t = calledTable(src, site.file); } catch { t = new Map(); } tables.set(site.file, t); }
  return !!t.get(siteKey(site.start, site.text))?.bound?.has(name);
}
// whether the statement a site names calls member `name` and reads it nowhere else: false when the site is unknown
export function callsMember(site, name) {
  if (!site || typeof site.file !== 'string' || typeof site.text !== 'string') return false;
  const src = sources.get(site.file); if (src === undefined) return false;
  let t = tables.get(site.file);
  if (!t) { try { t = calledTable(src, site.file); } catch { t = new Map(); } tables.set(site.file, t); }
  return !!t.get(siteKey(site.start, site.text))?.calls.has(name);
}
