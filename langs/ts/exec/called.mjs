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

const sources = new Map(); // absolute file -> its source text, as the loader compiled it (exec/run.mjs compileWithSites)
const tables = new Map();  // absolute file -> { src, byKey: Map(site key -> { calls, reads }) }
export function noteSource(abs, src) { if (sources.get(abs) !== src) { sources.set(abs, src); tables.delete(abs); } }

const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isTypeAssertionExpression?.(e) || ts.isSatisfiesExpression?.(e))) e = e.expression; return e; };
const siteKey = (line, text) => `${line}:${text.slice(0, 200)}`;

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
    return { calls: new Set([...calls].filter((k) => !reads.has(k))), reads };
  };
  const keyOfStatement = (n) => { const pos = n.getStart(sf); return siteKey(sf.getLineAndCharacterOfPosition(pos).line + 1, sf.text.slice(pos, n.end)); };
  const visit = (n) => {
    if (ts.isStatement(n) && !ts.isBlock(n)) byKey.set(keyOfStatement(n), own(n));
    ts.forEachChild(n, visit);
  };
  visit(sf);
  held(sf, (st, key) => { const e = byKey.get(keyOfStatement(st)); if (e) (e.holds ??= new Set()).add(key); });
  return byKey;
}

// (the lead, design/held-answers.md) The answers a function holds on to. A read whose value the function reads a member
// of, with no test of it anywhere in the function, is an object in the world the program was written for:
// `theme.palette.primary` (the member `palette`), `Container.get(X).run()` and `(await api.load()).rows` (the call's
// answer, key `get()`, `load()`), `const { user } = useStore()` (a destructured answer), and through a local that is
// never assigned again, `const t = useTheme(); ...; t.palette` (the key of the local's initializer, at the statement
// that declares it). The untyped menu (fake.mjs answer) gives such a read a dead value on four draws in nine, and the
// function then stops at `Cannot read properties of null` on both sides alike: the world's refusal, never the program's
// (called.mjs's reason for a called member, one step on). A read the function tests anywhere keeps the menu: `x?.k`, a
// condition, `!`, `&&`, `||`, `??`, a comparison, `typeof`, `in`, `instanceof` on the read or on its local: the code
// asks whether it is there, and both answers are its cases.
// Syntax only, per outermost function (a nested function reads the locals of the one around it); the key of a read is
// its member name, or `name()` for a call. `hold(statement, key)` is called for each held read, with the statement that
// makes the read. LEAN_BREAK=held-answers (fake.mjs heldHere): the menu alone
const await0 = (e) => { for (;;) { const x = strip(e); if (x && ts.isAwaitExpression(x)) e = x.expression; else return x; } };
const readKeyOf = (e) => {
  e = await0(e);
  if (!e) return null;
  if (ts.isPropertyAccessExpression(e)) return ts.isIdentifier(e.name) ? e.name.text : null;
  if (ts.isCallExpression(e)) { const c = strip(e.expression); const k = c && (ts.isPropertyAccessExpression(c) ? c.name.text : ts.isIdentifier(c) ? c.text : null); return k ? `${k}()` : null; }
  return null;
};
const TESTS = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword, ts.SyntaxKind.InstanceOfKeyword, ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken]);
function held(sf, hold) {
  const scope = (root) => {
    const tested = new Set(), testedLocals = new Set(), assigned = new Set(); // read keys and local names the function tests; locals assigned after their declaration
    const locals = new Map(); // a local's name -> { key, st }: the read its declaration holds, and that statement
    const derefs = []; // [key | null, local name | null, statement]
    const test = (e) => { e = await0(e); if (!e) return; if (ts.isIdentifier(e)) testedLocals.add(e.text); const k = readKeyOf(e); if (k) tested.add(k); };
    const deref = (e, st) => { e = await0(e); if (!e || !st) return; if (ts.isIdentifier(e)) derefs.push([null, e.text, st]); else { const k = readKeyOf(e); if (k) derefs.push([k, null, st]); } };
    const walk = (n, st) => {
      if (ts.isStatement(n) && !ts.isBlock(n)) st = n;
      if ((ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) && n.expression.kind !== ts.SyntaxKind.SuperKeyword) { if (n.questionDotToken) test(n.expression); else deref(n.expression, st); }
      if (ts.isCallExpression(n) && n.questionDotToken) test(n.expression);
      if (ts.isVariableDeclaration(n) && n.initializer) {
        if (ts.isObjectBindingPattern(n.name)) deref(n.initializer, st);
        else if (ts.isIdentifier(n.name)) { const k = readKeyOf(n.initializer); if (k && st && !locals.has(n.name.text)) locals.set(n.name.text, { key: k, st }); else assigned.add(n.name.text); } // a second declaration of the name (a shadow): not followed
      }
      if (ts.isBinaryExpression(n)) {
        const op = n.operatorToken.kind;
        if (TESTS.has(op)) { test(n.left); test(n.right); }
        if (op >= ts.SyntaxKind.FirstAssignment && op <= ts.SyntaxKind.LastAssignment && ts.isIdentifier(n.left)) assigned.add(n.left.text);
      }
      if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) test(n.operand);
      if (ts.isTypeOfExpression(n)) test(n.expression);
      if (ts.isIfStatement(n) || ts.isWhileStatement(n) || ts.isDoStatement(n)) test(n.expression);
      if (ts.isForStatement(n) && n.condition) test(n.condition);
      if (ts.isConditionalExpression(n)) test(n.condition);
      ts.forEachChild(n, (c) => walk(c, st));
    };
    walk(root, null);
    for (const [k, name, st] of derefs) {
      if (k) { if (!tested.has(k)) hold(st, k); continue; }
      const l = locals.get(name);
      if (l && !assigned.has(name) && !testedLocals.has(name) && !tested.has(l.key)) hold(l.st, l.key);
    }
  };
  const top = (n) => { if (ts.isFunctionLike(n) && n.body) { scope(n); return; } ts.forEachChild(n, top); };
  top(sf);
}
// whether the statement a site names holds on to the answer read under `key` (a member's name, `name()` for a call)
export function holdsKey(site, key) {
  if (!site || typeof site.file !== 'string' || typeof site.text !== 'string') return false;
  const src = sources.get(site.file); if (src === undefined) return false;
  let t = tables.get(site.file);
  if (!t) { try { t = calledTable(src, site.file); } catch { t = new Map(); } tables.set(site.file, t); }
  return !!t.get(siteKey(site.start, site.text))?.holds?.has(key);
}

// whether the statement a site names calls member `name` and reads it nowhere else: false when the site is unknown
export function callsMember(site, name) {
  if (!site || typeof site.file !== 'string' || typeof site.text !== 'string') return false;
  const src = sources.get(site.file); if (src === undefined) return false;
  let t = tables.get(site.file);
  if (!t) { try { t = calledTable(src, site.file); } catch { t = new Map(); } tables.set(site.file, t); }
  return !!t.get(siteKey(site.start, site.text))?.calls.has(name);
}
