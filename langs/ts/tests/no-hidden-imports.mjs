#!/usr/bin/env node
// (lane r3-hidden-imports) No name declared inside a function of exec/*.mjs hides a binding its module imports, unless
// the hiding is listed below with its reason, or it is one of the two kinds shown harmless by the code itself.
// The defect this guards (d4d23765b9): runPair declared `fits = (left) => ...` (a search's share test), which hid
// spec.mjs's imported `fits` (whether a value is one of its declared type) in the whole function; the w9l-typed guard in
// mountSides called the share test on a type spec, got NaN > x, false, and was dead from 356995c629 (7 Nov) to then.
// A hiding is an error unless:
//   1. it hides the default or namespace import of a node: builtin (a `path` parameter that is a fake's place, an `os`
//      rest parameter), and no use of the local in its scope reads a member the builtin exports (`path.join` on a local
//      `path` would be the builtin's API read on a string);
//   2. it is listed in HIDDEN with its reason (file, the enclosing function, the name).
// Either way a local that is not a function and is called in its scope is an error: that call means the import.
//   node langs/ts/tests/no-hidden-imports.mjs           green
//   on 3cb452127a (before d4d23765b9)                   red: run.mjs runPairOnce hides `fits` (spec.mjs)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { ts } from '../common.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.join(here, '..', 'exec'), req = createRequire(import.meta.url);
// file: enclosing function: name -> why the local is meant, not the import
const HIDDEN = {
  'environment.mjs': {
    setupDefines: { walk: "the function's own recursive walk over the define nodes it reads; import-graph's walk is not wanted here" },
    globFiles: { walk: "the `**` pattern's own recursive walk over folders; import-graph's walk is not wanted here" },
    wrapperEnv: { walk: "the function's own recursive walk over the wrapper's nodes; import-graph's walk is not wanted here" },
  },
  'new-test.mjs': {
    stubsOf: { member: "the stubbed member's name, a string (Math.random, Date.now, a global's own name)" },
    reachSearch: { member: "whether the search's own case is a member's, a boolean" },
  },
  'new-unit.mjs': {
    w: { member: "the member name a reach entry reads, a string" },
    '<anon>': { member: "the member a module path names past its specifier, a string" },
  },
  'run.mjs': {
    renderCalls: { render: "the render thunk the caller hands in, called once under the render's calls; fake.mjs render (a value's printed form) is not wanted here" },
  },
};
const fnName = (sf, n) => { for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return p.name?.getText?.(sf) ?? (ts.isVariableDeclaration(p.parent) || ts.isPropertyAssignment(p.parent) ? p.parent.name.getText(sf) : '<anon>'); return '<top>'; };
const scopeOf = (sf, n) => { if (ts.isParameter(n)) return n.parent; if (ts.isFunctionDeclaration(n)) return n.parent; for (let p = n.parent; p; p = p.parent) if (ts.isBlock(p) || ts.isFunctionLike(p) || ts.isSourceFile(p)) return p; return sf; };
const isFunctionLocal = (n) => ts.isFunctionDeclaration(n) || (ts.isVariableDeclaration(n) && !!n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)));
let bad = 0, hidings = 0, byBuiltin = 0, byList = 0; const listedSeen = new Set();
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mjs')).sort()) {
  const sf = ts.createSourceFile(f, fs.readFileSync(path.join(dir, f), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const imported = new Map(); // name -> { from, whole: a default or namespace import }
  for (const st of sf.statements) if (ts.isImportDeclaration(st) && st.importClause) { const c = st.importClause, from = st.moduleSpecifier.text; if (c.name) imported.set(c.name.text, { from, whole: true }); const nb = c.namedBindings; if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) imported.set(e.name.text, { from, whole: false }); else if (nb) imported.set(nb.name.text, { from, whole: true }); }
  const visit = (n, inFn) => {
    if (inFn && (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isFunctionDeclaration(n)) && n.name && ts.isIdentifier(n.name) && imported.has(n.name.text)) {
      hidings++;
      const name = n.name.text, imp = imported.get(name), sc = scopeOf(sf, n), where = `${f}:${sf.getLineAndCharacterOfPosition(n.name.getStart()).line + 1} ${fnName(sf, n)} hides \`${name}\` (${imp.from})`;
      const members = new Set(), called = [];
      const walk = (m) => { if (ts.isIdentifier(m) && m.text === name && m !== n.name) { if (ts.isPropertyAccessExpression(m.parent) && m.parent.expression === m) members.add(m.parent.name.text); if (ts.isCallExpression(m.parent) && m.parent.expression === m) called.push(m); } ts.forEachChild(m, walk); };
      walk(sc);
      if (called.length && !ts.isParameter(n) && !isFunctionLocal(n)) { bad++; console.log(`FAIL ${where}: the local is no function, yet it is called in its scope (the import is meant)`); }
      else if (imp.whole && imp.from.startsWith('node:')) {
        const api = new Set(Object.keys(req(imp.from))), read = [...members].filter((x) => api.has(x));
        if (read.length) { bad++; console.log(`FAIL ${where}: its scope reads ${read.join(', ')}, the builtin's own API, on the local`); } else byBuiltin++;
      } else {
        const why = HIDDEN[f]?.[fnName(sf, n)]?.[name];
        if (why) { byList++; listedSeen.add(`${f}|${fnName(sf, n)}|${name}`); } else { bad++; console.log(`FAIL ${where}: not listed; rename the local (the model: run.mjs shareFits) or list it with its reason`); }
      }
    }
    ts.forEachChild(n, (c) => visit(c, inFn || ts.isFunctionLike(n)));
  };
  visit(sf, false);
}
for (const [f, fns] of Object.entries(HIDDEN)) for (const [fn, names] of Object.entries(fns)) for (const nm of Object.keys(names)) if (!listedSeen.has(`${f}|${fn}|${nm}`)) { bad++; console.log(`FAIL listed but not found: ${f} ${fn} \`${nm}\` (remove the entry)`); }
console.log(`no-hidden-imports: ${hidings} hidings (${byBuiltin} builtin names read only as the local, ${byList} listed), ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
