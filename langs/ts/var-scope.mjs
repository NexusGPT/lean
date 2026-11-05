// `var` read with its own scope (lane w9cn, design/w9cn-var-in-subset.md): a lowering of the text the lint and the
// translator read, applied first by common.mjs normaliseApplyCalls. Lane B runs the file as written, so only the
// readings of lane A and the lint see it.
//
// A `var` binds its name once for its whole function, or for the module at top level. It is hoisted: the name holds
// undefined until a declaration's initializer runs. Every other `var` of that name in the function assigns the same
// binding, and a `var` in a loop body is one binding for every turn, which closures made in the loop share. For each
// function scope (and the module), per declaration list:
//   - plain: `var` becomes `let`, three letters for three, so no position moves. A list is plain when every name it
//     binds has this one declaration, every use comes after the list and inside the block or case clause that holds
//     it (inside the loop, for a loop header), no hoisted function declaration reads it, and, when the list is in a
//     loop or is a loop's header, no closure reads it and every declarator has an initializer. `let` then binds the
//     same value at every read.
//   - hoisted: otherwise every name of the list becomes one `let` at the top of its scope: right after the body's `{`
//     (after a directive prologue), or before the module's first statement. The `let` carries the declared type: the
//     annotation in TypeScript, the JSDoc @type in JavaScript. A name a parameter or function declaration already binds
//     gets no `let`. Each declaration becomes an assignment of its initializer: `var` is blanked, a declarator without
//     an initializer is blanked, the commas between declarators become `;` in a statement list, an object pattern is
//     wrapped in parentheses, a type annotation is blanked. A loop header `for (var i = 0; ...)` becomes
//     `for (    i = 0; ...)`, and `for (var k of xs)` becomes `for (    k of xs)`.
// Line breaks are kept: the inserted text has none, and a blanked span keeps its newlines. A hoisted binding is
// declared on the line of its scope's `{` (or before the module's first statement) and assigned on its own lines, so
// the reach probes and the statement list keep the lines as written. Positions after an insertion move, which is why
// the lowering hands back toOriginal (an offset in the lowered text to the written one) for the readers that quote
// the written text (lint.mjs ownText) or match ranges against it (common.mjs callbackUnits).
// What stays `var`, so the lint still refuses it: a `var` in a namespace block, a `var` with a declarator the forms
// above do not cover (destructuring with a default inside a for-in/of header). LEAN_BREAK=var-scope turns every `var`
// into `let` where it stands, with no hoisting (tests/break.mjs).
import { broken } from './break.mjs';

export function lowerVarScopes(ts, sf, checker, options = {}) {
  if (!/\bvar\b/.test(sf.text)) return null;
  const K = ts.SyntaxKind;
  const isVarList = (l) => !!l && ts.isVariableDeclarationList(l) && !(l.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const | ts.NodeFlags.Using | ts.NodeFlags.AwaitUsing));
  const LOOP = (n) => ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n) || ts.isWhileStatement(n) || ts.isDoStatement(n);
  const isScope = (n) => ts.isSourceFile(n) || ts.isClassStaticBlockDeclaration(n) || (ts.isFunctionLike(n) && !!n.body && ts.isBlock(n.body));
  const scopeOf = (n) => { for (let p = n.parent; p; p = p.parent) { if (isScope(p)) return p; if (ts.isModuleBlock(p) || (ts.isFunctionLike(p) && !(p.body && ts.isBlock(p.body)))) return null; } return null; };
  const names = (b, out = []) => { if (ts.isIdentifier(b)) out.push(b); else for (const e of b.elements ?? []) if (!ts.isOmittedExpression(e)) names(e.name, out); return out; };
  const symOf = (id) => { try { const s = checker.getSymbolAtLocation(id); return s ?? null; } catch { return null; } };
  const JS = sf.scriptKind === ts.ScriptKind.JS || sf.scriptKind === ts.ScriptKind.JSX || /\.[cm]?jsx?$/.test(sf.fileName);

  // every var list, by its scope; every identifier, by its symbol
  const lists = [];
  const uses = new Map(); // symbol -> identifiers that resolve to it
  const walk = (n) => {
    if (isVarList(n) && (ts.isVariableStatement(n.parent) || LOOP(n.parent))) { const sc = scopeOf(n); if (sc) lists.push({ list: n, scope: sc }); }
    if (ts.isIdentifier(n)) { let s = symOf(n); // a shorthand `{ x }` and an `export { x }` read the local binding
      try { if (ts.isShorthandPropertyAssignment(n.parent) && n.parent.name === n) s = checker.getShorthandAssignmentValueSymbol(n.parent) ?? s; else if (ts.isExportSpecifier(n.parent)) s = checker.getExportSpecifierLocalTargetSymbol(n.parent) ?? s; } catch { /* the symbol as read */ }
      if (s) { if (!uses.has(s)) uses.set(s, []); uses.get(s).push(n); } }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  if (!lists.length) return null;

  const holderOf = (list) => {
    if (LOOP(list.parent)) return list.parent;
    const st = list.parent, h = st.parent;
    return ts.isBlock(h) || ts.isSourceFile(h) || ts.isCaseClause(h) || ts.isDefaultClause(h) ? h : null;
  };
  const within = (x, n) => x.pos >= n.pos && x.end <= n.end;
  const between = (x, top, test) => { for (let p = x.parent; p && p !== top; p = p.parent) if (test(p)) return p; return null; };
  // a hoisted function declaration that reads the name runs before the list only when something mentions it before the
  // list ends (a call there, or a function read there that calls it); one whose every mention comes after is called
  // after the list ran, as `let` needs. An export is a mention after: importers call it once the module has run (a
  // cycle of imports that calls it during this module's evaluation is the case this does not read)
  const laterOnly = (fd, list, seen = new Set()) => {
    if (!fd.name || seen.has(fd)) return !!fd.name;
    seen.add(fd);
    const s = symOf(fd.name);
    for (const r of (s && uses.get(s)) ?? []) {
      if (r === fd.name) continue;
      if (r.pos < list.end) return false;
      const outer = between(r, sf, (p) => ts.isFunctionDeclaration(p));
      if (outer && outer !== fd && !laterOnly(outer, list, seen)) return false;
    }
    return true;
  };
  const plainList = (list, scope) => {
    if (broken('var-scope')) return true;
    const holder = holderOf(list);
    if (!holder) return false;
    const inLoop = !broken('var-one-binding') && (!!between(list, scope, (p) => LOOP(p) && p !== holder) || LOOP(holder));
    for (const d of list.declarations) {
      if (inLoop && !d.initializer && !(LOOP(holder) && holder.initializer === list && !ts.isForStatement(holder))) return false;
      for (const id of names(d.name)) {
        const s = symOf(id);
        if (!s || (s.declarations ?? []).length !== 1) return false;
        for (const u of uses.get(s) ?? []) {
          if (u === id) continue;
          if (u.pos < list.end || !within(u, holder)) return false;
          const fd = between(u, scope, (p) => ts.isFunctionDeclaration(p));
          if (fd && !laterOnly(fd, list)) return false;
          if (inLoop && between(u, scope, (p) => ts.isFunctionLike(p))) return false;
        }
      }
    }
    return true;
  };

  // what stays `var` (the lint refuses it, naming why): a reading this lowering cannot state as a `let` (lane w9cn2,
  // design/w9cn2-var-hoisting.md), each a rule of JavaScript's, never a name:
  //   - a direct eval in the scope: sloppy code's eval declares `var`s into the function at run time (ECMA-262 19.2.1.3);
  //   - inside a `with`: a name in its body resolves to the object's property first (ECMA-262 9.1.1.2);
  //   - the name of a parameter of a function whose parameters hold an expression (a default, a computed key): the body's
  //     `var` is a second binding that starts as the parameter's value (ECMA-262 10.2.11 step 28);
  //   - the name of an enclosing catch clause's binding: the `var` assigns the catch binding there, and the function's
  //     binding stays undefined (ECMA-262 B.3.4).
  const directEval = new Set(); // scopes holding a direct eval
  const evalWalk = (n) => { if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'eval') for (let p = n.parent; p; p = p.parent) if (isScope(p)) directEval.add(p); ts.forEachChild(n, evalWalk); };
  if (/\beval\b/.test(sf.text)) evalWalk(sf);
  const hasExpression = (n) => { let x = false; const w = (m) => { if (x) return; if (ts.isParameter(m) || ts.isBindingElement(m)) { if (m.initializer) x = true; } if (ts.isComputedPropertyName(m)) x = true; ts.forEachChild(m, w); }; w(n); return x; };
  const unreadable = (list, scope) => {
    const own = list.declarations.flatMap((d) => names(d.name).map((id) => id.text));
    if (directEval.has(scope)) return 'a direct eval in the same function may declare a `var` at run time';
    if (between(list, scope, (p) => p.kind === K.WithStatement)) return 'it is declared inside a `with`, whose object is read before the binding';
    if (!ts.isSourceFile(scope) && scope.parameters?.some((p) => hasExpression(p)) && scope.parameters.some((p) => names(p.name).some((id) => own.includes(id.text)))) return 'it shares its name with a parameter of a function whose parameters hold a default, so it is a second binding that starts as the parameter\'s value';
    const c = between(list, scope, (p) => ts.isCatchClause(p) && !!p.variableDeclaration && names(p.variableDeclaration.name).some((id) => own.includes(id.text)));
    if (c) return 'it shares its name with the catch binding around it, which it assigns there while the function\'s binding stays undefined';
    return null;
  };
  const keptVars = []; // { at: written offset of the `var`, why }
  const lowered = []; // the written offset of each list read with its own scope (plain or hoisted), and the node's span
  const edits = []; // { start, end, text }: a span of the written text and what it reads now
  const blank = (a, z) => edits.push({ start: a, end: z, text: sf.text.slice(a, z).replace(/[^\n\r]/g, ' ') });
  const hoists = new Map(); // insertion offset -> Map(name -> { t: declared type text or '', early: a read comes before every declaration })
  const typeText = (d) => {
    if (d.type) return d.type.getText(sf);
    if (!JS && ts.isIdentifier(d.name)) { // TypeScript: the type the checker gave the var, when it prints as a type of this scope
      try { const t = checker.typeToString(checker.getTypeAtLocation(d.name), d, ts.TypeFormatFlags.NoTruncation); if (!/import\(|\.\.\.|\bany\b|typeof /.test(t)) return t; } catch { /* no type */ }
    }
    if (JS && ts.isIdentifier(d.name)) { const t = ts.getJSDocType(d); if (t) return `/*@type*/${t.getText(sf)}`; }
    return '';
  };
  const declare = (at, id, d) => {
    const s = symOf(id);
    if (s && (s.declarations ?? []).some((x) => !ts.isVariableDeclaration(x))) return; // a parameter or function declaration already binds the name
    if (!hoists.has(at)) hoists.set(at, new Map());
    const m = hoists.get(at);
    let t = ts.isIdentifier(d.name) ? typeText(d) : '';
    const first = Math.min(...(s?.declarations ?? []).filter((x) => ts.isVariableDeclaration(x)).map((x) => x.parent.end));
    // a var is undefined until assigned (rule 1): the hoisted `let` says it, in its type and its start value, wherever a
    // read may see the binding unassigned with nothing to check it (a `let` with no start value is read by lane A as an
    // unknown value, not undefined): a read before every declaration; a type that holds undefined, any or unknown, or
    // none at all (TypeScript checks definite assignment only for a type without undefined: TS2454); a JavaScript file
    // the program does not check. A typed binding TypeScript checks keeps its type and no start value: every read the
    // check passes comes after an assignment, and the lint's definite-assignment rule takes the reads it does not check
    const unchecked = (t) => !t || /\b(undefined|any|unknown)\b/.test(t) || (JS && !options.checkJs);
    const early = !broken('var-hoist') && ((uses.get(s) ?? []).some((u) => !ts.isVariableDeclaration(u.parent) && u.pos < first) || unchecked(t));
    if (early && t && !/\bundefined\b/.test(t)) t = `${t} | undefined`;
    if (!m.has(id.text) || (!m.get(id.text).t && t)) m.set(id.text, { t, early: early || !!m.get(id.text)?.early });
    else if (early) m.get(id.text).early = true;
  };
  // the top of a scope: right after the body's `{` (after a directive prologue), or before the module's first statement
  // A module's `let` goes after its leading imports (they are hoisted, so this is the top of what runs), on the last
  // import's line: text inserted before a statement's leading comment would take the comment off it (a JSDoc
  // `@import` or `@param`, read by TypeScript). With no import and a leading comment, there is no such place: null.
  const topOf = (scope) => {
    const stmts = ts.isSourceFile(scope) ? scope.statements : scope.body.statements;
    let i = 0; while (i < stmts.length && ts.isExpressionStatement(stmts[i]) && ts.isStringLiteral(stmts[i].expression)) i++;
    if (!ts.isSourceFile(scope)) return i > 0 ? stmts[i - 1].end : scope.body.getStart(sf) + 1;
    let k = i; while (k < stmts.length && (ts.isImportDeclaration(stmts[k]) || ts.isImportEqualsDeclaration(stmts[k]))) k++;
    if (k > 0) return stmts[k - 1].end;
    const first = stmts[0];
    if (!first) return sf.text.length;
    const shebang = sf.text.startsWith('#!') ? sf.text.search(/\r?\n|$/) : -1;
    const lead = sf.text.slice(Math.max(first.pos, shebang), first.getStart(sf));
    if (/\/[*/]/.test(lead)) return null;
    return shebang >= 0 ? shebang : first.getStart(sf);
  };
  // a binding no read can reach before its one declaration needs no hoisting to the top: its `let` stands just before
  // the statement S that holds the list, in the innermost block B that holds every use, when no loop of the scope holds
  // B (a `let` in a loop body is a new binding each turn, a `var` one for all). It binds the same value at every read.
  // Returns S, or null for the top of the scope.
  const localStatement = (list, scope) => {
    const all = [];
    for (const d of list.declarations) for (const id of names(d.name)) {
      const s = symOf(id);
      if (!s || (s.declarations ?? []).length !== 1) return null;
      for (const u of uses.get(s) ?? []) {
        if (u === id) continue;
        if (u.pos < list.end) return null;
        const fd = between(u, scope, (p) => ts.isFunctionDeclaration(p));
        if (fd && !laterOnly(fd, list)) return null;
        all.push(u);
      }
    }
    let B = list.parent;
    while (B && B !== scope && !((ts.isBlock(B) || ts.isSourceFile(B)) && all.every((u) => within(u, B)))) B = B.parent;
    if (!B || B === scope && !ts.isSourceFile(B)) B = ts.isSourceFile(scope) ? scope : scope.body;
    if (!all.every((u) => within(u, B)) || between(B, scope, LOOP)) return null;
    let S = list; while (S.parent && S.parent !== B) S = S.parent;
    return S.parent === B ? S : null;
  };
  for (const { list, scope } of lists) {
    const kw = list.getStart(sf);
    if (sf.text.slice(kw, kw + 3) !== 'var') continue;
    const why = broken('var-scope') ? null : unreadable(list, scope);
    if (why) { keptVars.push({ at: kw, why }); continue; }
    const site = list.parent; // the node the lint names: the variable statement, or the loop whose header holds the list
    lowered.push({ at: kw, start: site.getStart(sf), end: site.end });
    if (plainList(list, scope)) { edits.push({ start: kw, end: kw + 3, text: 'let' }); continue; }
    const loop = LOOP(list.parent) ? list.parent : null;
    if (loop && !ts.isForStatement(loop) && (list.declarations.length !== 1 || list.declarations[0].initializer || !ts.isIdentifier(list.declarations[0].name))) { lowered.pop(); keptVars.push({ at: kw, why: 'it is a pattern or has a start value in a for-in or for-of header' }); continue; } // for-in/of over a pattern: stays var
    const S = localStatement(list, scope);
    const at = S ? (ts.getJSDocCommentsAndTags(S).length ? S.pos : S.getStart(sf)) : topOf(scope);
    if (at === null) { lowered.pop(); keptVars.push({ at: kw, why: 'it is at module level in a module with no import and a leading comment, so its hoisted binding has no place before what runs' }); continue; } // no place at the top of the module: the var stays, and the lint refuses it
    if (S && loop === S && ts.isForStatement(loop)) { // `for (var i = 0; c; u)` read after the loop or by its closures: `let i = 0;for (; c; u)`
      edits.push({ start: at, end: at, text: `let ${sf.text.slice(kw + 3, list.end).replace(/\s*\n\s*/g, ' ').trim()};`, hoist: true });
      blank(kw, list.end);
      continue;
    }
    const inList = !loop && (ts.isBlock(list.parent.parent) || ts.isSourceFile(list.parent.parent) || ts.isCaseClause(list.parent.parent) || ts.isDefaultClause(list.parent.parent));
    for (const d of list.declarations) for (const id of names(d.name)) declare(at, id, d);
    blank(kw, kw + 3);
    const ds = list.declarations;
    const kept = ds.filter((d) => d.initializer || (loop && !ts.isForStatement(loop)));
    ds.forEach((d, i) => {
      if (d.type) blank(d.name.end, d.type.end);
      if (d.exclamationToken) blank(d.exclamationToken.getStart(sf), d.exclamationToken.end);
      if (!d.initializer && !(loop && !ts.isForStatement(loop))) blank(d.getStart(sf), d.end);
      else if (ts.isObjectBindingPattern(d.name) && !loop) { edits.push({ start: d.getStart(sf), end: d.getStart(sf), text: '(' }); edits.push({ start: d.end, end: d.end, text: ')' }); }
      const next = ds[i + 1];
      if (next) { // the separator between two declarators: `;` in a statement list, else kept a comma unless one side is blank
        const comma = sf.text.indexOf(',', d.end);
        if (comma >= 0 && comma < next.getStart(sf)) {
          const before = kept.includes(d) || ds.slice(0, i).some((x) => kept.includes(x));
          if (inList) edits.push({ start: comma, end: comma + 1, text: ';' });
          else if (!(before && kept.includes(next))) edits.push({ start: comma, end: comma + 1, text: ' ' });
        }
      }
    });
  }
  // the hoisted lets, one statement per insertion point
  for (const [at, m] of hoists) {
    if (!m.size) continue;
    // a JSDoc type is one per statement: each typed name its own `/** @type {T} */ let x;`, the rest in one `let`
    // a var starts undefined: said wherever a read may come before an assignment, and always for an untyped
    // JavaScript binding (no declared type to keep; lane A reads a let with no start value as an unknown value)
    const init = (e) => (e ? ' = undefined' : '');
    const typed = [...m].filter(([, { t }]) => t.startsWith('/*@type*/')).map(([n, { t, early }]) => `/** @type {${t.slice(9).replace(/\s+/g, ' ')}} */ let ${n}${init(early)};`).join(' ');
    const rest = [...m].filter(([, { t }]) => !t.startsWith('/*@type*/')).map(([n, { t, early }]) => `${n}${t ? `: ${t.replace(/\s+/g, ' ')}` : ''}${init(early)}`);
    edits.push({ start: at, end: at, text: `${typed}${typed && rest.length ? ' ' : ''}${rest.length ? `let ${rest.join(', ')};` : ''}`, hoist: true });
  }
  const reading = { lowered, kept: keptVars };
  if (!edits.length) return keptVars.length ? { text: sf.text, toOriginal: (o) => o, ...reading } : null;
  edits.sort((a, b) => a.start - b.start || (a.end - a.start) - (b.end - b.start) || (b.hoist ? 1 : 0) - (a.hoist ? 1 : 0));
  let out = '', at = 0; const segs = []; // [written from, written to, lowered offset]
  for (const e of edits) {
    if (e.start < at) continue; // overlapping edits: the first one stands
    segs.push([at, e.start, out.length]); out += sf.text.slice(at, e.start);
    out += e.text; at = e.end;
    if (e.text.length === e.end - e.start) segs.push([e.start, e.end, out.length - e.text.length]); // a same-length edit keeps its positions
  }
  segs.push([at, sf.text.length, out.length]); out += sf.text.slice(at);
  if (out === sf.text) return { text: sf.text, toOriginal: (o) => o, ...reading };
  if (out.split('\n').length !== sf.text.split('\n').length) throw new Error('var-scope: the lowering changed the line count');
  // a lowered offset in copied text maps back to the written one; an offset inside inserted text maps to where it was inserted
  const toOriginal = (o) => { let best = 0; for (const [a, z, l] of segs) { if (o >= l && o <= l + (z - a)) return a + (o - l); if (l <= o) best = z; } return best; };
  return { text: out, toOriginal, ...reading };
}
