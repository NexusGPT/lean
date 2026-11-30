// Lane B's branch-guided input search (design/w3c-search-inputs.md): after the ordinary draws agree, a seeded local
// search over the typed input space for an input on which the two sides differ. It starts from the drawn inputs and
// changes one leaf at a time: a number to the literals the unit's text holds, to the boundaries of the safe integers
// (on and just off each), and by one; a string to the unit's string literals and their neighbours; a literal-typed leaf
// to every member; a boolean flipped; an optional to absent; a list by one element more or less. An input is kept when
// lane B reaches a branch of the changed lines it had not reached (the branches: the unit's conditions whose arm, or
// whose own text, holds a line the diff changed; reached: the branch probes compiled into the two files, branchMarks).
// A changed input is a recipe (the draw it starts from and the leaf changes in order), so both sides start from the same
// value and a replay rebuilds it. The search stops when every target branch is reached, when no kept input has a change
// left, or at its bounds (inputs tried, wall time). A divergence counts only after a second run on fresh environments
// gives the same two observations.
import path from 'node:path';
import { importedValues } from './import-binding.mjs'; // (m-merge-lean, design/import-binding.md)
import { types as utilTypes } from 'node:util'; // (lane m-hard-survivors-class-identity) the brand check of a Map or a Set
import { ts, topLevelFunctions, sourceText, unitNamed } from '../common.mjs';
import { makeRng, reading, objectMeetOf, OWN_INSTANCES } from './fake.mjs';
import { elementDraw } from './gen.mjs';
import { sampleRegex } from './regex-sample.mjs';
import { fits } from './spec.mjs';
import { pathKey, comparedTable, changedConversions, lookupOf } from './compared.mjs';
import { broken } from '../break.mjs';
import { calledNow } from './drives.mjs';
import { clockBound } from './cpu-clock.mjs';
import { hunkProposals, ABSENT } from './hunk-proposals.mjs';

// ----- the branches: every condition of a file, with the lines each outcome governs -----
// mode 'truthy': the outcome is the value's truthiness; 'nullish': whether the left of `??` is null or undefined (the
// right runs on T); 'enter': a switch clause entered (one outcome). The key is the original node's pos, end and kind,
// which the transformer meets through ts.getOriginalNode whatever the transforms before it rebuilt
const exits = (st) => !!st && (ts.isReturnStatement(st) || ts.isThrowStatement(st) || ts.isBreakStatement(st) || ts.isContinueStatement(st) || (ts.isBlock(st) && exits(st.statements.at(-1))));
export function branchTable(sf) {
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const span = (n) => (n ? [lineOf(n.getStart(sf)), lineOf(n.end)] : null);
  const out = [];
  const add = (holder, cond, mode, arms) => out.push({ k: out.length, key: `${holder.pos}:${holder.end}:${holder.kind}`, mode, start: holder.getStart(sf), end: holder.end, cs: (cond ?? holder).pos, ce: (cond ?? holder).end, cond: cond ? span(cond) : span(holder), arms, text: (cond ?? holder).getText(sf).slice(0, 80) });
  const visit = (n) => {
    if (ts.isIfStatement(n)) {
      let F = n.elseStatement ? [span(n.elseStatement)] : [];
      if (!n.elseStatement && exits(n.thenStatement) && n.parent && (ts.isBlock(n.parent) || ts.isSourceFile(n.parent) || ts.isCaseClause(n.parent) || ts.isDefaultClause(n.parent))) { // control dependence: the statements after an if whose then-arm always leaves run only on F
        const sts = n.parent.statements, at = sts.indexOf(n);
        F = sts.slice(at + 1).map(span);
      }
      add(n, n.expression, 'truthy', { T: [span(n.thenStatement)], F });
    } else if (ts.isConditionalExpression(n)) add(n, n.condition, 'truthy', { T: [span(n.whenTrue)], F: [span(n.whenFalse)] });
    else if (ts.isWhileStatement(n) || ts.isDoStatement(n)) add(n, n.expression, 'truthy', { T: [span(n.statement)], F: [] });
    else if (ts.isForStatement(n) && n.condition) add(n, n.condition, 'truthy', { T: [span(n.statement)], F: [] });
    else if (ts.isBinaryExpression(n) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind)) {
      const op = n.operatorToken.kind;
      add(n, n.left, op === ts.SyntaxKind.QuestionQuestionToken ? 'nullish' : 'truthy', op === ts.SyntaxKind.BarBarToken ? { T: [], F: [span(n.right)] } : { T: [span(n.right)], F: [] });
    } else if (ts.isCaseClause(n) || ts.isDefaultClause(n)) add(n, ts.isCaseClause(n) ? n.expression : null, 'enter', { T: n.statements.map(span) });
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

// (lane m-hard-ask, design/head-entry.md) the functions of the two versions whose declaration head changed where it runs
// at the call: each unit of topLevelFunctions present on both sides, its head read as the text of what binds at the call
// (per parameter: a rest's `...`, the name or pattern, `=` and the default, a constructor parameter's property
// modifiers; the function's `async` and `*`), never its types. { P, C }: the original nodes' keys on each side
export function headChanges(sfP, sfC) {
  const out = { P: new Set(), C: new Set() };
  if (broken('head-entry') || !sfP || !sfC) return out;
  const PARAM_MODS = new Set([ts.SyntaxKind.PublicKeyword, ts.SyntaxKind.PrivateKeyword, ts.SyntaxKind.ProtectedKeyword, ts.SyntaxKind.ReadonlyKeyword]);
  const flat = (t) => t.replace(/\s+/g, ' ').trim();
  const headOf = (n, sf) => { if (!n || !n.parameters) return null; const ctor = ts.isConstructorDeclaration(n); return JSON.stringify([(n.modifiers ?? []).some((m) => m.kind === ts.SyntaxKind.AsyncKeyword), !!n.asteriskToken, n.parameters.map((p) => `${ctor ? (p.modifiers ?? []).filter((m) => PARAM_MODS.has(m.kind)).map((m) => m.getText(sf)).join(' ') : ''}|${p.dotDotDotToken ? '...' : ''}${flat(p.name.getText(sf))}${p.initializer ? `=${flat(p.initializer.getText(sf))}` : ''}`)]); };
  const uP = topLevelFunctions(sfP), uC = topLevelFunctions(sfC);
  for (const [k, u] of uC) {
    const v = uP.get(k); if (!v) continue;
    const nC = u.node ?? u.fn, nP = v.node ?? v.fn, hC = headOf(nC, sfC), hP = headOf(nP, sfP);
    if (hC !== null && hP !== null && hC !== hP) { out.C.add(`${nC.pos}:${nC.end}:${nC.kind}`); out.P.add(`${nP.pos}:${nP.end}:${nP.kind}`); }
  }
  return out;
}
// ----- the changed statements (design/w9i-reach.md): the statements of a file a changed line falls in -----
// A statement's own text is its text less the statements nested in it (through blocks and function bodies); a statement
// is changed when a changed line holds a character of its own text. Each changed statement has the point whose
// evaluation finishes its own work, where its probe goes: an expression statement's, a return's, a throw's, a switch's
// or a for-of's expression (an empty return's undefined; a super call is left alone, the class transform must find it
// as a statement); a declaration list gains one last declarator, evaluated after every other one; an if, a loop, a for
// with a condition: its condition's branch probe (either outcome). Other statements (break, continue, a block, a try)
// have no point and are never a target. The key is the original node's, as for the branches
const keyOf = (n) => `${n.pos}:${n.end}:${n.kind}`;
// (lane m-hard-survivors, design/search-reading.md) a file of the plan read as the loader reads it: the script kind of
// its extension (a .js, .mjs, .cjs or .jsx file as JavaScript, where JSX parses) and its text through common.mjs
// sourceText (the Flow reading, exec/flow-syntax.mjs, which keeps every position). The plan's keys (`pos:end:kind`) are
// then those of the tree the marks meet (run.mjs transforms the loaded file). Before, every file was parsed as TypeScript
// from its raw text: in a .js file a multi-line JSX element or a Flow cast made the parser's recovery end an enclosing
// callback early (`describe('ReactFlight')#1` spanning 152 of its 3,848 lines), so its changed statements were no target.
// LEAN_BREAK=search-reading: TypeScript from the raw text, as before
const kindOf = (f) => (/\.tsx$/i.test(f) ? ts.ScriptKind.TSX : /\.[cm]?ts$/i.test(f) ? ts.ScriptKind.TS : /\.jsx$/i.test(f) ? ts.ScriptKind.JSX : /\.[cm]?js$/i.test(f) ? ts.ScriptKind.JS : /x$/.test(f) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
export const readingOf = (file, text) => (broken('search-reading') ? ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : ts.createSourceFile(file, sourceText(text, file) ?? text, ts.ScriptTarget.Latest, true, kindOf(file)));
const transparent = (n) => ts.isBlock(n) || ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isModuleBlock(n);
export function reachTable(sf, changed, table = branchTable(sf), headKeys = null) { // headKeys (design/head-entry.md): the functions whose runtime head changed
  const text = sf.text, lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const branchAt = new Map(table.map((e) => [e.key, e.k]));
  const out = [];
  const nested = (st) => { // the statements directly nested in st, through blocks and function bodies
    const kids = [];
    const walk = (c) => { if (ts.isStatement(c) && !transparent(c)) kids.push(c); else ts.forEachChild(c, walk); };
    ts.forEachChild(st, walk);
    return kids;
  };
  const ownLines = (st, kids) => {
    const lines = new Set(); let at = st.getStart(sf);
    const take = (a, b) => { for (let p = a; p < b; p++) if (!/\s/.test(text[p])) lines.add(lineOf(p)); };
    for (const k of kids) { take(at, k.getStart(sf)); at = Math.max(at, k.end); }
    take(at, st.end);
    return lines;
  };
  const pointOf = (st) => {
    if (ts.isExpressionStatement(st)) return ts.isCallExpression(st.expression) && st.expression.expression.kind === ts.SyntaxKind.SuperKeyword ? null : ts.isStringLiteral(st.expression) ? null : { probe: 'expression', at: keyOf(st) };
    if (ts.isReturnStatement(st) || ts.isThrowStatement(st) || ts.isSwitchStatement(st) || ts.isForOfStatement(st) || ts.isForInStatement(st)) return { probe: 'expression', at: keyOf(st) };
    if (ts.isVariableStatement(st)) return st.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword) || [ts.NodeFlags.Using, ts.NodeFlags.AwaitUsing].includes(st.declarationList.flags & ts.NodeFlags.BlockScoped) ? null : { probe: 'declaration', at: keyOf(st) };
    if ((ts.isIfStatement(st) || ts.isWhileStatement(st) || ts.isDoStatement(st) || (ts.isForStatement(st) && st.condition)) && branchAt.has(keyOf(st))) return { probe: 'branch', branch: branchAt.get(keyOf(st)) };
    return null;
  };
  const visit = (n) => {
    if (ts.isStatement(n) && !transparent(n) && !ts.isSourceFile(n.parent)) { // a statement inside a function (the module's own statements are the module unit's)
      const kids = nested(n), own = ownLines(n, kids), point = [...own].some((L) => changed.has(L)) ? pointOf(n) : null;
      if (point) { const start = n.getStart(sf); out.push({ id: out.length, ...point, kind: ts.isVariableStatement(n) ? 'VariableStatement' : ts.SyntaxKind[n.kind], start, end: n.end, line: lineOf(start), endLine: lineOf(n.end), text: text.slice(start, n.end).slice(0, 80), changedOwn: [...own].filter((L) => changed.has(L)).sort((a, b) => a - b) }); } // changedOwn: the changed lines of its own text (the hunks it belongs to, design/w9cw-hunk-witnesses.md)
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  // (lane m-hard-ask, design/head-entry.md) a function whose declaration head changed where it runs (`headKeys`, read
  // across both versions by headChanges: a parameter's binding, its name or pattern, a default, a rest `...`, a
  // constructor's parameter property modifier, the `async` keyword, a generator's `*`; a type annotation, `export`, a
  // decorator and a method's accessibility word run nothing at the call) on a line of the change. Such a change acts when
  // the call enters the body, before any statement of it, so it
  // is a changed statement whose point is the body's first statement with a point (through a leading block or try):
  // completed when that statement completes. Skipped when that statement is itself a target (its probe already says the
  // call got there). Before, such a change held no statement (`targets 0`) and reach-row.mjs turned the row ASK
  // "the change holds no statement lane B marks" whatever the runs did. LEAN_BREAK=head-entry: none
  if (!broken('head-entry') && headKeys?.size) {
    const taken = new Set(out.map((r) => r.at).filter(Boolean));
    const touched = (a, b) => { for (let p = a; p < b; p++) if (!/\s/.test(text[p]) && changed.has(lineOf(p))) return true; return false; };
    const runsIn = (n) => !!headKeys && headKeys.has(keyOf(n)) && touched(n.getStart(sf), n.body.getStart(sf));
    const firstPoint = (sts) => { for (const st of sts) { if (ts.isBlock(st)) { const x = firstPoint(st.statements); if (x) return x; continue; } if (ts.isTryStatement(st)) { const x = firstPoint(st.tryBlock.statements); if (x) return x; continue; } return st; } return null; };
    const pointAt = (st) => {
      if (ts.isExpressionStatement(st)) return ts.isCallExpression(st.expression) && st.expression.expression.kind === ts.SyntaxKind.SuperKeyword ? null : { probe: 'expression', at: keyOf(st) };
      if (ts.isReturnStatement(st) || ts.isThrowStatement(st) || ts.isSwitchStatement(st) || ts.isForOfStatement(st) || ts.isForInStatement(st)) return { probe: 'expression', at: keyOf(st) };
      if (ts.isVariableStatement(st)) return st.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword) || [ts.NodeFlags.Using, ts.NodeFlags.AwaitUsing].includes(st.declarationList.flags & ts.NodeFlags.BlockScoped) ? null : { probe: 'declaration', at: keyOf(st) };
      if ((ts.isIfStatement(st) || ts.isWhileStatement(st) || ts.isDoStatement(st) || (ts.isForStatement(st) && st.condition)) && branchAt.has(keyOf(st))) return { probe: 'branch', branch: branchAt.get(keyOf(st)) };
      return null;
    };
    const heads = (n) => {
      if ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n)) && n.body && ts.isBlock(n.body) && runsIn(n)) {
        const st = firstPoint(n.body.statements), point = st ? pointAt(st) : null;
        if (point && !(point.at && taken.has(point.at)) && !out.some((r) => r.probe === 'branch' && point.probe === 'branch' && r.branch === point.branch)) {
          const start = st.getStart(sf);
          // changedOwn empty: the target counts in the reach record and belongs to no hunk, so a witness is attributed to a
          // hunk by the edit's own statements as before (design/hs-signature-pair.md: a changed signature is an input map,
          // not the hunk a witness stands at; tests/hs-signature-pair.mjs part 2)
          out.push({ id: out.length, ...point, kind: ts.isVariableStatement(st) ? 'VariableStatement' : ts.SyntaxKind[st.kind], start, end: st.end, line: lineOf(start), endLine: lineOf(st.end), text: text.slice(start, st.end).slice(0, 80), changedOwn: [], head: true });
          if (point.at) taken.add(point.at);
        }
      }
      ts.forEachChild(n, heads);
    };
    heads(sf);
  }
  return out;
}

// the probes: `state.b(file, k, value)` around each condition (the value comes back unchanged), a `state.b(file, k, true)`
// statement first in each switch clause; `state.r(file, id, value)` around a changed statement's point (reachTable), a
// declaration list's last declarator `name = state.r(file, id, 0)`. A probe adds no function, so the loader's
// function-text keys are untouched. It runs after every other transform of the loader (their statement marks read
// original positions). An entry whose `probe` is false (a branch outside every changed function) is not marked
export function branchMarks(table, abs, stateName, reach = []) {
  const byKey = new Map(table.filter((e) => e.probe !== false).map((e) => [e.key, e]));
  const reachAt = new Map(reach.filter((r) => r.at).map((r) => [r.at, r]));
  return (context) => {
    const f = context.factory;
    const probe = (k, e) => f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'b'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(k), e]);
    const reached = (id, e) => f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'r'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(id), e]);
    const branch = (n, o) => {
      const e = byKey.get(keyOf(o));
      if (!e || n.kind !== o.kind) return n;
      if (ts.isIfStatement(n)) return f.updateIfStatement(n, probe(e.k, n.expression), n.thenStatement, n.elseStatement);
      if (ts.isConditionalExpression(n)) return f.updateConditionalExpression(n, probe(e.k, n.condition), n.questionToken, n.whenTrue, n.colonToken, n.whenFalse);
      if (ts.isWhileStatement(n)) return f.updateWhileStatement(n, probe(e.k, n.expression), n.statement);
      if (ts.isDoStatement(n)) return f.updateDoStatement(n, n.statement, probe(e.k, n.expression));
      if (ts.isForStatement(n) && n.condition) return f.updateForStatement(n, n.initializer, probe(e.k, n.condition), n.incrementor, n.statement);
      if (ts.isBinaryExpression(n)) return f.updateBinaryExpression(n, probe(e.k, n.left), n.operatorToken, n.right);
      if (ts.isCaseClause(n)) return f.updateCaseClause(n, n.expression, [f.createExpressionStatement(probe(e.k, f.createTrue())), ...n.statements]);
      if (ts.isDefaultClause(n)) return f.updateDefaultClause(n, [f.createExpressionStatement(probe(e.k, f.createTrue())), ...n.statements]);
      return n;
    };
    const visit = (node) => {
      const o = ts.getOriginalNode(node);
      const n = branch(ts.visitEachChild(node, visit, context), o);
      const r = reachAt.get(keyOf(o));
      if (!r) return n;
      if (ts.isVariableStatement(n)) return f.updateVariableStatement(n, n.modifiers, f.updateVariableDeclarationList(n.declarationList, [...n.declarationList.declarations, f.createVariableDeclaration(f.createUniqueName('__lean_reach'), undefined, undefined, reached(r.id, f.createNumericLiteral(0)))]));
      if (ts.isExpressionStatement(n)) return f.updateExpressionStatement(n, reached(r.id, n.expression));
      if (ts.isReturnStatement(n)) return f.updateReturnStatement(n, reached(r.id, n.expression ?? f.createVoidZero()));
      if (ts.isThrowStatement(n)) return f.updateThrowStatement(n, reached(r.id, n.expression));
      if (ts.isSwitchStatement(n)) return f.updateSwitchStatement(n, reached(r.id, n.expression), n.caseBlock);
      if (ts.isForOfStatement(n)) return f.updateForOfStatement(n, n.awaitModifier, n.initializer, reached(r.id, n.expression), n.statement);
      if (ts.isForInStatement(n)) return f.updateForInStatement(n, n.initializer, reached(r.id, n.expression), n.statement);
      return n;
    };
    return (sf) => ts.visitNode(sf, visit);
  };
}
// the outcome a probe records: a nullish probe's T is `v == null`, a clause's is its entry, every other one truthiness
// (ToBoolean runs no user code, so the probe observes nothing the unit could tell)
export const outcomeOf = (entry, v) => (entry?.mode === 'nullish' ? v === null || v === undefined : !!v) ? 'T' : 'F';
// the hits one probe adds, keyed once per file (a probe in a loop builds no string): a branch's outcome, and the changed
// statement whose point that branch is
export function probeKeys(tag, table, reach) {
  const stmtOf = new Map(reach.filter((r) => r.probe === 'branch').map((r) => [r.branch, r]));
  return { b: table.map((e) => ({ T: `${tag}:${e.k}T`, F: `${tag}:${e.k}F`, s: stmtOf.has(e.k) ? `${tag}:s${stmtOf.get(e.k).id}` : null, sid: stmtOf.has(e.k) ? stmtOf.get(e.k).id : null })), r: reach.map((r) => `${tag}:s${r.id}`) };
}
// ----- the hunks (design/w9cw-hunk-witnesses.md): the changed regions of the pair, and what lies in each -----
// hunkOf(side, line): the hunk whose lines on that side hold the line, else -1. The hunks of a changed statement are
// those of its own changed lines; of a value site, those of the changed lines it spans; of a branch target, those of
// the changed lines its condition or the arm of that outcome holds. Nothing here reads which hunk is "the edit"
export function hunkIndex(hunks) {
  const of = (side, line) => { if (line === null || line === undefined) return -1; for (let i = 0; i < hunks.length; i++) { const r = hunks[i][side]; if (r && line >= r[0] && line <= r[1]) return i; } return -1; };
  const ofLines = (side, lines) => [...new Set((lines ?? []).map((L) => of(side, L)).filter((i) => i >= 0))];
  const ofRange = (side, range, changed) => { const out = []; if (range) for (let L = range[0]; L <= range[1]; L++) if (changed.has(L)) { const i = of(side, L); if (i >= 0 && !out.includes(i)) out.push(i); } return out; };
  return { hunks, of, ofLines, ofRange };
}

// ----- the diff: the lines of each side a line diff of the two files changes (Myers, prefix and suffix trimmed) -----
// (lane m-catch-deleted-change, design/deleted-place.md) a side that LOST lines (a hunk that holds none of its lines) has
// the change at the place of the loss: the gap between the line before it and the line after it, kept on the side's
// changed set as `gaps` ([before, after] pairs, not a member of the set). `touches` reads a gap as a change inside a
// range that holds both of its lines, so every mechanism that aims at "the lines this side changed" (the catch starts,
// the branch arms and values the draws aim at, the functions probed) has a target for a pure deletion by one rule, and
// a statement is never made "changed" by it (reach targets, hunks and witnesses read the lines as before).
// LEAN_BREAK=deleted-place: no gap, as before
function withPlaces(ch) {
  if (broken('deleted-place')) return ch;
  for (const side of ['parent', 'candidate']) {
    const gaps = [];
    for (const hk of ch.hunks) if (!hk[side] && hk.before?.[side] != null) gaps.push([hk.before[side] - 1, hk.before[side]]);
    if (gaps.length) Object.defineProperty(ch[side], 'gaps', { value: gaps, enumerable: false });
  }
  return ch;
}
export function changedLines(aText, bText, maxD = 4000) { return withPlaces(changedLinesRaw(aText, bText, maxD)); }
function changedLinesRaw(aText, bText, maxD = 4000) {
  const a = aText.split('\n').map((l) => l.trimEnd()), b = bText.split('\n').map((l) => l.trimEnd());
  let pre = 0; while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0; while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf), B = b.slice(pre, b.length - suf), N = A.length, M = B.length;
  // hunks (design/w9cw-hunk-witnesses.md): the maximal runs of changed lines with no equal line between them, each the
  // lines it holds on each side (null where it only deletes or only inserts) and the line it sits before on a side it
  // holds no line of (`before`), in file order
  const out = { parent: new Set(), candidate: new Set(), hunks: [] };
  const all = () => { A.forEach((_, i) => out.parent.add(pre + i + 1)); B.forEach((_, j) => out.candidate.add(pre + j + 1)); if (N || M) out.hunks.push({ parent: N ? [pre + 1, pre + N] : null, candidate: M ? [pre + 1, pre + M] : null, before: { parent: N ? null : pre + 1, candidate: M ? null : pre + 1 } }); return out; };
  if (!N || !M) return all();
  const off = N + M, trace = [];
  let v = new Int32Array(2 * off + 2).fill(-1); v[off + 1] = 0;
  let done = false;
  for (let d = 0; d <= Math.min(maxD, N + M) && !done; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && A[x] === B[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= N && y >= M) { done = true; break; }
    }
  }
  if (!done) return all();
  let x = N, y = M; // walk back: every horizontal step deletes a line of A (the parent), every vertical one inserts a line of B
  let h = null; // the hunk the edits walked back join: a new one after any equal line (the walk is backwards, so a hunk's first line is the last seen)
  const edit = (side, line, px, py) => { if (!h) { h = { parent: null, candidate: null, before: { parent: pre + px + 1, candidate: pre + py + 1 } }; out.hunks.push(h); } if (!h[side]) h[side] = [line, line]; else h[side][0] = line; h.before[side === 'parent' ? 'parent' : 'candidate'] = null; };
  for (let d = trace.length - 1; d > 0 && (x > 0 || y > 0); d--) {
    const vv = trace[d], k = x - y;
    const prevK = k === -d || (k !== d && vv[off + k - 1] < vv[off + k + 1]) ? k + 1 : k - 1;
    const px = vv[off + prevK], py = px - prevK;
    let equal = 0; while (x > px && y > py) { x--; y--; equal++; }
    if (equal) h = null;
    if (x === px) { out.candidate.add(pre + py + 1); edit('candidate', pre + py + 1, px, py); } else { out.parent.add(pre + px + 1); edit('parent', pre + px + 1, px, py); }
    x = px; y = py;
  }
  out.hunks.reverse();
  for (const hk of out.hunks) { hk.before = { parent: hk.parent ? null : hk.before.parent, candidate: hk.candidate ? null : hk.before.candidate }; } // `before` only on a side the hunk holds no line of: the line after the deletion (parent) or where the insertion would sit (candidate)
  return out;
}

// ----- the target branches of a unit on one side, and the literals of its text -----
const touches = (r, lines) => { if (!r) return false; for (let L = r[0]; L <= r[1]; L++) if (lines.has(L)) return true; return !!lines.gaps?.some(([p, q]) => r[0] <= p && q <= r[1]); }; // a gap (withPlaces) is a change inside the range that holds the line before it and the line after it
export const NEAR_CALLEE_HOPS = 2, NEAR_CALLEES = 6; // (the lead, design/deciding-values.md) the same-file functions a target condition calls, read for the values that decide it
export function unitBranches(sf, unit, table, changed, reach = [], guards = false) {
  const u = (broken('implicit-ctor-plan') ? topLevelFunctions(sf).get(unit) : unitNamed(sf, unit));
  const node = u && (u.node ?? u.fn);
  if (!node) return { targets: [], owned: [], statements: [], loops: [], literals: { strings: [], numbers: [], near: { strings: [], numbers: [] } } };
  const from = node.getStart(sf), to = node.end;
  // (lane m-hard-survivors, design/implicit-ctor-plan.md) an implicit constructor (common.mjs implicitConstructorUnit, the
  // ledger's unit of an instance field's edit): its code is the class's instance field initializers, not the class's
  // methods (units of their own). Before, search.mjs looked the unit up by topLevelFunctions alone, found none, and the
  // unit counted no target (Checkmate#3963: "the change holds no statement lane B marks"). LEAN_BREAK=implicit-ctor-plan
  const hasMod = (m, k) => !!m.modifiers?.some((x) => x.kind === k);
  const codeSpans = u.implicit && u.cls ? u.cls.members.filter((m) => ts.isPropertyDeclaration(m) && m.initializer && !hasMod(m, ts.SyntaxKind.StaticKeyword) && !hasMod(m, ts.SyntaxKind.DeclareKeyword) && !hasMod(m, ts.SyntaxKind.AbstractKeyword)).map((m) => [m.initializer.getStart(sf), m.initializer.end]) : [[from, to]];
  const inUnit = (a, b) => codeSpans.some(([x, y]) => a >= x && b <= y);
  const targets = [], owned = []; // owned: the two-outcome conditions whose own text changed (searchPlan's split targets)
  const armTargets = []; // (lane m-speed, design/witness-control.md) an outcome whose arm holds a changed line, with that line: running it runs changed code
  for (const e of table) {
    if (!inUnit(e.start, e.end)) continue;
    const own = touches(e.cond, changed);
    if (own && e.mode !== 'enter') owned.push(e.k);
    for (const [o, arms] of Object.entries(e.arms)) { if (own || arms.some((r) => touches(r, changed))) targets.push(`${e.k}${o}`); const hit = arms.find((r) => touches(r, changed)); if (hit) { let L = hit[0]; while (L <= hit[1] && !changed.has(L)) L++; armTargets.push([`${e.k}${o}`, L, hit]); } }
  }
  // (lane m-hard-ask-flow-file-level) a changed line is reached through the innermost arm that holds it: an outer outcome
  // whose arm holds a nested condition before the line (`if (tier) { if (vip) { ...changed } }`) does not run it, so a
  // draw that took the outer outcome alone is no draw that completed it (design/w9i-reach.md rule 6, pair reach_lead).
  // LEAN_BREAK=arm-innermost: every arm that holds the line, as before
  if (!broken('arm-innermost')) { const inner = armTargets.filter(([, L, r]) => !armTargets.some(([, M, q]) => M === L && q !== r && q[0] >= r[0] && q[1] <= r[1] && (q[1] - q[0]) < (r[1] - r[0]))); armTargets.length = 0; armTargets.push(...inner); }
  for (const x of armTargets) x.length = 2;
  if (guards) { // the conditions inside a target's condition (an operand of its && or ||, a ?? in it) are targets too: the steps toward it (design/w9i-reach.md)
    const conds = table.filter((e) => targets.some((t) => t.startsWith(`${e.k}`) && Number(t.slice(0, -1)) === e.k)).map((e) => [e.cs, e.ce]);
    for (const e of table) if (inUnit(e.start, e.end) && conds.some(([a, b]) => e.start >= a && e.end <= b)) for (const o of Object.keys(e.arms)) if (!targets.includes(`${e.k}${o}`)) targets.push(`${e.k}${o}`);
  }
  const statements = reach.filter((r) => inUnit(r.start, r.end)).map((r) => `s${r.id}`); // the unit's changed statements (reachTable)
  const strings = new Set(), numbers = new Set();
  const near = { strings: new Set(), numbers: new Set() }; // the literals inside a target condition: the values that decide it come first
  const conds = table.filter((e) => targets.some((t) => Number(t.slice(0, -1)) === e.k)).map((e) => [e.cs, e.ce]);
  const walk = (n) => {
    const inCond = conds.some(([a, b]) => n.pos >= a && n.end <= b);
    if (inCond && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))) near.strings.add(n.text);
    if (inCond && ts.isNumericLiteral(n)) near.numbers.add(ts.isPrefixUnaryExpression(n.parent) && n.parent.operator === ts.SyntaxKind.MinusToken ? -Number(n.text) : Number(n.text));
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) strings.add(n.text);
    else if (ts.isNumericLiteral(n)) { const v = Number(n.text); numbers.add(ts.isPrefixUnaryExpression(n.parent) && n.parent.operator === ts.SyntaxKind.MinusToken ? -v : v); }
    else if (ts.isTemplateExpression(n)) { if (n.head.text) strings.add(n.head.text); for (const s of n.templateSpans) if (s.literal.text) strings.add(s.literal.text); }
    ts.forEachChild(n, walk);
  };
  walk(node);
  // (the lead, design/deciding-values.md) the values that decide a test come from the test, whatever its form:
  // 1. a regular expression inside a target condition gives strings it matches (regex-sample.mjs), as a string literal
  //    gives itself: `/Windows/i.test(agent)` is decided by a string that holds "Windows";
  // 2. a target condition that calls a function of the same file is decided inside that function: the literals and the
  //    regular expressions of its body are near too, NEAR_CALLEE_HOPS calls deep, NEAR_CALLEES functions at most.
  // LEAN_BREAK=deciding-values: the string and number literals written in the unit's own target conditions, as before
  if (!broken('deciding-values')) {
    const rng = makeRng(1), fns = topLevelFunctions(sf), seen = new Set([node]);
    const sample = (n) => { const m = /^\/(.*)\/([a-z]*)$/s.exec(n.text); if (!m) return; let xs = null; try { xs = sampleRegex(m[1], rng, 2); } catch { xs = null; } for (const x of xs ?? []) { let ok = false; try { ok = new RegExp(m[1], m[2].replace(/[gy]/g, '')).test(x); } catch { ok = false; } if (ok) near.strings.add(x); } };
    const inside = (n, hop) => { // every literal of a function a target condition calls
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) near.strings.add(n.text);
      else if (ts.isNumericLiteral(n)) near.numbers.add(ts.isPrefixUnaryExpression(n.parent) && n.parent.operator === ts.SyntaxKind.MinusToken ? -Number(n.text) : Number(n.text));
      else if (ts.isRegularExpressionLiteral(n)) sample(n);
      else if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) callee(n.expression.text, hop);
      ts.forEachChild(n, (m) => inside(m, hop));
    };
    const callee = (name, hop) => { const f = fns.get(name), body = f && (f.node ?? f.fn); if (!body || seen.has(body) || hop >= NEAR_CALLEE_HOPS || seen.size > NEAR_CALLEES) return; seen.add(body); inside(body, hop + 1); };
    // (design/import-binding.md) a name in a target condition that the file imports: the values its binding holds in the
    // module it comes from (a pattern sampled as a literal one is; one the sampler cannot read is named, never guessed)
    const fromImport = (name) => {
      for (const v of importedValues(sf, name)) {
        if (v.kind === 'string') near.strings.add(v.value);
        else if (v.kind === 'number') near.numbers.add(v.value);
        else { let xs = null; try { xs = sampleRegex(v.value, rng, 2); } catch { xs = null; } let any = false; for (const x of xs ?? []) { let ok = false; try { ok = new RegExp(v.value, v.flags.replace(/[gy]/g, '')).test(x); } catch { ok = false; } if (ok) { near.strings.add(x); any = true; } }
          if (!any) (near.notRead ??= []).push({ name, pattern: `/${v.value}/${v.flags}`, why: 'the pattern holds a construct the sampler does not read' }); }
      }
    };
    const decide = (n) => {
      if (conds.some(([a, b]) => n.pos >= a && n.end <= b)) {
        if (ts.isRegularExpressionLiteral(n)) sample(n);
        else if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) callee(n.expression.text, 0);
        else if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) fromImport(n.text);
      }
      ts.forEachChild(n, decide);
    };
    decide(node);
  }
  // (lane w9bf) the literals of the innermost condition whose arm holds a changed line: the test the changed line sits
  // under, nearest first (a key of a for-in kept alone holds one of them first, changesOf `only`)
  const inner = new Set();
  if (!broken('reach-for-in')) {
    let best = Infinity, at = [];
    for (const e of table) { if (e.start < from || e.end > to) continue; for (const r of Object.values(e.arms)) for (const x of r) if (x && touches(x, changed)) { const w = (x[1] - x[0]) * 1e6 - e.cond[0]; if (w < best) { best = w; at = [e]; } else if (w === best && !at.includes(e)) at.push(e); } } // the narrowest arm; of arms as narrow, the condition written last (nearest the line)
    const ranges = at.map((e) => [e.cs, e.ce]);
    const lit = (n) => { if (ranges.some(([a, b]) => n.pos >= a && n.end <= b) && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))) inner.add(n.text); ts.forEachChild(n, lit); };
    if (ranges.length) lit(node);
  }
  const condNodes = conds.map(([a, b]) => conditionAt(node, a, b)).filter(Boolean);
  // (lane w9g32, design/w9g32-value-tests.md) a statement on a target line that returns, declares or assigns a value built
  // from tests (`return typeof p.owner === 'string' && typeof p.n === 'number'`, `const ok = x.kind === 'a'`) decides its
  // value by those tests as a condition decides its arm: no branch of the table names them, so the members they compare got
  // no move and a mutant of such a line survived every case. Their expressions join the target conditions for the members,
  // the truth keys and the owned keys (never for the branch targets: there is no arm to reach). VALUE_TESTS at most, in
  // source order. Syntax only. LEAN_BREAK=w9g32-value-tests: none
  const valueNodes = [];
  if (!broken('w9g32-value-tests')) {
    const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
    const take = (e) => { if (e && valueNodes.length < VALUE_TESTS && touches([lineOf(e.getStart(sf)), lineOf(e.end)], changed) && !condNodes.includes(e)) valueNodes.push(e); };
    const seek = (n) => {
      if (ts.isReturnStatement(n)) take(n.expression);
      else if (ts.isVariableDeclaration(n)) take(n.initializer);
      else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isExpressionStatement(n.parent)) take(n.right);
      if (n === node || !ts.isFunctionLike(n)) ts.forEachChild(n, seek);
    };
    seek(node);
  }
  const testNodes = [...condNodes, ...valueNodes];
  return { targets, owned, statements, armTargets, loops: loopsOf(sf, node, changed), literals: { strings: [...strings], numbers: [...numbers], near: { strings: [...near.strings], numbers: [...near.numbers], inner: [...inner], truths: truthKeys(testNodes), owns: ownKeys(testNodes), members: comparedMembers(testNodes, node, sf, { strings: [...near.strings], numbers: [...near.numbers] }), classes: classTests(condNodes, node), pairs: readRelations(condNodes, node, sf), bits: bitTests(condNodes, node) } } };
}
// (lane hs-guard-shapes, design/hs-guard-shapes-class-answers.md) the class tests of the target conditions: `x
// instanceof C`, `x.constructor === C` (`!==`, `==`, `!=`), C a name or a chain of names. Each as { key, cls }: `key`
// the read x is answered under in a world path (its member's name, a call's `m()`, or, for a local, those of the reads
// its declarations and assignments in the unit hold), `cls` C's text. A world answer under that key takes an instance
// of C (classChanges; fake.mjs classAnswer `cls:`). Syntax only. LEAN_BREAK=hs-guard-shapes-class-answers: none
const stripRead = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isAwaitExpression(e))) e = e.expression; return e; };
const readKeyOf = (e) => { e = stripRead(e); if (!e) return null; if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) return e.name.text; if (ts.isElementAccessExpression(e)) { const a = stripRead(e.argumentExpression); return a && ts.isStringLiteralLike(a) ? a.text : null; } if (ts.isCallExpression(e)) { const k = calleeName(e.expression); return k ? `${k}()` : null; } return null; };
const classText = (e) => { e = unparen(e); if (ts.isIdentifier(e)) return e.text; if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { const r = classText(e.expression); return r ? `${r}.${e.name.text}` : null; } return null; };
export function classTests(conds, unitNode) {
  if (broken('hs-guard-shapes-class-answers') || !conds.length) return [];
  const tests = [];
  const visit = (n) => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) { const c = classText(n.right); if (c) tests.push([n.left, c]); }
    if (ts.isBinaryExpression(n) && MEET_OPS.has(n.operatorToken.kind)) for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) { const x = unparen(a), c = classText(b); if (c && ts.isPropertyAccessExpression(x) && x.name.text === 'constructor' && !c.endsWith('constructor')) tests.push([x.expression, c]); }
    if (!ts.isFunctionLike(n)) ts.forEachChild(n, visit);
  };
  for (const c of conds) visit(c);
  if (!tests.length) return [];
  const locals = new Map(); // a local's name -> the read keys its declarations and assignments in the unit hold
  const note = (name, init) => { const k = readKeyOf(init); if (k) { if (!locals.has(name)) locals.set(name, new Set()); locals.get(name).add(k); } };
  const walk = (n) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) note(n.name.text, n.initializer); if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left)) note(n.left.text, n.right); ts.forEachChild(n, walk); };
  if (unitNode) walk(unitNode);
  const out = [];
  // (lane hs-planted-reach, design/hs-planted-reach.md) a test of a parameter, or of a path of one (`value instanceof
  // Date`, `opts.data.constructor === Uint8Array`), the parameter never assigned in the unit: `{ at: [index, ...keys], cls }`,
  // the input leaf an instance move sets (changesOf `instance`). LEAN_BREAK=hs-planted-reach-instances: none
  const params = new Map(); if (unitNode?.parameters && !broken('hs-planted-reach-instances')) unitNode.parameters.forEach((p, i) => { if (ts.isIdentifier(p.name)) params.set(p.name.text, i); });
  const assigned = new Set(); if (params.size) { const look = (n) => { if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && ts.isIdentifier(unparen(n.left))) assigned.add(unparen(n.left).text); ts.forEachChild(n, look); }; if (unitNode.body) look(unitNode.body); }
  const paramPath = (e) => { const keys = []; e = stripRead(e); while (e && ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { keys.unshift(e.name.text); e = stripRead(e.expression); } return e && ts.isIdentifier(e) && params.has(e.text) && !assigned.has(e.text) ? [params.get(e.text), ...keys] : null; };
  for (const [x, cls] of tests) {
    const e = stripRead(x);
    const keys = e && ts.isIdentifier(e) ? [...(locals.get(e.text) ?? [])] : [readKeyOf(e)].filter(Boolean);
    for (const key of keys) if (!out.some((t) => t.key === key && t.cls === cls)) out.push({ key, cls });
    const at = params.size ? paramPath(x) : null;
    if (at && !out.some((t) => t.at && JSON.stringify(t.at) === JSON.stringify(at) && t.cls === cls)) out.push({ at, cls });
  }
  return out.slice(0, 16);
}
// the class changes of a run (classTests): each answer it consumed under a tested key set to an instance of the class,
// as the reach search's world-kind changes are (`{ at: ['world', path], op: 'world-kind', value: 'cls:<name>' }`), in
// the meets' tier; the latest answers first, CLASS_PER_RUN at most
export const CLASS_PER_RUN = 6;
export function classChanges(answered, classes) {
  if (!classes?.length || broken('hs-guard-shapes-class-answers')) return [];
  const out = [];
  for (let i = answered.length - 1; i >= 0 && out.length < CLASS_PER_RUN; i--) {
    const { path: p } = answered[i];
    if (typeof p !== 'string' || p.startsWith('fault:')) continue;
    const k = pathKey(p);
    for (const t of classes) if (t.key !== undefined && t.key === k && out.length < CLASS_PER_RUN && !out.some((c) => c.at[1] === p && c.value === `cls:${withArgs(t.cls)}`)) out.push({ at: ['world', p], op: 'world-kind', value: `cls:${withArgs(t.cls)}`, tier: MEET_TIER, guard: true });
  }
  return out;
}
// (lane m-hard-ask, design/bit-tests.md) the flag tests of the target conditions: a bitwise `a & b` (`&=`) a target
// condition holds, or one a local it reads holds in its declaration or an assignment in the unit (`const isIndex = usage
// & Flags.INDEX; ... if (isIndex && isStorage)`), READ_HOPS deep. The test is true only on a bit both sides share,
// and the flag side is most often a constant the unit does not write as a literal (a host's or a module's flag table), so
// no literal of the unit, no boundary and no compared value meets it. Each non-literal side is followed to what it reads
// (subjectsOf: a parameter by its index, a member by its name): `{ param }` or `{ key }`, BIT_TESTS at most. changesOf
// `bits` sets such a leaf to every bit (BIT_VALUES), as a meet change. Syntax only. LEAN_BREAK=bit-tests: none
export const BIT_ALL = 0x7fffffff, BIT_VALUES = [-1, BIT_ALL], BIT_TESTS = 8; // every bit (ToInt32 all ones), and every bit but the sign (a leaf a test also needs positive)
export function bitTests(conds, unitNode) {
  if (broken('bit-tests') || !conds.length || !unitNode) return [];
  const params = new Map(); (unitNode.parameters ?? []).forEach((p, i) => { if (ts.isIdentifier(p.name)) params.set(p.name.text, i); });
  const out = [], add = (t) => { if (out.length < BIT_TESTS && !out.some((x) => x.param === t.param && x.key === t.key)) out.push(t); };
  const isBitAnd = (n) => ts.isBinaryExpression(n) && (n.operatorToken.kind === ts.SyntaxKind.AmpersandToken || n.operatorToken.kind === ts.SyntaxKind.AmpersandEqualsToken);
  const bits = (e) => { const f = (n) => { if (isBitAnd(n)) for (const x of [n.left, n.right]) if (literalOf(x) === undefined) for (const t of subjectsOf(x, unitNode, params)) if (t.param !== undefined || (t.key !== undefined && !SKIP_MEMBERS.has(t.key))) add(t.param !== undefined ? { param: t.param } : { key: t.key }); if (!ts.isFunctionLike(n)) ts.forEachChild(n, f); }; f(e); };
  const names = (e) => { const acc = new Set(); const f = (n) => { if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) acc.add(n.text); if (!ts.isFunctionLike(n)) ts.forEachChild(n, f); }; f(e); return acc; };
  const seen = new Set();
  const follow = (name, d) => {
    if (d > READ_HOPS || seen.has(name) || params.has(name)) return;
    seen.add(name);
    const holds = (n) => {
      const init = ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name ? n.initializer : ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && n.left.text === name ? n.right : null;
      if (init) { bits(init); for (const x of names(init)) follow(x, d + 1); }
      if (n === unitNode || !ts.isFunctionLike(n)) ts.forEachChild(n, holds);
    };
    holds(unitNode);
  };
  for (const c of conds) { bits(c); for (const x of names(c)) follow(x, 1); }
  return out;
}
// (lane hs-guard-shapes, design/hs-guard-shapes-own-keys.md) the keys a target condition tests an object for owning: an
// own-property test whose key is a string literal, in any of its spellings: a call of a function named `hasOwn`,
// `hasOwnProperty` or `…HasOwnProperty` (`Object.hasOwn(o, 'k')`, `o.hasOwnProperty('k')`, a primordial
// `ObjectPrototypeHasOwnProperty(o, 'k')`, `Object.prototype.hasOwnProperty.call(o, 'k')`), `Reflect.has(o, 'k')`, and
// `'k' in o`. The test reads the key's presence and nothing of its value, so neither a literal of the unit nor a field
// of the declared type reaches it: an object of the input that lacks the key takes it, one that holds it loses it
// (changesOf `owns`). Syntax only. LEAN_BREAK=hs-guard-shapes-own-keys: none
const OWN_TEST = /^(hasOwn|hasOwnProperty|\w*HasOwnProperty)$/;
const calleeName = (c) => { c = unparen(c); return c && ts.isIdentifier(c) ? c.text : c && ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.name) ? c.name.text : null; };
export function ownKeys(conds) {
  if (broken('hs-guard-shapes-own-keys')) return [];
  const out = new Set();
  const visit = (n) => {
    if (ts.isCallExpression(n)) {
      let name = calleeName(n.expression);
      const c = unparen(n.expression);
      if (name === 'call' && ts.isPropertyAccessExpression(c)) name = calleeName(c.expression); // `….hasOwnProperty.call(o, 'k')`
      const reflect = name === 'has' && ts.isPropertyAccessExpression(c) && calleeName(c.expression) === 'Reflect';
      const k = n.arguments.at(-1);
      if ((OWN_TEST.test(name ?? '') || reflect) && k && ts.isStringLiteralLike(k)) out.add(k.text);
    }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InKeyword && ts.isStringLiteralLike(unparen(n.left))) out.add(unparen(n.left).text);
    if (!ts.isFunctionLike(n)) ts.forEachChild(n, visit);
  };
  for (const c of conds) visit(c);
  return [...out];
}
// (lane hs-paired-leaves, design/hs-paired-leaves.md) the relations a target condition expresses between two reads: a
// lookup of one text in another (compared.mjs lookupOf: `s.indexOf(x)`, `s.includes(x)`, `s.startsWith(x)`, `s.endsWith(x)`,
// `s.lastIndexOf(x)`, their primordial forms `StringPrototypeIndexOf(s, x)`) and an equality `a === b` (`!==`, `==`, `!=`),
// neither side a literal. One leaf at a time never meets such a relation when the draws make both reads apart, and the
// meets (meetValues) meet only a pair a run recorded: a relation behind a truth test of one of its reads (`message &&
// StringPrototypeIndexOf(stack, message)`) never runs on the draws that leave the read falsy. Each read is followed to the
// keys it is read under (readKeysOf: a member's name, a call's `m()`, a local's declarations and assignments in the unit, a
// function of the unit's own file to what its returns read), and each relation carries the texts the unit itself looks up
// in a text (a lookup's literal argument: the ones on the relation's own receiver first): `{ form, a: keys, b: keys,
// texts }`, `a` the receiver's (an equality's left), `b` the argument's. changesOf `pairs` sets both leaves in one change.
// Syntax only. LEAN_BREAK=hs-paired-leaves: none
export const PAIRED_TEXTS = 3, PAIRED_RELATIONS = 8, READ_HOPS = 3;
const isLiteralRead = (e) => { e = stripRead(e); return !e || ts.isStringLiteralLike(e) || ts.isNumericLiteral(e) || ts.isTemplateExpression(e) || e.kind === ts.SyntaxKind.NullKeyword || e.kind === ts.SyntaxKind.TrueKeyword || e.kind === ts.SyntaxKind.FalseKeyword || ts.isVoidExpression(e) || ts.isTypeOfExpression(e) || (ts.isIdentifier(e) && e.text === 'undefined') || (ts.isPrefixUnaryExpression(e) && ts.isNumericLiteral(e.operand)); };
const TEXT_FORMS = new Set(['indexOf', 'includes', 'lastIndexOf', 'startsWith', 'endsWith']);
const textLookup = (lk) => !!lk && TEXT_FORMS.has(lk.name) && (!lk.primordial || lk.primordial === 'String'); // a lookup that may be of a text: the method form, or a String primordial
// the keys a read is answered under: a member's name, a call's `m()`, a local's (its declarations and assignments in the
// function `scope`), an own-file function's returns (`units`: topLevelFunctions of the file), READ_HOPS deep
function readKeysOf(e, scope, units, d = 0, seen = new Set()) {
  e = stripRead(e);
  const out = new Set();
  if (!e || d > READ_HOPS) return out;
  const k = readKeyOf(e);
  if (k && !(ts.isCallExpression(e) && ts.isIdentifier(unparen(e.expression)) && units.has(unparen(e.expression).text))) out.add(k);
  if (ts.isCallExpression(e) && ts.isIdentifier(unparen(e.expression)) && units.has(unparen(e.expression).text) && !seen.has(unparen(e.expression).text)) { // an own-file function: what its returns read
    const name = unparen(e.expression).text, u = units.get(name), fn = u && (u.node ?? u.fn); seen.add(name);
    if (fn) { const rets = (n) => { if (ts.isReturnStatement(n) && n.expression) for (const x of readKeysOf(n.expression, fn, units, d + 1, seen)) out.add(x); if (n === fn || !ts.isFunctionLike(n)) ts.forEachChild(n, rets); }; rets(fn); }
  }
  if (ts.isIdentifier(e) && scope && !seen.has(`${e.text}@${scope.pos}`)) { // a local: what its declarations and assignments hold
    seen.add(`${e.text}@${scope.pos}`);
    const holds = (n) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === e.text && n.initializer) for (const x of readKeysOf(n.initializer, scope, units, d + 1, seen)) out.add(x); if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && n.left.text === e.text) for (const x of readKeysOf(n.right, scope, units, d + 1, seen)) out.add(x); if (n === scope || !ts.isFunctionLike(n)) ts.forEachChild(n, holds); };
    holds(scope);
  }
  if (ts.isConditionalExpression(e)) for (const x of [e.whenTrue, e.whenFalse]) for (const y of readKeysOf(x, scope, units, d + 1, seen)) out.add(y);
  if (ts.isBinaryExpression(e) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(e.operatorToken.kind)) for (const x of [e.left, e.right]) for (const y of readKeysOf(x, scope, units, d + 1, seen)) out.add(y);
  return out;
}
export function readRelations(conds, unitNode, sf) {
  if (broken('hs-paired-leaves') || !conds.length || !unitNode) return [];
  const units = topLevelFunctions(sf), rels = [];
  const visit = (n) => {
    const lk = ts.isCallExpression(n) ? lookupOf(n) : null;
    if (textLookup(lk) && !isLiteralRead(lk.receiver) && !isLiteralRead(lk.argument)) rels.push({ form: lk.name, a: lk.receiver, b: lk.argument });
    if (ts.isBinaryExpression(n) && MEET_OPS.has(n.operatorToken.kind) && !isLiteralRead(n.left) && !isLiteralRead(n.right)) rels.push({ form: 'equal', a: n.left, b: n.right });
    if (!ts.isFunctionLike(n)) ts.forEachChild(n, visit);
  };
  for (const c of conds) visit(c);
  if (!rels.length) return [];
  // the texts the unit looks up in a text: each lookup's literal argument, those on the relation's receiver (its text) first
  const looked = [];
  const lits = (n) => { const lk = ts.isCallExpression(n) ? lookupOf(n) : null; if (textLookup(lk)) { const x = stripRead(lk.argument); if (x && ts.isStringLiteralLike(x) && x.text && !looked.some((y) => y.text === x.text && y.on === lk.receiver.getText(sf))) looked.push({ text: x.text, on: stripRead(lk.receiver).getText(sf) }); } ts.forEachChild(n, lits); };
  lits(unitNode);
  const out = [];
  for (const r of rels) {
    const a = [...readKeysOf(r.a, unitNode, units)].slice(0, 16), b = [...readKeysOf(r.b, unitNode, units)].slice(0, 16);
    if (!a.length || !b.length) continue;
    const on = stripRead(r.a).getText(sf);
    const texts = [...new Set([...looked.filter((x) => x.on === on), ...looked.filter((x) => x.on !== on)].map((x) => x.text))].slice(0, PAIRED_TEXTS);
    if (!out.some((x) => x.form === r.form && JSON.stringify(x.a) === JSON.stringify(a) && JSON.stringify(x.b) === JSON.stringify(b))) out.push({ form: r.form, a, b, texts });
  }
  return out.slice(0, PAIRED_RELATIONS);
}
// (lane hs-truth-keys, design/hs-truth-keys.md) the member names a target condition tests for truth: the condition
// itself, an operand of its `&&`, `||` or `!`, read as `x.k` or `x['k']` (`if (texture.isCompressedTexture)`,
// `o.flag && …`). A leaf at such a key whose type gives it no truthy value (changesOf `truths`) takes one. Syntax only
const conditionAt = (node, a, b) => { let hit = null; const f = (n) => { if (hit) return; if (n.pos === a && n.end === b) { hit = n; return; } if (n.pos <= a && b <= n.end) ts.forEachChild(n, f); }; f(node); return hit; };
const TRUTH_OPS = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken]);
export function truthKeys(conds) {
  const out = new Set();
  const visit = (e) => {
    e = unparen(e);
    if (!e) return;
    if (ts.isBinaryExpression(e) && TRUTH_OPS.has(e.operatorToken.kind)) { visit(e.left); visit(e.right); return; }
    if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.ExclamationToken) { visit(e.operand); return; }
    if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) out.add(e.name.text);
    else if (ts.isElementAccessExpression(e) && ts.isStringLiteralLike(e.argumentExpression)) out.add(e.argumentExpression.text);
  };
  for (const c of conds) visit(c);
  return [...out];
}
// (lane hs-compared-members, design/hs-compared-members.md) the members a target condition compares with a literal or a
// type, and the values that decide each comparison: `x.k === L` (`!==`, `==`, `!=`; a `switch` on it with each case's
// literal) L; `typeof x.k === 'T'` a value of T (one the condition compares x.k with, else a string or number literal of
// the target conditions, else `'lean'`/1, `true`, `{}`); `[L1, L2].includes(x.k)`, `new Set([...]).has(x.k)` (the list
// or Set inline or a const of the file) its elements; `x.k.startsWith(L)`, `endsWith(L)`, `includes(L)` L; `x.k < N`
// (`<=`, `>`, `>=`, either side) N, N - 1, N + 1; `Array.isArray(x.k)` `[]`; a predicate `is…(x.k)` by its name (`isArray`
// `[]`, `isString` a string, `isNumber`/`isFinite`/`isInteger` a number, `isBoolean` true, any other `is…` `{}`). The
// compared read is followed to what it reads (subjectsOf): a member by its name (`x.k`, `x['k']`, a pattern's or a
// destructuring's `{ k }`), a parameter by its index, through the unit's locals, `?:`, `??`, `||`, `&&`, and text
// transforms that keep a literal (`String(…)`, `trim…`, `toString`, `valueOf`, `normalize`; `toLowerCase`/`toUpperCase`
// only for a literal they leave as it is). Each as `{ key, values }` or `{ param, values }`, in source order, MEMBER_KEYS
// at most, MEMBER_VALUES values each. The input's declared type need not name the member: changesOf `members` sets it
// where the type says nothing (an opaque leaf, a dictionary's value, a reads-shaped record). Syntax only.
// LEAN_BREAK=hs-compared-members: none
export const MEMBER_KEYS = 16, MEMBER_VALUES = 4;
export const VALUE_TESTS = 16; // the value expressions of target lines read for their tests at most (design/w9g32-value-tests.md)
const TEXT_KEEPS = new Set(['trim', 'trimStart', 'trimEnd', 'trimLeft', 'trimRight', 'toString', 'valueOf', 'normalize']);
const CASE_FOLDS = { toLowerCase: 'lower', toLocaleLowerCase: 'lower', toUpperCase: 'upper', toLocaleUpperCase: 'upper' };
const TYPEOF_TAGS = new Set(['string', 'number', 'boolean', 'object', 'function', 'undefined', 'symbol', 'bigint']);
const SKIP_MEMBERS = new Set(['length', 'constructor', '__proto__', 'prototype']); // a list's or a text's own length, the class reads (classTests): no member a move sets
const literalOf = (e) => { e = stripRead(e); if (!e) return undefined; if (ts.isStringLiteralLike(e)) return e.text; if (ts.isNumericLiteral(e)) return Number(e.text); if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand)) return -Number(e.operand.text); if (e.kind === ts.SyntaxKind.TrueKeyword) return true; if (e.kind === ts.SyntaxKind.FalseKeyword) return false; return undefined; };
// the literal elements of a list or a Set written inline, or held by a const of the unit or of its file
const listedOf = (e, unitNode, sf, d = 0) => {
  e = stripRead(e);
  if (!e || d > 2) return null;
  const all = (xs) => { const vs = xs.map(literalOf); return vs.length && vs.every((v) => v !== undefined) ? vs : null; };
  if (ts.isArrayLiteralExpression(e)) return all([...e.elements]);
  if (ts.isNewExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'Set' && e.arguments?.length === 1) return listedOf(e.arguments[0], unitNode, sf, d + 1);
  if (ts.isIdentifier(e)) {
    let hit = null;
    const find = (n) => { if (hit) return; if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === e.text && n.initializer && ts.isVariableDeclarationList(n.parent) && (n.parent.flags & ts.NodeFlags.Const)) { hit = n.initializer; return; } if (n === sf || n === unitNode || !ts.isFunctionLike(n)) ts.forEachChild(n, find); };
    if (unitNode) find(unitNode); if (!hit && sf) for (const s of sf.statements) if (ts.isVariableStatement(s)) find(s);
    return hit ? listedOf(hit, unitNode, sf, d + 1) : null;
  }
  return null;
};
// what a compared read reads: [{ key } | { param }], each with the case fold a transform on the way applies (or null)
function subjectsOf(e, scope, params, d = 0, seen = new Set(), fold = null) {
  e = stripRead(e);
  const out = [], add = (s) => { if (!out.some((x) => x.key === s.key && x.param === s.param && x.fold === s.fold)) out.push(s); }, more = (x, f = fold) => { for (const s of subjectsOf(x, scope, params, d + 1, seen, f)) add(s); };
  if (!e || d > READ_HOPS) return out;
  if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) add({ key: e.name.text, fold });
  else if (ts.isElementAccessExpression(e)) { const a = stripRead(e.argumentExpression); if (a && ts.isStringLiteralLike(a)) add({ key: a.text, fold }); }
  else if (ts.isCallExpression(e)) {
    const c = unparen(e.expression);
    if (ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.name) && (TEXT_KEEPS.has(c.name.text) || CASE_FOLDS[c.name.text])) more(c.expression, CASE_FOLDS[c.name.text] ?? fold);
    else if (ts.isIdentifier(c) && c.text === 'String' && e.arguments.length === 1) more(e.arguments[0]);
  } else if (ts.isConditionalExpression(e)) { more(e.whenTrue); more(e.whenFalse); }
  else if (ts.isBinaryExpression(e) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(e.operatorToken.kind)) { more(e.left); more(e.right); }
  else if (ts.isIdentifier(e) && scope && !seen.has(e.text)) {
    seen.add(e.text);
    if (params.has(e.text)) add({ param: params.get(e.text), fold });
    const holds = (n) => {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === e.text && n.initializer) more(n.initializer);
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && n.left.text === e.text) more(n.right);
      if (ts.isBindingElement(n) && ts.isIdentifier(n.name) && n.name.text === e.text && !n.dotDotDotToken && ts.isObjectBindingPattern(n.parent)) { const k = n.propertyName ? (ts.isIdentifier(n.propertyName) || ts.isStringLiteralLike(n.propertyName) ? n.propertyName.text : null) : n.name.text; if (k) add({ key: k, fold }); } // a pattern's member, a parameter's or a declaration's
      if (n === scope || !ts.isFunctionLike(n)) ts.forEachChild(n, holds);
    };
    holds(scope);
  }
  return out;
}
export function comparedMembers(conds, unitNode, sf, near = { strings: [], numbers: [] }) {
  if (broken('hs-compared-members') || !conds.length || !unitNode) return [];
  const params = new Map(); (unitNode.parameters ?? []).forEach((p, i) => { if (ts.isIdentifier(p.name)) params.set(p.name.text, i); });
  const entries = []; // { key | param, fold, values: [{ value } | { type }] }, in source order
  const put = (x, vals) => {
    for (const s of subjectsOf(x, unitNode, params)) {
      if (s.key !== undefined && (SKIP_MEMBERS.has(s.key) || Object.hasOwn(Object.prototype, s.key))) continue;
      let en = entries.find((y) => y.key === s.key && y.param === s.param);
      if (!en) { if (entries.length >= MEMBER_KEYS) continue; en = { ...(s.key !== undefined ? { key: s.key } : { param: s.param }), values: [] }; entries.push(en); }
      for (const v of vals) {
        if (typeof v.value === 'string' && s.fold && v.value !== (s.fold === 'lower' ? v.value.toLowerCase() : v.value.toUpperCase())) continue; // a fold that changes the literal: no value of the input meets it
        if (!en.values.some((y) => JSON.stringify(y) === JSON.stringify(v))) en.values.push(v);
      }
    }
  };
  const byName = (name) => { if (/^is(Array|List)$/.test(name)) return { value: [] }; if (/^is(String|Text)$/.test(name)) return { type: 'string' }; if (/^is(Number|Finite|Integer|SafeInteger)$/.test(name)) return { type: 'number' }; if (name === 'isBoolean') return { value: true }; if (/^is(Function|Callable|NaN|Nil|Null|Undefined|Defined|Empty|Nullish)/.test(name)) return null; return /^is[A-Z]/.test(name) ? { value: {} } : null; };
  const visit = (n) => {
    if (ts.isBinaryExpression(n) && MEET_OPS.has(n.operatorToken.kind)) for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) {
      const L = literalOf(b), x = stripRead(a);
      if (L === undefined || !x) continue;
      if (ts.isTypeOfExpression(x)) { if (typeof L === 'string' && ['string', 'number', 'boolean', 'object'].includes(L)) put(x.expression, [L === 'boolean' ? { value: true } : L === 'object' ? { value: {} } : { type: L }]); }
      else put(x, [{ value: L }]);
    }
    if (ts.isBinaryExpression(n) && BOUND_OPS.has(n.operatorToken.kind)) for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) { const N = literalOf(b); if (typeof N === 'number' && Number.isFinite(N)) put(a, [N, N - 1, N + 1].map((value) => ({ value }))); }
    if (ts.isCallExpression(n)) {
      const c = unparen(n.expression), name = calleeName(n.expression), arg = n.arguments[0];
      if (arg && ts.isPropertyAccessExpression(c) && ['includes', 'has', 'indexOf'].includes(name)) { const xs = listedOf(c.expression, unitNode, sf); if (xs) put(arg, xs.map((value) => ({ value }))); }
      if (arg && ts.isPropertyAccessExpression(c) && ['startsWith', 'endsWith', 'includes'].includes(name) && !listedOf(c.expression, unitNode, sf)) { const L = literalOf(arg); if (typeof L === 'string') put(c.expression, [{ value: L }]); }
      if (arg && name === 'isArray' && ts.isPropertyAccessExpression(c) && calleeName(c.expression) === 'Array') put(arg, [{ value: [] }]);
      else if (arg && name && n.arguments.length <= 2 && !(ts.isPropertyAccessExpression(c) && ['Array', 'Object', 'Reflect'].includes(calleeName(c.expression)))) { const v = byName(name); if (v) put(arg, [v]); }
    }
    if (!ts.isFunctionLike(n)) ts.forEachChild(n, visit);
  };
  for (const c of conds) {
    visit(c);
    const sw = c.parent; // a switch on the read: each case's literal (the condition is the switch's expression)
    if (sw && ts.isSwitchStatement(sw) && sw.expression === c) put(c, sw.caseBlock.clauses.filter(ts.isCaseClause).map((cl) => literalOf(cl.expression)).filter((v) => v !== undefined).map((value) => ({ value })));
  }
  // a `typeof` value: none where the condition compares the read with a value of that type, else the target conditions'
  const strings = near.strings.filter((s) => s && !TYPEOF_TAGS.has(s)), numbers = near.numbers.filter((x) => Number.isFinite(x));
  return entries.map((en) => {
    const vs = [];
    for (const v of en.values) {
      if (v.type === undefined) { if (!vs.some((y) => JSON.stringify(y) === JSON.stringify(v.value))) vs.push(v.value); continue; }
      if (en.values.some((y) => y.type === undefined && typeof y.value === v.type)) continue;
      const x = v.type === 'string' ? strings[0] ?? 'lean' : numbers[0] ?? 1;
      if (!vs.some((y) => Object.is(y, x))) vs.push(x);
    }
    const { values, ...at } = en;
    return { ...at, values: vs.slice(0, MEMBER_VALUES) };
  }).filter((en) => en.values.length);
}
// (lane hs-pass-bounded, design/hs-pass-bounded.md) the tests that decide a value a target condition reads: a target
// condition reads a local (`pairedItemData === undefined`) whose declaration or assignment in the unit is a `?:` (its
// test decides which arm the local holds) or an `&&`/`||` (its left operand decides) — `const p = item.pairedItem &&
// typeof item.pairedItem === 'object' ? … : undefined` — so the target's outcome is decided by a test no target names,
// and its compared members (comparedMembers) are those that move the target. The locals the tests' arms read are
// followed in turn, READ_HOPS deep; DECIDING_TESTS at most, in source order. Syntax only. The pair path's plan only
// (searchPlan). LEAN_BREAK=hs-pass-bounded-deciding: none
export const DECIDING_TESTS = 16;
const DECIDING_OPS = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken]);
export function decidingTests(conds, unitNode) {
  if (broken('hs-pass-bounded-deciding') || !conds.length || !unitNode) return [];
  const out = [], seen = new Set();
  const namesIn = (n, acc = new Set()) => { if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) acc.add(n.text); if (!ts.isFunctionLike(n)) ts.forEachChild(n, (m) => { namesIn(m, acc); }); return acc; }; // (forEachChild stops at a callback's truthy result)
  const testsOf = (e, d) => {
    e = stripRead(e);
    if (!e) return;
    if (ts.isConditionalExpression(e)) { if (!out.includes(e.condition)) out.push(e.condition); testsOf(e.whenTrue, d); testsOf(e.whenFalse, d); for (const x of namesIn(e.whenTrue, namesIn(e.whenFalse))) follow(x, d + 1); }
    else if (ts.isBinaryExpression(e) && DECIDING_OPS.has(e.operatorToken.kind)) { if (!out.includes(e.left)) out.push(e.left); testsOf(e.right, d); for (const x of namesIn(e.right)) follow(x, d + 1); }
    else if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) { testsOf(e.left, d); testsOf(e.right, d); }
    else if (ts.isIdentifier(e)) follow(e.text, d + 1);
  };
  const follow = (name, d) => {
    if (d > READ_HOPS || seen.has(name)) return;
    seen.add(name);
    const holds = (n) => {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name && n.initializer) testsOf(n.initializer, d);
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && n.left.text === name) testsOf(n.right, d);
      if (n === unitNode || !ts.isFunctionLike(n)) ts.forEachChild(n, holds);
    };
    holds(unitNode);
  };
  for (const c of conds) for (const x of namesIn(c)) follow(x, 1);
  return out.slice(0, DECIDING_TESTS);
}
// the compared members of the tests that decide the target conditions' locals (decidingTests), for the side of `sf`
// whose targets are `targets` (`<k>T` / `<k>F`, unitBranches), joined to the side's own entries: a key the side holds
// gains the new values, MEMBER_VALUES at most; MEMBER_KEYS entries at most
function decidedMembers(sf, unit, table, targets, own, near) {
  const u = (broken('implicit-ctor-plan') ? topLevelFunctions(sf).get(unit) : unitNamed(sf, unit)), node = u && (u.node ?? u.fn);
  if (!node || broken('hs-pass-bounded-deciding')) return own;
  const ks = new Set(targets.map((t) => Number(t.slice(0, -1))));
  const conds = table.filter((e) => ks.has(e.k)).map((e) => conditionAt(node, e.cs, e.ce)).filter(Boolean);
  const extra = comparedMembers(decidingTests(conds, node), node, sf, near);
  if (!extra.length) return own;
  const out = own.map((m) => ({ ...m, values: [...m.values] }));
  for (const m of extra) {
    const en = out.find((x) => x.key === m.key && x.param === m.param);
    if (!en) { if (out.length < MEMBER_KEYS) out.push(m); continue; }
    for (const v of m.values) if (en.values.length < MEMBER_VALUES && !en.values.some((y) => JSON.stringify(y) === JSON.stringify(v))) en.values.push(v);
  }
  return out;
}
// (lane w9bf, design/w9bf-reach-limits.md) The loops of a unit that hold a changed line, each with the collection that
// drives it read as a chain from a parameter (`for (const x of p.items)`, `for (i = 0; i < p.items.length; i++)`, a
// while on `i < xs.length`) and the counts it should reach: each number a condition inside the loop compares on the way
// to the changed line (`if (i >= 8)`, `seen % 6 === 0`): one past it first, then it, then two past it; none such, 3 and 6. The input search
// grows the drawn collection to those lengths (changesOf `grow`): a changed line in an iteration past the drawn length
// runs. Syntax only. LEAN_BREAK=reach-loop-depth: no loop is read
export function loopsOf(sf, node, changed) {
  if (broken('reach-loop-depth') || !node || !changed || !(changed.size || changed.gaps?.length)) return [];
  const params = new Map((node.parameters ?? []).map((p, k) => [ts.isIdentifier(p.name) ? p.name.text : null, k]).filter(([n]) => n));
  const lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1;
  const holds = (n) => { const a = lineOf(n.getStart(sf)), b = lineOf(n.end); for (const L of changed) if (L >= a && L <= b) return true; return !!changed.gaps?.some(([p, q]) => a <= p && q <= b); };
  const chainOf = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e))) e = e.expression; if (!e) return null; if (ts.isIdentifier(e)) return params.has(e.text) ? [params.get(e.text)] : null; if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { const c = chainOf(e.expression); return c && c.length < 6 ? [...c, e.name.text] : null; } if (ts.isElementAccessExpression(e) && ts.isNumericLiteral(e.argumentExpression)) { const c = chainOf(e.expression); return c && c.length < 6 ? [...c, Number(e.argumentExpression.text)] : null; } return null; };
  const lengthOf = (c) => { if (!c || !ts.isBinaryExpression(c)) return null; for (const side of [c.left, c.right]) { let e = side; if (ts.isBinaryExpression(e) && [ts.SyntaxKind.MinusToken, ts.SyntaxKind.PlusToken].includes(e.operatorToken.kind)) e = e.left; if (ts.isPropertyAccessExpression(e) && e.name.text === 'length') return chainOf(e.expression); } return null; };
  const out = [];
  const visit = (n) => {
    if (n !== node && ts.isFunctionLike(n)) return;
    if ((ts.isForOfStatement(n) || ts.isForStatement(n) || ts.isWhileStatement(n)) && holds(n.statement)) {
      const at = ts.isForOfStatement(n) ? chainOf(n.expression) : lengthOf(ts.isForStatement(n) ? n.condition : n.expression);
      if (at && at.length >= 1) {
        const counts = new Set();
        const nums = (m) => { if (ts.isIfStatement(m) || ts.isConditionalExpression(m) || ts.isWhileStatement(m)) { const c = ts.isConditionalExpression(m) ? m.condition : m.expression; const body = ts.isConditionalExpression(m) ? m : m; if (holds(body)) { const lit = (x) => { if (ts.isNumericLiteral(x)) { const v = Number(x.text); if (Number.isInteger(v) && v > 0 && v <= 256) counts.add(v); } ts.forEachChild(x, lit); }; lit(c); } } if (!(m !== n.statement && ts.isFunctionLike(m))) ts.forEachChild(m, nums); };
        nums(n.statement);
        const to = new Set(); for (const d of [1, 0, 2]) for (const v of (counts.size ? counts : new Set([3, 6]))) if (v + d <= 256) to.add(v + d); // one past first: `i >= K` and `n % K` meet the count at K + 1, `i > K` at K + 2
        out.push({ at, to: [...to].slice(0, 9) });
      }
    }
    ts.forEachChild(n, visit);
  };
  if (node.body) visit(node.body);
  return out.slice(0, 4);
}
// the probes of one side's file (design/w9i-reach.md): its branch table and its changed statements, kept per file pair
// so every unit of the pair compiles the same probes (the loader's compile cache keys on them). With `reach`, a branch
// is probed only inside a top-level function a changed line falls in (or when it touches one): an unchanged callee's
// conditions are no target of any unit, and a probe in its loops is time
const sideFiles = new Map();
function sideProbes(file, tag, sf, changed, reach, index = null, calleeSpans = [], headKeys = null) {
  const table = branchTable(sf);
  const statements = reach ? reachTable(sf, changed, table, headKeys) : [];
  const side = tag === 'P' ? 'parent' : 'candidate';
  const reachHunks = index ? statements.map((r) => index.ofLines(side, r.changedOwn)) : statements.map(() => []); // per changed statement, its hunks (design/w9cw-hunk-witnesses.md)
  const branchHunks = index ? table.map((e) => [...new Set([...index.ofRange(side, e.cond, changed), ...Object.values(e.arms).flatMap((rs) => rs.flatMap((r) => index.ofRange(side, r, changed)))])]) : table.map(() => []); // per branch, the hunks its condition or arms hold
  let meets = [];
  if (reach) {
    const spans = [...topLevelFunctions(sf).values()].map((u) => u.node ?? u.fn).filter(Boolean).map((n) => [n.getStart(sf), n.end, sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, sf.getLineAndCharacterOfPosition(n.end).line + 1]).filter(([, , a, b]) => touches([a, b], changed));
    for (const e of table) e.probe = spans.some(([a, b]) => e.start >= a && e.end <= b) || touches(e.cond, changed) || Object.values(e.arms).some((rs) => rs.some((r) => touches(r, changed)));
    if (!broken('w9bm-meet')) meets = meetTable(sf, [...spans, ...calleeSpans], changed); // (lane hs-meet-callees) and the functions of this file the changed ones call (calleeSpans)
  }
  return { tag, table, reach: statements, meets, keys: probeKeys(tag, table, statements), reachHunks, branchHunks, catchTries: catchTries(sf, changed), changedStatements: changedStatements(sf, changed) };
}

// (the lead, design/reach-gates.md) the simple statements that hold a changed line, as line spans: a world
// call made while one of them runs (by it, or by a function it calls) is one the world search may make fail (fake.mjs
// faultDraw, run.mjs catchMove), as a call of a try block whose catch holds a change is. Two effects in another order,
// an effect moved past an exit, a cleanup dropped: when the calls complete both sides may end alike, and the change
// shows when one of them throws (`store = s; subscribe(s)` against `subscribe(s); store = s`: the store is set or not
// when subscribe fails). The seeded faults reach that call by chance, one time in twelve on the even inputs.
// Syntax only, each side its own changed lines. LEAN_BREAK=changed-statement-faults: none
export function changedStatements(sf, changed) {
  if (broken('changed-statement-faults') || !changed || !(changed.size || changed.gaps?.length)) return [];
  const out = [], names = new Set(), lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1;
  // and the simple statement before and after it in its block: a line moved across a statement is a change of the
  // order of the two (the diff names the moved line alone: `store = s;` moved below `subscribe(s);`), and a line added
  // or removed beside a call changes what is done when that call fails
  const simple = (n) => ts.isExpressionStatement(n) || ts.isVariableStatement(n) || ts.isReturnStatement(n) || ts.isThrowStatement(n);
  const took = new Set(), take = (n) => { if (took.has(n)) return; took.add(n); out.push([lineOf(n.getStart(sf)), lineOf(n.end)]); callees(n); };
  const callees = (n) => { if (ts.isCallExpression(n)) { const c = n.expression; if (ts.isIdentifier(c)) names.add(c.text); else if (ts.isPropertyAccessExpression(c) && c.expression.kind === ts.SyntaxKind.ThisKeyword) names.add(c.name.text); } ts.forEachChild(n, callees); };
  const walk = (n) => {
    if (simple(n)) { const r = [lineOf(n.getStart(sf)), lineOf(n.end)]; if (touches(r, changed)) { take(n); const ss = n.parent && (ts.isBlock(n.parent) || ts.isSourceFile(n.parent) || ts.isCaseClause(n.parent) || ts.isDefaultClause(n.parent) || ts.isModuleBlock(n.parent)) ? n.parent.statements : null, k = ss ? ss.indexOf(n) : -1; if (k > 0 && simple(ss[k - 1])) take(ss[k - 1]); if (k >= 0 && k + 1 < ss.length && simple(ss[k + 1])) take(ss[k + 1]); } }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  // the functions of this file a changed statement calls by name (a function, a method of the class, a constant holding
  // a function), one step: a call the world answers inside one of them is made while the changed statement runs
  const bodies = (n) => {
    const name = (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) && n.name && ts.isIdentifier(n.name) ? n.name.text : ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)) ? n.name.text : null;
    if (name && names.has(name)) out.push([lineOf(n.getStart(sf)), lineOf(n.end)]);
    ts.forEachChild(n, bodies);
  };
  if (names.size) bodies(sf);
  return out;
}

// (lane w9eo, design/w9eo-hard-guards.md) the try blocks whose catch clause holds a changed line, as line spans: a world
// call such a block makes is one the world search may make fail (fake.mjs faultDraw, run.mjs catchMove), since only a
// throw inside the block runs the changed handler and the seeded faults (one call in twelve) reach it by chance alone.
// Syntax only, each side its own changed lines. LEAN_BREAK=w9eo-catch-faults: none
export function catchTries(sf, changed) {
  if (broken('w9eo-catch-faults') || !changed || !(changed.size || changed.gaps?.length)) return [];
  const out = [], lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1;
  const walk = (n) => {
    if (ts.isTryStatement(n) && n.catchClause && touches([lineOf(n.catchClause.getStart(sf)), lineOf(n.catchClause.end)], changed)) out.push([lineOf(n.tryBlock.getStart(sf)), lineOf(n.tryBlock.end)]);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return out;
}

// ----- the meets (design/w9bm-world-decided.md): an equality whose two sides the draws make apart -----
// A gate such as `row.owner !== owner`, `next.path !== this.started?.path` or `found.get(item.id)` compares two values
// that come from different draws: a field of what the world answered against an argument, a value the unit computes
// against a field of its receiver, an argument looked up among the keys of a collection built from the world's rows.
// Each draw makes them apart, so the gate falls the same way on every input. The meet sites are every `===`, `!==`,
// `==`, `!=` and every one-argument `.get`, `.has`, `.includes`, `.indexOf` call inside a top-level function a changed
// line falls in; the probe (`state.m`) hands both values back unchanged and records, while the search runs, the
// primitive pairs that did not meet (for a lookup: the argument and the collection's first primitive keys or elements)
const MEET_OPS = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
const MEET_LOOKUPS = new Set(['get', 'has', 'includes', 'indexOf']);
// (the lead, design/list-receivers.md) the list methods that take a callback: what they are called on is a list
const LIST_CALLBACKS = new Set(['filter', 'map', 'flatMap', 'forEach', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex', 'reduce', 'reduceRight']);
const FROM_LOOKUPS = new Set(['includes', 'indexOf']); // (lane w9di) the start index a string's or an array's lookup takes (`indexOf(x, from)`)
const CLOCK_NEXT_OPS = new Set([ts.SyntaxKind.SlashToken, ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.PercentToken, ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken]); // (design/survivor-clock-meets.md)
const ABSORB_OPS = new Set([ts.SyntaxKind.AmpersandToken, ts.SyntaxKind.AsteriskToken]);
const BOUND_OPS = new Set([ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken]);
const unparen = (e) => { while (e && ts.isParenthesizedExpression(e)) e = e.expression; return e; };
// (lane m-hard-ask-typeof-kind) the kinds a kind test names, and the names a file declares (a probed bare name must be one)
const KIND_TAGS = new Set(['object', 'string', 'number', 'boolean', 'undefined', 'list']);
// (the lead, design/method-kinds.md) the methods only one primitive kind has, read from the language's own prototypes when
// this module loads (before any code under check runs): a call of one names the kind of its receiver (`x.charAt(i)`: a
// text; `x.toFixed(2)`: a number). A name another built-in prototype holds too (`slice`, `includes`, `at`, `toString`)
// names no kind. The texts' markup methods of the language's annex B (`link`, `bold`, `sub`, ...) are left out: plain
// words a program's own classes use for their methods
const ownMethodsOf = (P) => Object.getOwnPropertyNames(P).filter((k) => k !== 'constructor' && typeof Object.getOwnPropertyDescriptor(P, k)?.value === 'function');
const KIND_HOLDERS = { string: String.prototype, number: Number.prototype };
const OTHER_HOLDERS = [Object.prototype, Array.prototype, Function.prototype, Boolean.prototype, Symbol.prototype, BigInt.prototype, Date.prototype, RegExp.prototype, Map.prototype, Set.prototype, WeakMap.prototype, WeakSet.prototype, Promise.prototype, Error.prototype];
const ANNEX_B_MARKUP = new Set(['anchor', 'big', 'blink', 'bold', 'fixed', 'fontcolor', 'fontsize', 'italics', 'link', 'small', 'strike', 'sub', 'sup']);
const METHOD_KINDS = new Map(Object.entries(KIND_HOLDERS).flatMap(([tag, P]) => ownMethodsOf(P).filter((k) => !ANNEX_B_MARKUP.has(k) && ![...Object.values(KIND_HOLDERS).filter((Q) => Q !== P), ...OTHER_HOLDERS].some((Q) => Object.hasOwn(Q, k))).map((k) => [k, tag])));
export const methodKind = (name) => METHOD_KINDS.get(name) ?? null;
const DECLARED = new WeakMap();
const declaredName = (sf, name) => { let s = DECLARED.get(sf); if (!s) { s = new Set(); const walk = (n) => { if ((ts.isParameter(n) || ts.isVariableDeclaration(n) || ts.isBindingElement(n) || ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isEnumDeclaration(n) || ts.isImportSpecifier(n) || ts.isImportClause(n) || ts.isNamespaceImport(n) || ts.isImportEqualsDeclaration(n)) && n.name && ts.isIdentifier(n.name)) s.add(n.name.text); ts.forEachChild(n, walk); }; walk(sf); DECLARED.set(sf, s); } return s.has(name); };
// (lane m-hard-ask-next-gates) the built-in parsers of the language and the platform, never a package: what each accepts
// and one text it accepts. An answer of the world with no declared type is a handle, and a handle handed to a parser
// throws (`new URL`: Invalid URL; JSON.parse: a SyntaxError) or reads NaN, so the code past the parse never runs. The
// sandbox's own globals are the parsers here (run.mjs parserGlobals), so a parse at any depth of the program is seen:
// a handle handed to one is met (parseMeetOf) and the world's answer at its path takes the parser's text
// (worldMeetChanges), one value more at that meet. JSON's texts are the shapes the unit tests on the parsed value
// (spec.mjs jsonTextsOf), else '{}'. LEAN_BREAK=parser-texts: none, as before
export const PARSERS = {
  url: { accepts: 'an absolute URL, as the address or as the base (new URL)', text: 'https://example.com/' },
  json: { accepts: 'a JSON text (JSON.parse; the json() of a reply body, the Fetch standard)', text: '{}' },
  date: { accepts: 'a date-time string (Date.parse, new Date of one argument)', text: '1970-01-02T00:00:00.000Z' },
  number: { accepts: 'a decimal numeral (Number, parseInt, parseFloat and the Number forms of the two)', text: '1' },
  regexp: { accepts: 'a pattern without a syntax error (new RegExp, RegExp)', text: 'lean' },
  // (lane m-hard-ask-shape-gaps) the language's built-in classes a value is tested against by identity (`x.constructor === C`)
  // or by `instanceof`: the instance the world answers is one the class constructs with the row's arguments (fake.mjs
  // classAnswer `cls:<name>:<arguments>`), none when the row names none: a real one, as a handle with the class's prototype is not (its slots are missing: a method of the class throws)
  Int8Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Uint8Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Uint8ClampedArray: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Int16Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Uint16Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Int32Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Uint32Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Float32Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Float64Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  BigInt64Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  BigUint64Array: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  ArrayBuffer: { accepts: 'an instance of the class, four elements long', instance: true, args: [4] },
  Map: { accepts: 'an instance of the class (constructed with no argument)', instance: true },
  Set: { accepts: 'an instance of the class (constructed with no argument)', instance: true },
  WeakMap: { accepts: 'an instance of the class (constructed with no argument)', instance: true },
  WeakSet: { accepts: 'an instance of the class (constructed with no argument)', instance: true },
  Date: { accepts: 'an instance of the class (constructed with no argument)', instance: true },
  Array: { accepts: 'an instance of the class (constructed with no argument)', instance: true },
  Object: { accepts: 'an instance of the class (constructed with no argument)', instance: true },
};
const builtinInstance = (name) => !broken('builtin-instances') && Object.hasOwn(PARSERS, name) && PARSERS[name].instance === true;
// a class answer's name with the table row's arguments (`Uint16Array:[4]`, fake.mjs classAnswer), the bare name otherwise
export const withArgs = (name) => (builtinInstance(name) && Array.isArray(PARSERS[name].args) ? `${name}:${JSON.stringify(PARSERS[name].args)}` : name);
export const isNativeClass = (C) => { try { return typeof C === 'function' && /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(C)); } catch { return false; } };
export function meetTable(sf, spans, changed = null) { // changed (design/truth-receivers.md "Only a test that guards a change"): the side's changed lines, or null where no unit is changed (every truth test counts)
  const out = [], clockDiffs = [], nextBins = [], fnNodes = []; // (design/survivor-clock-meets.md) the differences, the binaries that may meet them next, the functions between
  const visit = (n) => {
    const s = n.getStart?.(sf) ?? n.pos;
    if (!broken('survivor-clock-meets') && spans.some(([a, b]) => s >= a && n.end <= b)) { if (ts.isFunctionLike(n)) fnNodes.push(n); else if (ts.isBinaryExpression(n) && CLOCK_NEXT_OPS.has(n.operatorToken.kind)) nextBins.push(n); }
    if (spans.some(([a, b]) => s >= a && n.end <= b)) {
      if (ts.isBinaryExpression(n) && MEET_OPS.has(n.operatorToken.kind)) {
        out.push({ k: out.length, key: keyOf(n), kind: 'compare' });
        // a flag or product compared with 0 (`(e.f & DESTROYED) !== 0`, `n * w === 0`): 0 absorbs, so an operand at 0
        // decides it; each operand is probed (`state.mz`) and one the draws made nonzero is met with 0
        if (!broken('w9bm-absorb')) for (const [x, y] of [[n.left, n.right], [n.right, n.left]]) { const lit = unparen(y), e = unparen(x); if (ts.isNumericLiteral(lit) && Number(lit.text) === 0 && ts.isBinaryExpression(e) && ABSORB_OPS.has(e.operatorToken.kind)) out.push({ k: out.length, key: keyOf(e), kind: 'absorb' }); }
      }
      // (p-reach-guards, design/flag-meets.md) a flag test `usage & GPUBufferUsage.INDEX`, `(f.flags & Update) === NoFlags`,
      // `const isIndex = usage & INDEX; if (isIndex && !isStorage)`: its result decides a gate wherever it goes; each operand
      // is held (`state.fl`, `state.fr`) and the result recorded (`state.fe`, run.mjs): flagPairsOf. An `&` an absorb compare
      // already probes (`(x & F) === 0`) keeps that probe. LEAN_BREAK=flag-meets: none
      // (design/survivor-clock-meets.md) a difference (`t.getTime() - Date.now()`): its operands are held (`state.ma`,
      // `state.mb`, run.mjs), so a number the world answered that meets a clock reading there is met with the reading
      else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.MinusToken && !broken('survivor-clock-meets') && !out.some((x) => x.key === keyOf(n))) { out.push({ k: out.length, key: keyOf(n), kind: 'clockdiff' }); clockDiffs.push([n, out.length - 1]); }
      else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandToken && !broken('flag-meets') && !out.some((x) => x.kind === 'absorb' && x.key === keyOf(n))) out.push({ k: out.length, key: keyOf(n), kind: 'flag' });
      // (lane hs-meet-callees) a for-of whose collection the run hands as an empty list: the gates of its body never run;
      // the collection is probed (`state.mo`), the left of `xs ?? []` / `xs || []` (the list the program was handed)
      else if (ts.isForOfStatement(n) && !broken('hs-meet-callees')) { let x = unparen(n.expression); if (ts.isBinaryExpression(x) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(x.operatorToken.kind)) x = unparen(x.left); if (!ts.isArrayLiteralExpression(x)) out.push({ k: out.length, key: keyOf(x), kind: 'loop' }); }
      // (lane hs-meet-kinds, design/hs-meet-kinds.md) an order compare (`<`, `<=`, `>`, `>=`): its boundary meets it. Each
      // side, or each operand of a side that is a sum or a difference (`Date.now() - c.checkedAt < TTL`), is probed with its
      // sign in `L - R` (`state.ro`), the sides by `state.rl`/`state.rr` (run.mjs); boundaryPairOf
      else if (ts.isBinaryExpression(n) && BOUND_OPS.has(n.operatorToken.kind) && !broken('hs-meet-bound')) {
        const ops = [];
        for (const [side, sign] of [[n.left, 1], [n.right, -1]]) { const e = unparen(side); if (ts.isBinaryExpression(e) && [ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken].includes(e.operatorToken.kind)) { ops.push({ node: e.left, sign }); ops.push({ node: e.right, sign: e.operatorToken.kind === ts.SyntaxKind.MinusToken ? -sign : sign }); } else ops.push({ node: side, sign }); }
        out.push({ k: out.length, key: keyOf(n), kind: 'bound', operands: ops.map((o) => ({ key: keyOf(o.node), sign: o.sign })), ...(MEASURE_SEARCH ? { line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1 } : {}) }); /* line (design/search-trace.md "What an order compare held"): the measuring aid alone */
      }
      // (lane m-reach, design/m-reach-class-meets.md) a class test `x instanceof C` whose two sides are names: the probe
      // `state.mr` (run.mjs) is handed both before the test runs, and a handle that is no object of the class meets it
      // (classPairOf). The test's own text stays whole (instances.mjs reads it). LEAN_BREAK=m-reach-class-meets: none
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword && ts.isIdentifier(unparen(n.left)) && ts.isIdentifier(unparen(n.right)) && !broken('m-reach-class-meets')) out.push({ k: out.length, key: keyOf(n), kind: 'class' });
      // (lane m-reach, design/m-reach-absent-members.md) a member a compare or a switch reads (`o.k === X`, `switch (o.k)`):
      // its receiver held as an argument's is (`state.mk`), so a plain input object that lacks the member takes the value the
      // compare met (run.mjs absentMeetChanges). LEAN_BREAK=m-reach-absent-members: none
      if (!broken('m-reach-absent-members') && !broken('hs-meet-callees')) { const sides = ts.isBinaryExpression(n) && (MEET_OPS.has(n.operatorToken.kind) || (BOUND_OPS.has(n.operatorToken.kind) && !broken('absent-bounds'))) ? [n.left, n.right] : ts.isSwitchStatement(n) ? [n.expression] : []; /* (design/absent-bounds.md) an order compare's member read holds its receiver too */ for (const x of sides) { const a = unparen(x); if (ts.isPropertyAccessExpression(a) && !a.questionDotToken && ts.isIdentifier(a.name) && (ts.isIdentifier(a.expression) || ts.isPropertyAccessExpression(a.expression)) && !out.some((y) => y.key === keyOf(a.expression))) out.push({ k: out.length, key: keyOf(a.expression), kind: 'held', name: a.name.text }); } }
      // (design/truth-receivers.md) a member a truth test reads (`o.k && ...`, `o.k || ...`, `if (o.k)`, `o.k ? a : b`,
      // `!o.k`): its receiver probed (`state.mu`, run.mjs), so a primitive or a list the world answered that lacks the
      // member takes the object kind (absentMeetChanges). LEAN_BREAK=truth-receivers: none
      if (!broken('truth-receivers')) { const tests = ts.isBinaryExpression(n) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(n.operatorToken.kind) ? [n.left] : ts.isIfStatement(n) ? [n.expression] : ts.isConditionalExpression(n) ? [n.condition] : ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken ? [n.operand] : []; const guarded = ts.isBinaryExpression(n) ? [n.right] : ts.isIfStatement(n) ? [n.thenStatement, n.elseStatement] : ts.isConditionalExpression(n) ? [n.whenTrue, n.whenFalse] : [n.parent]; const lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1; if (changed && !broken('truth-guards') && !guarded.some((g) => g && touches([lineOf(g.getStart(sf)), lineOf(g.end)], changed))) tests.length = 0; /* (design/truth-receivers.md "Only a test that guards a change") LEAN_BREAK=truth-guards: every truth test */ for (const x of tests) { const a = unparen(x); if (ts.isPropertyAccessExpression(a) && !a.questionDotToken && ts.isIdentifier(a.name) && (ts.isIdentifier(a.expression) || ts.isPropertyAccessExpression(a.expression)) && !out.some((y) => y.key === keyOf(a.expression))) out.push({ k: out.length, key: keyOf(a.expression), kind: 'truth', name: a.name.text }); } }
      // (design/copy-source.md) an object literal that spreads a value (`{ ...row, k: v }`): the copy is held with the
      // value it spread (`state.cs`, `state.cp`), so a member a compare reads absent on the copy is a member of the source
      // (run.mjs absentMeetChanges). LEAN_BREAK=copy-source: none
      if (ts.isObjectLiteralExpression(n) && n.properties.some((p) => ts.isSpreadAssignment(p) && !ts.isObjectLiteralExpression(unparen(p.expression))) && !broken('copy-source') && !out.some((y) => y.key === keyOf(n))) out.push({ k: out.length, key: keyOf(n), kind: 'copy' });
      if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && !broken('hs-meet-callees')) for (const a0 of n.arguments ?? []) { const a = unparen(a0); if (ts.isPropertyAccessExpression(a) && !a.questionDotToken && ts.isIdentifier(a.name) && (ts.isIdentifier(a.expression) || ts.isPropertyAccessExpression(a.expression)) && !out.some((x) => x.key === keyOf(a.expression))) out.push({ k: out.length, key: keyOf(a.expression), kind: 'held', name: a.name.text }); } // (lane hs-meet-callees) an argument `o.k`: its receiver held (`state.mk`), so a list it lacks or holds empty is found among the inputs (run.mjs inputPathsOf)
      // (lane hs-planted-reach, design/hs-planted-reach.md) a switch: each case is a strict compare of the discriminant with
      // the case's value, and a case's value is often a name (`case RGBAFormat:`, `case Kind.Text:`) whose value only the
      // run knows: the discriminant is held (`state.ms`) and each case's value recorded against it (`state.mc`), as an
      // equality's two sides are. SWITCH_CASES cases at most. LEAN_BREAK=hs-planted-reach-switch: none
      if (ts.isSwitchStatement(n) && !broken('hs-planted-reach-switch')) out.push({ k: out.length, key: keyOf(n), kind: 'switch' });
      // a lookup (compared.mjs lookupOf): the method form, and (lane hs-paired-leaves) the primordial form `StringPrototypeIndexOf(s, x)`
// (lane m-hard-ask-typeof-kind) a kind test of a read in the unit's own text (`typeof x === 'object'`, `typeof x.id !==
// 'string'`, `Array.isArray(x)`) is a comparison like any other: an answer of the world with no declared type is a callable
// handle, so `typeof` says "function" and Array.isArray says false, and a unit that keeps only the plain records or only
// a list keeps nothing lean gives. The read is probed (`state.mq`, run.mjs); a handle of another kind than the test names
// is met (kindMeetOf), and the world's answer at its path may take a value of that kind (worldMeetChanges, KIND_SETS):
// a plain record for "object" (its members answers of the world again, so a later kind test or equality on a member is
// met in turn), a list of one element of the world for a list test, a string, a number, a boolean, undefined. The other
// side stays in the draw. A bare name the file does not declare (`typeof window`) is never probed: wrapping it would
// throw where `typeof` does not. One change per tested read and run, in the meets' tier and their budget.
// LEAN_BREAK=typeof-kind-meets: none, as before
      // (lane m-hard-ask-shape-gaps) `x.constructor === C` with C a built-in class of the table: x is probed (`state.mi`)
      if (!broken('builtin-instances') && ts.isBinaryExpression(n) && MEET_OPS.has(n.operatorToken.kind)) for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) { const c = unparen(a), C = unparen(b); if (c && ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.name) && c.name.text === 'constructor' && !c.questionDotToken && C && ts.isIdentifier(C) && builtinInstance(C.text) && !declaredName(sf, C.text)) { const x = unparen(c.expression); if (x && !(ts.isIdentifier(x) && !declaredName(sf, x.text)) && !out.some((y) => y.key === keyOf(x))) out.push({ k: out.length, key: keyOf(x), kind: 'ctor', cls: C.text }); } }
      if (!broken('typeof-kind-meets')) {
        const kindAt = (x, tag) => { const e = unparen(x); if (!e || !KIND_TAGS.has(tag) || ts.isSpreadElement(e) || (ts.isIdentifier(e) && !declaredName(sf, e.text)) || out.some((y) => y.key === keyOf(e))) return; out.push({ k: out.length, key: keyOf(e), kind: 'kind', tag }); };
        if (ts.isBinaryExpression(n) && MEET_OPS.has(n.operatorToken.kind)) for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) { const t = unparen(a), l = unparen(b); if (t && ts.isTypeOfExpression(t) && l && ts.isStringLiteralLike(l)) kindAt(t.expression, l.text); }
        if (ts.isCallExpression(n) && n.arguments.length === 1 && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Array' && n.expression.name.text === 'isArray') kindAt(n.arguments[0], 'list');
        // (the lead, design/method-kinds.md) a method only texts have, or only numbers, called on a read (`x.text.charAt(i)`): the
        // receiver is probed as a kind test's read is. Not inside an optional chain (the probe would end the chain's short cut),
        // not on `super`. LEAN_BREAK=method-kinds: none
        if (!broken('method-kinds') && ts.isCallExpression(n) && !(n.flags & ts.NodeFlags.OptionalChain) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.name) && n.expression.expression.kind !== ts.SyntaxKind.SuperKeyword) { const tag = methodKind(n.expression.name.text); if (tag) kindAt(n.expression.expression, tag); }
      }
      // (the lead, design/list-receivers.md) a list method handed a function written in place (`xs.filter((x) => ...)`,
      // `o.items.map(({ id }) => id)`): its receiver is held (`state.mw`, run.mjs) with the names the callback's parameter
      // unpacks (an object pattern, one level, the element parameter). A plain record the inputs hold there is no list:
      // it takes one (run.mjs listedMeetChanges); the names are members of the list's elements (absentMeetChanges).
      // LEAN_BREAK=list-receivers: none
      if (ts.isCallExpression(n) && !broken('list-receivers') && ts.isPropertyAccessExpression(n.expression) && !n.expression.questionDotToken && ts.isIdentifier(n.expression.name) && LIST_CALLBACKS.has(n.expression.name.text) && n.arguments.length >= 1) {
        const cb = unparen(n.arguments[0]), r = unparen(n.expression.expression);
        const chained = ts.isCallExpression(r) && ts.isPropertyAccessExpression(r.expression) && ts.isIdentifier(r.expression.name) && LIST_CALLBACKS.has(r.expression.name.text) && !broken('list-receivers-chained'); // (design/list-receivers.md "A chained list method") `xs.filter(f).map(g)`: the second receiver is the first call's result
        if (cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) && r && (ts.isIdentifier(r) || ts.isPropertyAccessExpression(r) || chained) && !(r.flags & ts.NodeFlags.OptionalChain) && !out.some((y) => y.key === keyOf(r))) {
          const p = cb.parameters[n.expression.name.text.startsWith('reduce') ? 1 : 0];
          const names = p && ts.isObjectBindingPattern(p.name) ? p.name.elements.filter((e) => !e.dotDotDotToken && ts.isIdentifier(e.name) && (!e.propertyName || ts.isIdentifier(e.propertyName))).map((e) => (e.propertyName ?? e.name).text).slice(0, 4) : [];
          out.push({ k: out.length, key: keyOf(r), kind: 'listed', names });
        }
      }
      const lk = ts.isCallExpression(n) ? lookupOf(n) : null;
      if (lk && MEET_LOOKUPS.has(lk.name) && (lk.rest.length === 0 || (lk.rest.length === 1 && FROM_LOOKUPS.has(lk.name) && !broken('w9di-text-meet')))) out.push({ k: out.length, key: keyOf(n), kind: 'lookup', ...(lk.primordial ? { primordial: lk.primordial } : {}) });
      if (ts.isElementAccessExpression(n) && keyedRead(n)) out.push({ k: out.length, key: keyOf(n), kind: 'keyed' });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  // (design/survivor-clock-meets.md) the numbers a difference meets next in its statement: the other side of each
  // division, product, remainder or order compare holding it (no function between), at most two; each is read by
  // `state.mk` against the difference (run.mjs)
  for (const [d, dk] of clockDiffs) {
    let n = 0;
    for (const b of [...nextBins].sort((x, y) => (x.end - x.pos) - (y.end - y.pos))) {
      if (n >= 2) break;
      const side = d.pos >= b.left.pos && d.end <= b.left.end ? b.left : d.pos >= b.right.pos && d.end <= b.right.end ? b.right : null; if (!side) continue;
      if (fnNodes.some((f) => f.pos >= side.pos && f.end <= side.end && d.pos >= f.pos && d.end <= f.end)) continue;
      const other = side === b.left ? b.right : b.left; if (out.some((x) => x.key === keyOf(other))) continue;
      out.push({ k: out.length, key: keyOf(other), kind: 'clocknext', of: dk }); n++;
    }
  }
  return out;
}
// (q-unreached, design/keyed-reads.md) a table read by a computed key (`FORMATS[c.format]`, `KINDS[entry.name]`,
// `handlers[type](...)`): a lookup written without a method, so no lookup meet saw it, and a key the draws made apart
// from the table's own keys reads undefined on every input. A read only (no write, delete, update, optional chain or
// `super`), its key no literal; the table is held (`state.mx`, run.mjs keyedHeld) and the key recorded against it
// (`state.m`), so a key that is none of a plain object's own keys meets them (meetPairOf). LEAN_BREAK=keyed-reads: none
function keyedRead(n) {
  if (broken('keyed-reads') || ts.isOptionalChain(n) || n.expression.kind === ts.SyntaxKind.SuperKeyword) return false;
  const a = unparen(n.argumentExpression);
  if (!a || ts.isStringLiteralLike(a) || ts.isNumericLiteral(a) || (ts.isPrefixUnaryExpression(a) && ts.isNumericLiteral(a.operand))) return false;
  let p = n.parent; while (p && (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p) || ts.isAsExpression(p))) p = p.parent;
  if (!p) return false;
  if (ts.isBinaryExpression(p) && p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment && unparen(p.left) === n) return false;
  if (ts.isDeleteExpression(p) || ts.isPrefixUnaryExpression(p) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(p.operator) || ts.isPostfixUnaryExpression(p)) return false;
  if ((ts.isForInStatement(p) || ts.isForOfStatement(p)) && p.initializer === n) return false;
  let t = n; while (t.parent && (ts.isArrayLiteralExpression(t.parent) || ts.isObjectLiteralExpression(t.parent) || ts.isPropertyAssignment(t.parent) || ts.isSpreadElement(t.parent) || ts.isSpreadAssignment(t.parent))) t = t.parent;
  if (t !== n && ts.isBinaryExpression(t.parent) && t.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken && t.parent.left === t) return false; // a destructuring target is a write
  return true;
}
// the table of a keyed read (run.mjs siteState.mx): a plain object (its prototype Object's of any realm, or none) is
// held with its own keys, a number key meeting the keys that are numbers; anything else (a list, a class's instance, a
// handle) is no table here: its read meets nothing
export function keyedHeld(v) {
  try {
    if (broken('keyed-reads') || !isPlain(v)) return { none: true };
    const keys = Object.keys(v).slice(0, 16);
    return { collection: true, keyed: true, keys, has: (x) => (typeof x === 'string' || typeof x === 'number') && Object.prototype.hasOwnProperty.call(v, x) };
  } catch { return { none: true }; }
}
// (p-reach-guards, q-unreached; design/own-deref-unblock.md) the receiver's fields the unit dereferences, by the member
// it reads on them: `this.f.k`, `this.f?.k`, `this.f['k']`, and through a local the unit binds from the receiver (`const
// { f, g: h } = this`, `const h = this.f`): { k: [f, ...] } over both sides' units. Syntax only; run.mjs ownDerefFields
// keeps the fields the run's receiver holds null. LEAN_BREAK=own-deref-unblock: none
export function ownDerefReads(sides) {
  const out = {};
  if (broken('own-deref-unblock')) return out;
  const isThis = (e) => stripRead(e)?.kind === ts.SyntaxKind.ThisKeyword;
  const fieldOfThis = (e) => { e = stripRead(e); return e && ts.isPropertyAccessExpression(e) && isThis(e.expression) ? e.name.text : null; };
  const add = (k, f) => { const fs = (out[k] ??= []); if (!fs.includes(f) && fs.length < 4) fs.push(f); };
  for (const [sf, unit] of sides) {
    const u = (broken('implicit-ctor-plan') ? topLevelFunctions(sf).get(unit) : unitNamed(sf, unit)), node = u && (u.node ?? u.fn);
    if (!node?.body) continue;
    const alias = new Map(); // a local of the unit -> the receiver's field it holds
    const bind = (n) => {
      if (ts.isVariableDeclaration(n) && n.initializer) {
        if (ts.isIdentifier(n.name)) { const f = fieldOfThis(n.initializer); if (f) alias.set(n.name.text, f); }
        else if (ts.isObjectBindingPattern(n.name) && isThis(n.initializer)) for (const el of n.name.elements) { const key = el.dotDotDotToken || !ts.isIdentifier(el.name) ? null : !el.propertyName ? el.name.text : ts.isIdentifier(el.propertyName) ? el.propertyName.text : null; if (key) alias.set(el.name.text, key); }
      }
      ts.forEachChild(n, bind);
    };
    bind(node.body);
    const look = (n) => {
      if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
        const k = ts.isPropertyAccessExpression(n) ? n.name.text : ts.isStringLiteralLike(n.argumentExpression) ? n.argumentExpression.text : null;
        const o = stripRead(n.expression), f = fieldOfThis(o) ?? (o && ts.isIdentifier(o) ? alias.get(o.text) : null);
        if (k && f) add(k, f);
      }
      ts.forEachChild(n, look);
    };
    look(node.body);
  }
  return out;
}
// ----- (lane hs-meet-callees, design/hs-meet-callees.md) the meets of the callees -----
// A gate the changed code passes through may sit in a function it calls, of its own file or of another: a membership
// test of a helper (`sourceIds.has(requirement.id)`), a brand check of a validator (`value[kType] === brand`), a value
// compared with an imported constant (`texture.colorSpace === NoColorSpace`) in a method `this.` calls. The probes of the
// changed functions' own text never see it, so the search learns nothing of its other side. The callees are read from
// syntax: every call and `new` in a changed function's text (its nested functions too) whose callee is a function of the
// file (`f(...)`, `this.m(...)` in a class method, `C.m(...)`, `new C(...)`'s constructor) or a binding another module
// exports (an import, named, default or a namespace's member; a CommonJS `require`, destructured or not), resolved by
// the loader's own resolution (run.mjs codeFileOf), and a binding a top-level call of such a function made (`const
// isReadable = isBrandCheck('ReadableStream')`: the function that binding holds is written inside the factory's text).
// Then their callees, CALLEE_HOPS deep, at most CALLEE_FUNCTIONS functions, nearest first. Each callee's span is a meet
// span of its file (meetTable). LEAN_BREAK=hs-meet-callees: the changed functions' own text only, as before
export const CALLEE_HOPS = 2, CALLEE_FUNCTIONS = 16;
const requireOf = (e) => { e = unparen(e); return e && ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'require' && e.arguments.length === 1 && ts.isStringLiteralLike(e.arguments[0]) ? e.arguments[0].text : null; };
// the module bindings of a file that name a function elsewhere: name -> { spec, name } ('*': the module itself) or
// { factory: name } (a top-level `const f = g(...)`: f is what g returns)
export function moduleBindings(sf) {
  const out = new Map();
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && st.importClause && !st.importClause.isTypeOnly && ts.isStringLiteral(st.moduleSpecifier)) {
      const spec = st.moduleSpecifier.text, c = st.importClause;
      if (c.name) out.set(c.name.text, { spec, name: 'default' });
      if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) out.set(c.namedBindings.name.text, { spec, name: '*' });
      else if (c.namedBindings) for (const el of c.namedBindings.elements) if (!el.isTypeOnly) out.set(el.name.text, { spec, name: (el.propertyName ?? el.name).text });
    }
    if (ts.isImportEqualsDeclaration(st) && ts.isExternalModuleReference(st.moduleReference) && ts.isStringLiteral(st.moduleReference.expression)) out.set(st.name.text, { spec: st.moduleReference.expression.text, name: '*' });
    if (!ts.isVariableStatement(st)) continue;
    for (const d of st.declarationList.declarations) {
      const init = unparen(d.initializer);
      if (!init) continue;
      const whole = requireOf(init), member = !whole && ts.isPropertyAccessExpression(init) ? requireOf(init.expression) : null;
      if (ts.isIdentifier(d.name) && whole) out.set(d.name.text, { spec: whole, name: '*' });
      else if (ts.isIdentifier(d.name) && member) out.set(d.name.text, { spec: member, name: init.name.text });
      else if (ts.isObjectBindingPattern(d.name) && whole) { for (const el of d.name.elements) if (ts.isIdentifier(el.name) && !el.dotDotDotToken) { const key = el.propertyName ?? el.name; if (ts.isIdentifier(key) || ts.isStringLiteral(key)) out.set(el.name.text, { spec: whole, name: key.text }); } }
      else if (ts.isIdentifier(d.name) && ts.isCallExpression(init) && ts.isIdentifier(unparen(init.expression))) out.set(d.name.text, { factory: unparen(init.expression).text });
    }
  }
  return out;
}
// the functions one function's text calls: { key } (a unit of its own file, topLevelFunctions' name) or { spec, key }
// (a unit of the module the binding names, by its name there)
export function callTargets(node, unitName, units, binds) {
  const cls = unitName.includes('.') ? unitName.slice(0, unitName.lastIndexOf('.')) : null; // a class method's class (`C.m`): its `this.x(...)` is `C.x`
  const out = [], add = (t) => { if (t && !out.some((x) => x.key === t.key && x.spec === t.spec)) out.push(t); };
  const ofName = (name, isNew, d = 0) => {
    if (units.has(name) && !isNew) return { key: name };
    if (units.has(`${name}.constructor`)) return { key: `${name}.constructor` };
    const b = binds.get(name);
    if (!b) return null;
    if (b.factory) return d < 2 ? ofName(b.factory, false, d + 1) : null;
    if (b.name === '*') return null;
    return { spec: b.spec, key: isNew ? `${b.name === 'default' ? name : b.name}.constructor` : b.name };
  };
  const visit = (n) => {
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      const e = unparen(n.expression), isNew = ts.isNewExpression(n);
      if (e && ts.isIdentifier(e)) add(ofName(e.text, isNew));
      else if (e && ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) {
        const o = unparen(e.expression), m = e.name.text;
        if (o.kind === ts.SyntaxKind.ThisKeyword) { if (cls && units.has(`${cls}.${m}`)) add({ key: `${cls}.${m}` }); }
        else if (ts.isIdentifier(o)) {
          if (units.has(`${o.text}.${m}`)) add({ key: `${o.text}.${m}` });
          else { const b = binds.get(o.text); if (b?.spec) add({ spec: b.spec, key: b.name === '*' ? m : `${b.name === 'default' ? o.text : b.name}.${m}` }); }
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return out;
}
// the callees of the changed functions `roots` ([name] of `file`'s units), breadth first: abs file -> [[start, end]]
// spans; `resolve(fromAbs, spec)` is the loader's resolution to a file of code, `read(abs)` its text
export function calleeSpans(file, sf, roots, { resolve, read } = {}) {
  const out = new Map();
  if (broken('hs-meet-callees') || !roots.length) return out;
  const files = new Map(), fileOf = (abs) => {
    if (!files.has(abs)) {
      let f = null;
      try { const text = abs === file ? null : read(abs); const s = abs === file ? sf : readingOf(abs, text); f = { sf: s, units: topLevelFunctions(s), binds: moduleBindings(s) }; } catch { f = null; }
      files.set(abs, f);
    }
    return files.get(abs);
  };
  const seen = new Set(roots.map((k) => `${file}\n${k}`)), queue = roots.map((key) => ({ abs: file, key, hop: 0 }));
  let count = 0;
  while (queue.length && count < CALLEE_FUNCTIONS) {
    const { abs, key, hop } = queue.shift(), f = fileOf(abs), u = f?.units.get(key), node = u && (u.node ?? u.fn);
    if (!node || hop >= CALLEE_HOPS) continue;
    for (const t of callTargets(node, key, f.units, f.binds)) {
      let to = abs;
      if (t.spec) { try { to = resolve?.(abs, t.spec) ?? null; } catch { to = null; } if (!to) continue; to = path.resolve(to); }
      const g = fileOf(to), v = g?.units.get(t.key), vn = v && (v.node ?? v.fn), id = `${to}\n${t.key}`;
      if (!vn || seen.has(id)) continue;
      seen.add(id);
      if (!out.has(to)) out.set(to, []);
      out.get(to).push([vn.getStart(g.sf), vn.end]);
      queue.push({ abs: to, key: t.key, hop: hop + 1 });
      if (++count >= CALLEE_FUNCTIONS) break;
    }
  }
  return out;
}
// the meet marks: `a === b` becomes `a === state.m(file, k, a', b)`'s shape without a second evaluation: the left is
// held by `state.ml(file, k, a)` and the right recorded with it by `state.m(file, k, b)`, so each side is evaluated once,
// in its order; a lookup `c.get(x)` becomes `state.ml(file, k, c).get(state.m(file, k, x))` (the receiver held, then
// the argument recorded against it). The values come back unchanged
export function meetMarks(sites, abs, stateName) {
  const byKey = new Map(sites.map((e) => [e.key, e]));
  const operandOf = new Map(); for (const e of sites) if (e.kind === 'bound') e.operands.forEach((o) => { if (!operandOf.has(o.key)) operandOf.set(o.key, { k: e.k, sign: o.sign }); }); // (lane hs-meet-kinds) an order compare's operands
  return (context) => {
    const f = context.factory;
    const call = (name, k, e) => f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), name), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(k), e]);
    const visit = (node) => {
      const n = one(node), op = operandOf.get(keyOf(ts.getOriginalNode(node)));
      return op ? f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'ro'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(op.k), op.sign < 0 ? f.createPrefixUnaryExpression(ts.SyntaxKind.MinusToken, f.createNumericLiteral(1)) : f.createNumericLiteral(1), n]) : n; // (lane hs-meet-kinds) an order compare's operand, after its own probe
    };
    const one = (node) => {
      const n = ts.visitEachChild(node, visit, context);
      const o = ts.getOriginalNode(node);
      const e = byKey.get(keyOf(o));
      if (!e || n.kind !== o.kind) return n;
      // (lane r3-optional-chain) a mark never cuts an optional chain: wrapping a link that lies inside the chain
      // (`a?.b()` in `a?.b().includes(q)`, `a?.m` in `a?.m[k]`) ends the chain at the wrapper, so where `a` is undefined
      // the rest runs on undefined and throws, which JavaScript never does (`a?.b().includes(q)` is undefined). Such a
      // site keeps its code and records no meet. LEAN_BREAK=meet-chain: the link wrapped, as before
      const inChain = (x) => !!x && !broken('meet-chain') && !!(x.flags & ts.NodeFlags.OptionalChain);
      if (e.kind === 'keyed' && ts.isElementAccessExpression(o) && inChain(o.expression)) return n;
      if (e.kind === 'lookup' && ts.isCallExpression(o) && ts.isPropertyAccessExpression(o.expression) && inChain(o.expression.expression)) return n;
      if (e.kind === 'bound' && ts.isBinaryExpression(n)) return f.updateBinaryExpression(n, call('rl', e.k, n.left), n.operatorToken, e.line ? f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'rr'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n.right, f.createNumericLiteral(e.line)]) : call('rr', e.k, n.right)); /* e.line: the measuring aid's (the right probe is handed the compare's line) */
      if (e.kind === 'compare' && ts.isBinaryExpression(n)) return f.updateBinaryExpression(n, call('ml', e.k, n.left), n.operatorToken, call('m', e.k, n.right));
      if (e.kind === 'class' && ts.isBinaryExpression(n)) return f.createParenthesizedExpression(f.createCommaListExpression([f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'mr'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n.left, n.right]), n])); // (lane m-reach) a class test: its two names to the probe, then the test, whole
      if (e.kind === 'clockdiff' && ts.isBinaryExpression(n)) return f.updateBinaryExpression(n, call('ma', e.k, n.left), n.operatorToken, call('mb', e.k, n.right)); // (design/survivor-clock-meets.md)
      if (e.kind === 'clocknext') return call('mk', e.of, n); // (design/survivor-clock-meets.md) a number the difference meets next, read against it
      if (e.kind === 'absorb' && ts.isBinaryExpression(n)) return f.updateBinaryExpression(n, call('mz', e.k, n.left), n.operatorToken, call('mz', e.k, n.right));
      if (e.kind === 'flag' && ts.isBinaryExpression(n)) return call('fe', e.k, f.updateBinaryExpression(n, call('fl', e.k, n.left), n.operatorToken, call('fr', e.k, n.right))); // (p-reach-guards, design/flag-meets.md) a flag test: its operands, then its result
      if (e.kind === 'switch' && ts.isSwitchStatement(n)) { let c = 0; const clauses = n.caseBlock.clauses.map((cl) => (ts.isCaseClause(cl) && c++ < SWITCH_CASES ? f.updateCaseClause(cl, call('mc', e.k, cl.expression), cl.statements) : cl)); return f.updateSwitchStatement(n, call('ms', e.k, n.expression), f.updateCaseBlock(n.caseBlock, clauses)); } // (lane hs-planted-reach) a switch's discriminant held, each case's value recorded against it
      if (e.kind === 'ctor') return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'mi'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n, f.createIdentifier(e.cls)]); // (lane m-hard-ask-shape-gaps) a constructor identity's receiver
      if (e.kind === 'kind') return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'mq'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n, f.createStringLiteral(e.tag)]); // (lane m-hard-ask-typeof-kind) a kind test's read
      if (e.kind === 'keyed' && ts.isElementAccessExpression(n)) return f.updateElementAccessExpression(n, call('mx', e.k, n.expression), call('m', e.k, n.argumentExpression)); // (q-unreached, design/keyed-reads.md) a table, then its key
      if (e.kind === 'loop') return call('mo', e.k, n); // (lane hs-meet-callees) a for-of's collection
      if (e.kind === 'listed' && ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.name) && !broken('list-receivers-absent')) return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'mw'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), f.updatePropertyAccessExpression(n, call('mj', e.k, n.expression), n.name), f.createArrayLiteralExpression(e.names.map((x) => f.createStringLiteral(x))), f.createStringLiteral(n.name.text)]); // (design/list-receivers.md "The absent receiver") a receiver read as a member: the member's object is taken first (mj), so an absent member has a place
      if (e.kind === 'listed') return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'mw'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n, f.createArrayLiteralExpression(e.names.map((x) => f.createStringLiteral(x)))]); // (the lead, design/list-receivers.md) a list method's receiver
      if (e.kind === 'copy' && ts.isObjectLiteralExpression(n)) { const i = n.properties.findIndex((p) => ts.isSpreadAssignment(p) && !ts.isObjectLiteralExpression(unparen(p.expression))); if (i < 0) return n; const props = n.properties.map((p, j) => (j === i ? f.updateSpreadAssignment(p, call('cs', e.k, p.expression)) : p)); return call('cp', e.k, f.updateObjectLiteralExpression(n, props)); } // (design/copy-source.md) the spread value, then the copy
      if (e.kind === 'truth') return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'mu'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n, f.createStringLiteral(e.name)]); // (design/truth-receivers.md) a truth test's receiver
      if (e.kind === 'held') return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'mk'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n, f.createStringLiteral(e.name)]); // (lane hs-meet-callees) an argument's receiver
      if (e.kind === 'lookup' && e.primordial && ts.isCallExpression(n) && n.arguments.length >= 2) return f.updateCallExpression(n, n.expression, n.typeArguments, [call('mt', e.k, n.arguments[0]), call('m', e.k, n.arguments[1]), ...n.arguments.slice(2)]); // (lane hs-paired-leaves) the primordial form: its receiver is its first argument
      if (e.kind === 'lookup' && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.arguments.length >= 1) return f.updateCallExpression(n, f.updatePropertyAccessExpression(n.expression, call('mt', e.k, n.expression.expression), n.expression.name), n.typeArguments, [call('m', e.k, n.arguments[0]), ...n.arguments.slice(1)]);
      return n;
    };
    return (sf) => ts.visitNode(sf, visit);
  };
}
// the pairs a meet probe records (run.mjs siteState.m): a primitive is one a leaf can hold
const meetPrimitive = (v) => v === null || v === undefined || ['string', 'number', 'boolean'].includes(typeof v);
const MEET_KEYS = 3; // a collection's first primitive keys or elements a lookup's argument may take
const isHandle = (x) => !!x && (typeof x === 'object' || typeof x === 'function') && x.__isFake === true;
// (lane m-hard-ask-typeof-kind) a kind test's read (run.mjs siteState.mq): a handle of another kind than the test names is
// met at its own path; a value lean did not make (a primitive, a list, a drawn record) has no path and no meet
export function kindMeetOf(v, tag) {
  if (broken('typeof-kind-meets') || !isHandle(v) || !KIND_TAGS.has(tag)) return null;
  if (tag === 'list' ? Array.isArray(v) : typeof v === tag) return null;
  return { a: undefined, at: String(v.__fakePath), bs: [], kind: tag };
}
// (lane m-hard-ask-next-gates) a parser's argument (run.mjs parserGlobals): a handle there is met at its own path, with the
// (the lead, design/parser-input-texts.md) a parser's argument that is a plain string and that the parser refuses WITH A
// THROW (new URL, JSON.parse, new RegExp: the run ends there; a parser that answers NaN or an invalid date is not
// one): a meet by value. The search gives the leaf that holds that string (an input's, at any depth) the parser's first
// accepted text, as an equality's other side is given. A string no leaf holds whole (one the program built) moves
// nothing. LEAN_BREAK=parser-input-texts: none, as before
const PARSER_THROWS = {
  url: (v) => !URL.canParse(v),
  json: (v) => { try { JSON.parse(v); return false; } catch { return true; } },
  regexp: (v) => { try { new RegExp(v); return false; } catch { return true; } },
};
export function parseMeetInput(v, parser, texts = null) {
  if (broken('parser-input-texts') || broken('parser-texts') || typeof v !== 'string' || !Object.hasOwn(PARSER_THROWS, parser) || !PARSER_THROWS[parser](v)) return null;
  const first = parser === 'json' && texts?.length ? texts[0] : PARSERS[parser].text;
  return first === v ? null : { a: v, bs: [first], refused: parser };
}
// texts the parser accepts (PARSERS; for JSON the unit's own shapes first, spec.mjs jsonTextsOf)
export function parseMeetOf(v, parser, texts = null) {
  if (broken('parser-texts') || !isHandle(v) || !Object.hasOwn(PARSERS, parser)) return null;
  return { a: undefined, at: String(v.__fakePath), bs: [], parse: parser, ...(parser === 'json' && texts?.length ? { texts: texts.slice(0, 2) } : {}) };
}
// (m-merge-lean, design/parser-coerced.md) a parser's argument that is a string, not a handle: when it holds the text a
// handle gave on its coercion to a string (fake.mjs coerced: String(x), a template, '' + x), and that text is one
// handle's alone, the meet is at that handle's path with the parser's first accepted text: the world's answer there
// becomes the parser's text, and the string the unit builds from it is parsed again. Two handles' texts in it, or one
// text two handles gave: lean cannot tell whose it is, no meet. One text a meet. LEAN_BREAK=parser-coerced: none
export function parseMeetCoerced(v, parser, coercedTexts, texts = null) {
  if (broken('parser-coerced') || broken('parser-texts') || typeof v !== 'string' || !coercedTexts?.size || !Object.hasOwn(PARSERS, parser)) return null;
  const paths = new Set(); let shared = false;
  for (const [t, ps] of coercedTexts) if (v.includes(t)) { if (ps.size > 1) shared = true; for (const p of ps) paths.add(p); }
  if (shared || paths.size !== 1) return null;
  const first = parser === 'json' && texts?.length ? texts[0] : PARSERS[parser].text;
  return { a: undefined, at: [...paths][0], bs: [], parse: parser, coerced: true, texts: [first] };
}
// (lane m-hard-ask-shape-gaps) the moves of an outside reply's body (fake.mjs replyText: env.replyPaths): the JSON texts the
// unit's own reads of a parse shape (spec.mjs jsonTextsOf, PARSERS json), else '{}', at most JSON_REPLY_TEXTS per body; a
// body that took one is climbed once, as a record a kind test met is (its members are read first by its own run).
// LEAN_BREAK=reply-body-moves: none
const JSON_REPLY_TEXTS = 2;
export function replyChanges(env) {
  if (broken('reply-body-moves') || !env?.replyPaths?.size) return [];
  const texts = (env.shapes?.jsonTexts?.length ? env.shapes.jsonTexts : [PARSERS.json.text]).slice(0, JSON_REPLY_TEXTS), out = [];
  for (const p of env.replyPaths) { const now = env.cache.get(p); for (const t of texts) if (t !== now) out.push({ at: ['world', p], op: 'world', value: t, tier: MEET_TIER + 1, meet: true, climb: true }); }
  if (!broken('reply-parse-reads')) for (const [p, reads] of env.replyReads ?? []) out.push(...readTexts(p, env.cache.get(p), reads).filter((t) => !out.some((c) => c.at[1] === p && c.value === t)).map((t) => ({ at: ['world', p], op: 'world', value: t, tier: MEET_TIER, meet: true, climb: true, parsed: true })));
  return out;
}
// (design/reply-parse-reads.md) a member the program read on the parse of a reply body and found absent (run.mjs
// parsedReply: env.replyReads, { keys, k } in read order) is a member of the body's text: the body takes the text of its
// own parse with the member set, `true` (a flag a truthiness test reads) and a record (a value whose members are read
// next), the records on the way made when absent. READ_TEXTS at most per body; a text that parses to no record starts
// from an empty one
const READ_TEXTS = 4;
// (design/reply-member-texts.md) a key segment TEXT_SEG: the member before it holds a JSON text, whose parse the keys after
// it walk (run.mjs memberText); a read noted `text` (the member was handed to a parser and held no text) takes the
// parser's text. LEAN_BREAK=reply-member-texts: neither
export const TEXT_SEG = '\u0000text';
const recordOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const parsedOf = (t) => { try { return recordOf(JSON.parse(t)); } catch { return {}; } };
// the record `node` (a copy) with `k` set to `v` below `keys`, or null when it holds `k` already
function setIn(node, keys, k, v, text) {
  if (!keys.length) { if (text ? typeof node[k] === 'string' : Object.hasOwn(node, k)) return null; node[k] = v; return node; }
  const [h, ...rest] = keys;
  if (rest[0] === TEXT_SEG) { if (broken('reply-member-texts')) return null; const inner = setIn(typeof node[h] === 'string' ? parsedOf(node[h]) : {}, rest.slice(1), k, v, text); if (!inner) return null; node[h] = JSON.stringify(inner); return node; }
  node[h] = recordOf(node[h]);
  return setIn(node[h], rest, k, v, text) ? node : null;
}
// (design/reply-member-kinds.md) an absent member of an untyped reply may be read as any kind a JSON text holds: a
// check of its kind (a validator of a declared shape, `typeof v === 'string'`) refuses the flag and the record alike, so
// the member takes each kind in turn, a text and a number after the two above (twice the texts per body).
// LEAN_BREAK=reply-member-kinds: the flag and the record only, READ_TEXTS per body, as before
const MEMBER_KINDS = () => (broken('reply-member-kinds') ? [true, {}] : [true, {}, 'lean', 1]);
export function readTexts(p, now, reads) {
  const base = parsedOf(now), out = [], cap = broken('reply-member-kinds') ? READ_TEXTS : 2 * READ_TEXTS;
  for (const { keys, k, text } of reads) for (const value of text ? (broken('reply-member-texts') ? [] : [PARSERS.json.text]) : MEMBER_KINDS()) {
    if (out.length >= cap) return out;
    const r = setIn(JSON.parse(JSON.stringify(base)), keys, k, value, !!text);
    if (!r) continue;
    const t = JSON.stringify(r);
    if (t !== now && !out.includes(t)) out.push(t);
  }
  return out;
}
// the world's answer a kind meet sets (fake.mjs kindSet: `rec`, `items`; the menu's own values for the rest)
// a record or a list the world now answers holds members its own run reads first (a kind test or an equality on an
// element, the next conjunct of a filter): such a change is climbed once, whatever it reached, as an own-methods
// instance is (searchInputs `climb`; REPEAT_CLIMBS bounds the idle ones). (lane m-hard-ask-kind-climb-once) once per start and
// leaf (`once`, searchInputs climbedOnce): its run reads new places (the members), so REPEAT_CLIMBS never bounds it
const KIND_CLIMBS = new Set(['object', 'list']);
export const KIND_SETS = { object: 'rec', list: 'items', string: 'lit:"lean"', number: 'num:1', boolean: 'true', undefined: 'undefined' };
export function meetPairOf(held, v) {
  if (held && held.none) return null; // (q-unreached, design/keyed-reads.md) a keyed read of no table
  if (held && held.keyed) { // (q-unreached, design/keyed-reads.md) a table's key: a primitive none of its own keys meets them (a number its keys that are numbers)
    if (!meetPrimitive(v) || held.has(v)) return null;
    const ks = (typeof v === 'number' ? held.keys.filter((k) => k !== '' && String(Number(k)) === k).map(Number) : held.keys).slice(0, MEET_KEYS);
    return ks.length ? { a: v, bs: ks, lookup: true } : null;
  }
  if (held && typeof held === 'object' && held.collection) { // a lookup: the argument may take a primitive key; a key the world answered as a handle may be the argument
    // (lane hs-reach-chains, design/hs-reach-chains.md) an object met in a lookup: the argument a handle the world
    // answered (`path.indexOf(handled_at)`, `seen.has(node)`) that the collection does not hold, the collection holding
    // objects the run holds (the receiver, an input's handle, an element the world answered): the world's answer at the
    // argument's path may be one of those very objects (`refs`, by their paths; worldMeetChanges `ref:`), so a lookup by
    // identity finds it, at the place the object has there. LEAN_BREAK=hs-reach-chains-object-meets: none
    // (the lead, design/collection-holds.md) no element is a handle the argument could be (objectMeetOf: none): the
    // collection itself may hold the argument (`holds`: the collection, `ref`: the argument's path; run.mjs holdsChanges)
    if (isHandle(v)) return objectMeetOf(v, held.keys) ?? (!broken('collection-holds') && held.obj && !held.has(v) ? { a: undefined, at: String(v.__fakePath), bs: [], lookup: true, holds: held.obj, ref: String(v.__fakePath) } : null);
    // (design/member-holds.md) the looked-up object a plain value of the run's inputs (a drawn record, no handle with a path): the
    // collection may hold it (`obj`; run.mjs holdsChanges names it by its place in the inputs). LEAN_BREAK=input-holds: none
    if (v && typeof v === 'object' && !isHandle(v) && held.obj && !held.has(v) && !broken('input-holds')) return { a: undefined, bs: [], lookup: true, holds: held.obj, obj: v };
    if (!meetPrimitive(v) || held.has(v)) return null;
    const ks = [], at = []; for (const k of held.keys) { if (meetPrimitive(k) && !Object.is(k, v) && ks.length < MEET_KEYS) ks.push(k); else if (isHandle(k) && at.length < MEET_KEYS) at.push(String(k.__fakePath)); }
    const out = [...(ks.length ? [{ a: v, bs: ks, lookup: true }] : []), ...(v !== null && v !== undefined && held.keys.some((k) => k === undefined) && !broken('absent-key-join') ? [{ a: v, bs: [], lookup: true, absentKey: true }] : []) /* (the lead, design/past-reach.md "An absent key") the collection holds an absent key: a held absent member may take the looked-up value (run.mjs absentMeetChanges) */, ...at.map((p) => ({ a: undefined, at: p, bs: [v], lookup: true })), ...(!held.keys.length && v !== null && v !== undefined && !broken('hs-meet-callees') ? [{ a: v, bs: [], lookup: true, empty: true, ...(held.obj && !Array.isArray(held.obj) && !broken('collection-holds') ? { holds: held.obj, lit: v } : {}) }] : [])]; // (the lead, design/collection-holds.md) an empty Set or Map may hold the looked-up primitive (a list takes it by worldListChanges) // (lane hs-meet-callees) an empty collection: its argument is what an empty list of the world may hold (worldListChanges)
    return out.length ? out : null;
  }
  // (lane w9di) a lookup of text in a string (`s.indexOf(x)`, `s.includes(x, from)`): the receiver met with itself and one
  // more occurrence of the text at its end, so a guard that wants the text (once, or again past the first) meets it a step
  // at a time. Only the receiver's leaf takes it (a lookup is met by its receiver here, as a collection's by its argument)
  if (held && typeof held === 'object' && held.text !== undefined) return typeof v === 'string' && v.length && held.text.length + v.length <= 256 ? { a: held.text, bs: [held.text + v], lookup: true } : null;
  const l = held.value, handle = isHandle;
  if (handle(l) && meetPrimitive(v)) return { a: undefined, at: String(l.__fakePath), bs: [v] }; // a side the world answered as a handle: that answer may be the other side's value
  if (handle(v) && meetPrimitive(l)) return { a: undefined, at: String(v.__fakePath), bs: [l] };
  // (the lead, design/collection-holds.md) two handles compared by identity (`editor.document !== document`): the one
  // the world answered may be the very object on the other side, by reference, as a lookup's object meets are
  // (worldMeetChanges `ref:`, only at a path the search may set). LEAN_BREAK=handle-identity-meets: no meet, as before
  if (handle(l) && handle(v) && l !== v && !broken('handle-identity-meets')) return { a: undefined, at: String(v.__fakePath), bs: [], refs: [String(l.__fakePath)], into: [String(l.__fakePath)], ref: String(v.__fakePath) };
  if (!meetPrimitive(l) || !meetPrimitive(v) || Object.is(l, v)) return null;
  return { a: l, bs: [v] };
}
// The meet changes of a run (design/w9bm-world-decided.md): a leaf that holds one side of a pair that did not meet takes
// the other side's value: an input leaf when its declared type admits the value (changesOf `meets`), a primitive inside
// a value the world answered (a typed row, a receiver's field: run.mjs worldLeavesOf) when the value is of the same
// type. A compared pair is met from either side; a lookup only by its argument. They go first (MEET_TIER), a few per
// leaf. A world change is `{ at: ['world', path, ...keys], op: 'world', value }`: fake.mjs answers that path with the
// value there, on both sides alike. LEAN_BREAK=w9bm-meet: no meet probe, no meet change
// (lane hs-meet-kinds, design/hs-meet-kinds.md) the boundary of an order compare (meetTable 'bound'): with D = L - R
// (both numbers), an operand x of sign s in L - R that moves alone moves D by s per unit, so at x - s·D the compare sits
// on its boundary, where `<` and `<=` (and every bound one off) part; the leaf holding x takes that value and one either
// side of it (`bound`: met from the operand only). LEAN_BREAK=hs-meet-bound: none
const BOUND_SPAN = 2 ** 52;
export function boundaryPairsOf(l, r, ops) {
  // (design/absent-bounds.md) one side absent (undefined), the other a number N: the compare is false whatever its
  // operator, and it sits on its boundary where the absent side holds N. One pair: the absent side met by N and one
  // either side of it; a place that lacks the member takes them (run.mjs absentMeetChanges: a plain input object, an
  // answer of the world held as a primitive). `bound`: never met backwards. LEAN_BREAK=absent-bounds: none
  if ((l === undefined) !== (r === undefined) && !broken('absent-bounds')) { const n = l === undefined ? r : l; return typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= BOUND_SPAN ? [{ a: undefined, bs: [n, n - 1, n + 1], bound: true }] : []; }
  if (typeof l !== 'number' || typeof r !== 'number' || !Number.isFinite(l) || !Number.isFinite(r) || l === r) return [];
  const D = l - r, out = [];
  for (const { v, sign } of ops) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const x = v - sign * D, bs = [x, x - 1, x + 1].filter((b) => Number.isFinite(b) && Math.abs(b) <= BOUND_SPAN && !Object.is(b, v));
    if (bs.length && !out.some((p) => Object.is(p.a, v))) out.push({ a: v, bs, bound: true });
  }
  return out;
}
export const MEET_TIER = -1;
// (lane m-reach, design/m-reach-repeat.md) the climbs in a row a search makes that reach no place their entry did not (run.mjs
// placesOf): a loop's next turn, a recursion's next level, a text one occurrence longer. A world list holds at most three
// elements, so two repetitions let a climb answer each; past them the tries go to the other changes and entries.
// LEAN_BREAK=m-reach-repeat: every such climb is made, as before
export const REPEAT_CLIMBS = 2;
// (lane m-hard-ask-next-gates) the keeps in a row by a new compared read alone (searchInputs): a filter or a guard chain of
// up to this many equalities on one record is met a conjunct at a time; past it a chain that only grows its reads (a loop
// that compares one more element each run) stops climbing. Each keep is one entry more on the stack, never a run more
export const NEW_READ_DEPTH = 8;
export const PAST_REACH = 40; // (design/past-reach.md) the tries the search makes past reach, aimed at what reads what the reached statement wrote
export const REPAIR_STEPS = 4; // (design/list-receivers.md "A repair is a step") the tries a search keeps for a repair their run holds, no other sign
// (lane m-reach, design/m-reach-class-meets.md) a class test the run evaluated false on a handle of the world (an input the
// draw made a handle, or an answer): the handle may be an object of that class, as the program's own test asks. The pair
// names the handle's path and the class by its name; classMeetChanges makes the change `proto:<name>` at that path
// (fake.mjs: the handle's prototype is the class's, every member it reads stays the world's answer)
// (lane m-hard-ask-shape-gaps) a constructor identity's receiver (run.mjs siteState.mi): a handle that is no instance of the
// table's built-in class C is met at its path with C (classMeetChanges: `cls:`, a real instance)
export function ctorPairOf(held, C) {
  if (!isHandle(held) || !isNativeClass(C) || !builtinInstance(C.name)) return null;
  return { a: undefined, at: String(held.__fakePath), bs: [], cls: C.name, builtin: true };
}
export function classPairOf(held, C) {
  if (broken('m-reach-class-meets') || !isHandle(held) || typeof C !== 'function' || C.__isFake || !C.name || !/^[A-Za-z_$][\w$]*$/.test(C.name) || !C.prototype || typeof C.prototype !== 'object') return null;
  let is = false; try { is = held instanceof C; } catch { return null; }
  if (is) return null;
  // (lane m-hard-survivors-class-identity, build B) a builtin class its own maker makes a value of (RegExp, Promise, an
  // error class, a wrapper, Function) is met by a real value (classMeetChanges `cls:`), never by a handle of its
  // prototype, which holds no engine state; a class of the program keeps `proto:`
  let made = false; if (!broken('builtin-draw') && isNativeClass(C)) { try { const v = Reflect.construct(C, C.name === 'Promise' ? [(r) => r(undefined)] : []); made = !!v && (typeof v === 'object' || typeof v === 'function'); } catch { made = false; } }
  return { a: undefined, at: String(held.__fakePath), bs: [], cls: C.name, ...(made ? { builtin: true } : {}) };
}
export function classMeetChanges(pairs) {
  if (broken('m-reach-class-meets') || !pairs?.length) return [];
  const out = [];
  for (const m of pairs) if (m.cls && typeof m.at === 'string' && out.length < CLASS_PER_RUN && !out.some((c) => c.at[1] === m.at && c.value === `proto:${m.cls}`)) out.push({ at: ['world', m.at], op: 'world-kind', value: m.builtin || builtinInstance(m.cls) ? `cls:${withArgs(m.cls)}` : `proto:${m.cls}`, tier: MEET_TIER, meet: true });
  return out;
}
export const SWITCH_CASES = 16; // (lane hs-planted-reach) a switch's cases recorded as meets at most
const MEET_PER_LEAF = 4;
const REFUSED_HEAD = 3; // (design/parser-input-texts.md) the shortest leaf text a refused URL may start with to be met there
export function meetValues(meets, v, world = false) { // world: a leaf of the world's answers, where a key of a lookup may also take the argument
  if (!meetPrimitive(v)) return [];
  const out = [];
  for (const m of meets) {
    if (m.at !== undefined) continue; // a handle's pair is met at its own path (worldMeetChanges)
    if (m.refused) { // (the lead, design/parser-input-texts.md) a text a parser threw on: the leaf that holds it whole, or, for a URL, the leaf whose whole text it starts with (a URL built by appending to an input's text); never read backwards
      if (typeof v === 'string' && (m.a === v || (m.refused === 'url' && v.length >= REFUSED_HEAD && m.a.startsWith(v)))) for (const b of m.bs) if (!out.some((x) => Object.is(x, b))) out.push(b);
      if (out.length >= MEET_PER_LEAF) break;
      continue;
    }
    if (Object.is(m.a, v)) for (const b of m.bs) if (!out.some((x) => Object.is(x, b))) out.push(b);
    if ((!m.lookup || world) && !m.bound && m.bs.some((b) => Object.is(b, v)) && !out.some((x) => Object.is(x, m.a))) out.push(m.a);
    if (out.length >= MEET_PER_LEAF) break;
  }
  return out.slice(0, MEET_PER_LEAF);
}
// (lane hs-meet-callees) the primitives a handle was compared with (meetPairOf's `at` pairs at the handle's own path):
// an input leaf holding that handle may take them, as a world answer at that path does (worldMeetChanges)
export function handleMeets(meets, h) {
  const p = String(h.__fakePath), out = [];
  for (const m of meets) if (m.at === p) for (const b of m.bs) if (meetPrimitive(b) && !out.some((x) => Object.is(x, b))) out.push(b);
  return out.slice(0, MEET_PER_LEAF);
}
// varied: the paths the world answered from its untyped menu (fake.mjs answer): any primitive is an answer there; a
// primitive inside a typed answer takes only a value of its own type. After the input's own meets
// parsed (lane hs-member-search, design/hs-member-search.md): the unit's parsed leaves (spec.mjs parsedLeaves: a member it
// hands to a date parser, `expiresAt` of any record it reads): a string leaf of the world under such a key (a row of a
// receiver's Map among them, run.mjs worldLeavesOf) takes the parser's strings, as the input's parsed leaves do in the
// draws (lane w9em), with no pair: a gate comparing a parse with the clock compares numbers no string meets.
// LEAN_BREAK=hs-member-search-parsed-world: none, as before
// (lane w9g34, design/w9g34-search-reads.md) the search's reading of live values (a draw's inputs, the world's answers) is lean's own: run as a render is (fake.mjs reading)
export function worldMeetChanges(...a) { return reading(() => worldMeetRead(...a)); }
function worldMeetRead(leaves, meets, varied = new Set(), parsed = null, texts = null) {
  const out = [], add = (at, b) => { if (!out.some((c) => JSON.stringify(c.at) === JSON.stringify(at) && Object.is(c.value, b))) out.push({ at, op: 'world', value: b, tier: MEET_TIER + 1, meet: true }); };
  for (const m of meets) if (!m.clock && m.at !== undefined && varied.has(m.at)) for (const b of m.bs) add(['world', m.at], b);
  // (design/survivor-clock-meets.md) a clock meet: the answer is a number the world gave, typed or not; its moves say so
  if (!broken('survivor-clock-meets')) for (const m of meets) if (m.clock && typeof m.at === 'string') for (const b of m.bs) if (!out.some((c) => c.at[1] === m.at && Object.is(c.value, b))) out.push({ at: ['world', m.at], op: 'world', value: b, tier: MEET_TIER + 1, meet: true, clock: true });
  // (lane hs-reach-chains) an object met in a lookup (fake.mjs objectMeetOf): an answer of the world on either side the
  // very object on the other (fake.mjs answer `ref:<path>`): an element the argument, the argument an element
  const refTo = (p, r) => { if (varied.has(p) && p !== r && !out.some((c) => c.at[1] === p && c.value === `ref:${r}`)) out.push({ at: ['world', p], op: 'world-kind', value: `ref:${r}`, tier: MEET_TIER + 1, meet: true }); };
  for (const m of meets) if (m.refs) { for (const e of m.into) refTo(e, m.ref); for (const r of m.refs) refTo(m.at, r); }
  // (lane m-hard-ask-next-gates) a parser's argument the world answered: the parser's text there
  if (!broken('parser-texts')) for (const m of meets) if (m.parse && typeof m.at === 'string' && varied.has(m.at)) for (const t of m.texts ?? [PARSERS[m.parse].text]) { const value = `lit:${JSON.stringify(t)}`; if (!out.some((c) => c.at[1] === m.at && c.value === value)) out.push({ at: ['world', m.at], op: 'world-kind', value, tier: MEET_TIER + 1, meet: true }); }
  // (lane m-hard-ask-typeof-kind) a read a kind test met: the world's answer there of the kind the test names
  if (!broken('typeof-kind-meets')) for (const m of meets) if (m.kind && typeof m.at === 'string' && varied.has(m.at) && KIND_SETS[m.kind] !== undefined && !out.some((c) => c.at[1] === m.at && c.value === KIND_SETS[m.kind])) out.push({ at: ['world', m.at], op: 'world-kind', value: KIND_SETS[m.kind], tier: MEET_TIER + 1, meet: true, ...(KIND_CLIMBS.has(m.kind) ? { climb: true, once: true } : {}) });
  const parsedAt = parsed?.keys?.length && parsed.strings?.length && !broken('hs-member-search-parsed-world') ? new Set(parsed.keys) : null;
  // (design/text-leaves.md) a string leaf of the world under a key the unit reads as a text (spec.mjs textLeaves) takes
  // the unit's own texts; the key is the leaf's last key, or the last member of its path. LEAN_BREAK=text-leaves: none
  const textAt = texts?.keys?.length && texts.strings?.length && !broken('text-leaves') ? new Set(texts.keys) : null;
  for (const { path: p, keys, value } of leaves) {
    const untyped = !keys.length && varied.has(p);
    for (const b of meetValues(meets, value, true)) if (untyped || (typeof b === typeof value && b !== null && value !== null)) add(['world', p, ...keys], b);
    if (textAt && typeof value === 'string') { const name = keys.length ? keys.at(-1) : /\.([A-Za-z_$][\w$]*)$/.exec(p)?.[1]; if (typeof name === 'string' && textAt.has(name)) for (const s of texts.strings) if (s !== value) add(['world', p, ...keys], s); }
    if (parsedAt && keys.length && typeof keys.at(-1) === 'string' && parsedAt.has(keys.at(-1)) && (typeof value === 'string' || value === null)) for (const s of parsed.strings) if (s !== value) add(['world', p, ...keys], s);
  }
  return out;
}
// (lane hs-typed, design/hs-typed-lists.md) The list changes of a run: a list of primitives the world answered (a typed
// answer's list, or the untyped menu's empty list: run.mjs worldListsOf) decides a guard by its contents, a filter's
// count (`kinds().filter((k) => k === K).length`), a loop over it, a lookup in it, and the draws give it elements apart
// from what the unit compares them against, or none. Its moves: the list made one and two elements long, each element a
// value the unit compares against: first the other side of a pair one of its own elements did not meet (meetValues),
// then the values the pairs of every run so far compared against (`pool`, the gates' other sides first), each only when
// the element's declared type admits it (the untyped menu: any primitive; no declared type: the elements' own type).
// A change sets the whole list `{ at: ['world', path, ...keys], op: 'world', value: [v] | [v, v] }` (fake.mjs edited
// copies it per run), in the meets' tier. LEAN_BREAK=hs-typed-lists: none
const LIST_VALUES = 2;
// (lane w9g34, design/w9g34-search-reads.md) the search's reading of live values (a draw's inputs, the world's answers) is lean's own: run as a render is (fake.mjs reading)
export function worldListChanges(...a) { return reading(() => worldListRead(...a)); }
function worldListRead(lists, meets, pool, defs) {
  if (broken('hs-typed-lists')) return [];
  const out = [];
  for (const { path: p, keys, value: xs, of, any, past: pl } of lists) {
    const pm = pl ? { pastList: true } : {}; // (design/used-lists.md) a list kept past the cap for a read past reach: its moves are offered there alone
    const admits = (b) => (any ? true : of ? fits(of, b, defs) : xs.length > 0 && typeof b === typeof xs[0]);
    const vals = [], add = (b) => { if (vals.length < LIST_VALUES && b !== null && b !== undefined && meetPrimitive(b) && !vals.some((x) => Object.is(x, b)) && admits(b)) vals.push(b); };
    for (const x of xs) for (const b of meetValues(meets, x, true)) add(b);
    if (!xs.length) for (const m of meets) if (m.empty) add(m.a); // (lane hs-meet-callees) an empty list: first the arguments this run looked up in an empty collection
    for (const b of pool) add(b);
    for (const v of vals) for (const n of [1, 2]) out.push({ at: ['world', p, ...keys], op: 'world', value: Array(n).fill(v), tier: MEET_TIER + 1, meet: true, ...pm });
    if (xs.length && !broken('past-empty')) out.push({ at: ['world', p, ...keys], op: 'world', value: [], tier: MEET_TIER + 1, meet: true, empties: true, ...pm }); // (design/past-empty.md) the list emptied: offered past reach alone, at a chain a later read reads (searchInputs listFor)
    // (lane m-hard-ask-typeof-kind) an empty list the untyped menu answered: one element that is an answer of the world
    // (fake.mjs kindSet `items`), so a test the unit makes of its elements (a kind test, a member read) is met in turn
    if (!xs.length && any && !keys.length && !broken('typeof-kind-meets')) out.push({ at: ['world', p], op: 'world-kind', value: 'items', tier: MEET_TIER + 1, meet: true, climb: true, once: true, ...pm });
  }
  return out;
}
// the element's and the field's declared shape inside a declared one (worldListsOf), else null
export const elementOf = (s, defs) => optionsOf(s, defs).find((o) => o.kind === 'array')?.of ?? null;
export const fieldOf = (s, k, defs) => { for (const o of optionsOf(s, defs)) { if (o.kind === 'record' && o.fields && Object.hasOwn(o.fields, k)) return o.fields[k].spec ?? null; if (o.kind === 'tuple' && typeof k === 'number') return o.items?.[k] ?? null; } return null; };
// The unblock changes of a run that threw (design/w9bm-world-decided.md): the run stopped at an answer the world gave
// from its untyped menu (a member read as null and then called, an empty value read further) or at a seeded fault, so
// the gates past it never ran. The answers it consumed that are no handle, latest first (what stopped it), each set to a
// handle, and a seeded fault taken back: `{ at: ['world', path], op: 'world-kind', value: 'fake' | 'ok' }` (fake.mjs
// answer, faultDraw; the world search's menu). A run such a change takes further (it consumed more of the world, or no
// longer threw) is climbed though it reached no target yet (searchInputs `further`). LEAN_BREAK=w9bm-unblock: none
export const UNBLOCK_PER_RUN = 3;
// (lane hs-search-depth, design/hs-search-depth.md) the guards on a parameter: a two-way condition of the unit (an if, a
// conditional, a loop's) that is a truth test of a path of one of the unit's parameters (`if (flag)`, `if (!opts.skip)`,
// `opts.a.b ? x : y`), the parameter never assigned in the unit, by the outcome that enters its first arm (T for `x`,
// F for `!x`). Each as { k, at, into, start, defaulted }: `at` the leaf (the parameter's index, then the keys),
// `defaulted` when the parameter has an initializer (an absent value takes it). Syntax only
export function paramGuards(sf, unit, table) {
  const u = (broken('implicit-ctor-plan') ? topLevelFunctions(sf).get(unit) : unitNamed(sf, unit)), node = u && (u.node ?? u.fn);
  if (!node || !node.parameters) return [];
  const names = new Map(); node.parameters.forEach((p, i) => { if (ts.isIdentifier(p.name)) names.set(p.name.text, { i, defaulted: !!p.initializer }); });
  if (!names.size) return [];
  const assigned = new Set(), look = (n) => { if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && ts.isIdentifier(unparen(n.left))) assigned.add(unparen(n.left).text); if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(n.operator) && ts.isIdentifier(unparen(n.operand))) assigned.add(unparen(n.operand).text); ts.forEachChild(n, look); };
  if (node.body) look(node.body);
  const pathOf = (e) => { e = stripRead(e); const keys = []; while (e && ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { keys.unshift(e.name.text); e = stripRead(e.expression); } if (!e || !ts.isIdentifier(e) || !names.has(e.text) || assigned.has(e.text)) return null; const p = names.get(e.text); return { at: [p.i, ...keys], defaulted: p.defaulted && !keys.length }; };
  const from = node.getStart(sf), to = node.end, out = [];
  for (const e of table) {
    if (e.start < from || e.end > to || e.mode !== 'truthy' || !e.arms.T?.length) continue;
    const c = conditionAt(node, e.cs, e.ce); if (!c) continue;
    let x = unparen(c), into = 'T';
    if (ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.ExclamationToken) { x = x.operand; into = 'F'; if (!e.arms.F?.length) continue; }
    const p = pathOf(x); if (p) out.push({ k: e.k, at: p.at, into, start: e.start, defaulted: p.defaulted });
  }
  return out;
}
// the guard-off changes of a run that threw (lane hs-search-depth): of the guards on a parameter whose entering outcome
// the run took (`hits`), the one written last (the nearest the throw), its leaf set to each falsy value its declared
// type admits (`false`, `null`, `0`, `''`; `undefined` only where no default stands in for it), or truthy for a `!x`
// guard (`true`, `1`), in the meets' tier as an unblock change: the call the guard let the run into is the one it left
// the unit in, and with the guard off the run goes on past it. LEAN_BREAK=hs-search-depth-guard-off: none
const FALSY = [false, null, 0, '', undefined], TRUTHY = [true, 1, 'lean'];
const specAt = (s, keys, defs) => { for (const k of keys) { const rec = optionsOf(s, defs).find((o) => o.kind === 'record' && o.fields && Object.hasOwn(o.fields, k)); if (!rec) return null; s = rec.fields[k].spec; } return s; };
export function guardOffChanges(guards, hits, threw, params, defs) {
  if (!threw || !guards?.length || !hits || broken('hs-search-depth-guard-off')) return [];
  let best = null; for (const g of guards) if (hits.has(`${g.tag}${g.into}`) && (!best || g.start > best.start)) best = g;
  if (!best) return [];
  const p = params[best.at[0]], s = p && specAt(p.spec, best.at.slice(1), defs); if (!s) return [];
  const out = [];
  for (const v of best.into === 'T' ? FALSY : TRUTHY) { if (v === undefined && best.defaulted) continue; if (fits(s, v, defs) && out.length < UNBLOCK_PER_RUN) out.push({ at: best.at, op: 'set', value: v, tier: MEET_TIER, unblock: true, guardOff: true }); }
  return out;
}
// (lane hs-reach-joint, design/hs-reach-joint.md) the conversions of an entry's own run: an answer of the world the run
// consumed under the key of a changed numeric conversion or ordered compare (compared.mjs changedConversions:
// `isNaN(v.getTime())` against `Number.isNaN(...)`, key `getTime()`) set to each answer the family disagrees on, as the
// world search's infection sets one on a draw (searchWorld worldInfect). The world search starts from the draws alone, so
// an answer only a search change brings (a method of an instance the search made, fake.mjs classAnswer `~own`) never
// took one: here the entry's change list holds them, in the meets' tier, CONVERSIONS_PER_RUN at most, the run's first
// reads first. LEAN_BREAK=hs-reach-joint-conversions: none
export const CONVERSIONS_PER_RUN = 6;
export function conversionChanges(answered, conversions) {
  if (!conversions?.size || broken('hs-reach-joint-conversions')) return [];
  const out = [];
  for (const { path: p, kind } of answered ?? []) for (const k of conversions.get(pathKey(p)) ?? []) if (k !== kind && out.length < CONVERSIONS_PER_RUN && !out.some((c) => c.at[1] === p && c.value === k)) out.push({ at: ['world', p], op: 'world-kind', value: k, tier: MEET_TIER, meet: true });
  return out;
}
export function unblockChanges(answered, threw, deref = null) { // deref: the kind the run's TypeError read a member of ('null', 'undefined'; run.mjs derefOf)
  if (!threw || broken('w9bm-unblock')) return [];
  const out = [];
  for (let i = answered.length - 1; i >= 0 && out.length < UNBLOCK_PER_RUN; i--) {
    const { path: p, kind, alts } = answered[i];
    if (kind === 'fake' || alts) continue; // (lane w9eo) an answer with its own alternatives (a call a catch's try makes) is no stop of the run
    out.push(p.startsWith('fault:') ? { at: ['world', p], op: 'world-kind', value: 'ok', tier: MEET_TIER, unblock: true } : { at: ['world', p], op: 'world-kind', value: 'fake', tier: MEET_TIER, unblock: true });
  }
  return [...out, ...derefUnblocks(answered, deref, out)];
}
// (p-reach-guards, design/deref-unblock.md) a run that stopped at `Cannot read properties of null (reading 'k')` stopped
// at an answer of that kind, which need not be among the run's last answers: a state cell read into a local
// (`const finishedWork = pendingFinishedWork`) before four more cells are read is dereferenced after them. The answers
// of the kind the TypeError names, latest first, DEREF_PER_RUN at most, become handles too (beside the run's last
// answers, unblockChanges). LEAN_BREAK=deref-unblock: the last answers alone, as before
export const DEREF_PER_RUN = 3;
function derefUnblocks(answered, deref, have) {
  if (!deref || broken('deref-unblock')) return [];
  const out = [];
  for (let i = answered.length - 1; i >= 0 && out.length < DEREF_PER_RUN; i--) {
    const { path: p, kind, alts } = answered[i];
    if (kind !== deref || alts || p.startsWith('fault:') || have.some((c) => c.at[1] === p) || out.some((c) => c.at[1] === p)) continue;
    out.push({ at: ['world', p], op: 'world-kind', value: 'fake', tier: MEET_TIER, unblock: true });
  }
  return out;
}
// an operand of a flag or product compared with 0 (meetTable 'absorb'): met with 0 when the draws made it nonzero
export function absorbPairOf(v) {
  if (isHandle(v)) return { a: undefined, at: String(v.__fakePath), bs: [0] };
  return typeof v === 'number' && v !== 0 && !Number.isNaN(v) ? { a: v, bs: [0] } : null;
}
// (p-reach-guards, design/flag-meets.md) the pairs of a flag test `l & r` whose result the run took (meetTable 'flag'):
// each operand that is a number or a handle may take the value that turns the test's outcome: with the other operand a
// known flag F (a nonzero 32-bit number), `v | F` where the test gave 0 and `v & ~F` where it gave nonzero; with the
// other operand unknown (a handle the world answered, a value no number), every flag (-1) or none (0). `all`: the
// operand's flips at the run's other flag tests so far, applied in turn (fl.all, keyed by the operand's value), so a
// gate that wants two flags of one value (`isIndex && isStorage`) has them in one change. A bigint never meets
export function flagPairsOf(l, r, result, all = null) {
  if (typeof result !== 'number' || typeof l === 'bigint' || typeof r === 'bigint') return [];
  const out = [], zero = (result | 0) === 0;
  for (const [v, o] of [[l, r], [r, l]]) {
    const F = typeof o === 'number' && (o | 0) !== 0 ? o | 0 : null;
    if (isHandle(v)) { out.push({ a: undefined, at: String(v.__fakePath), bs: [zero ? (F ?? -1) : 0], flag: true }); continue; }
    if (typeof v !== 'number') continue;
    const flip = (x) => (zero ? (F !== null ? x | F : -1) : (F !== null ? x & ~F : 0));
    const one = flip(v | 0), bs = [one];
    if (all) { const t = flip(all.has(v) ? all.get(v) : v | 0); all.set(v, t); if (!bs.includes(t)) bs.push(t); }
    if (!Object.is(one, v)) out.push({ a: v, bs, flag: true });
  }
  return out;
}
// what a meet probe holds of the left value: a real Map's or Set's keys, an array's elements (never a fake's), else the value
export function meetHeld(v) {
  if (v && typeof v === 'object' && !v.__isFake) {
    const tag = Object.prototype.toString.call(v);
    // (lane m-hard-survivors-class-identity, build A) only a real Map or Set (a Map's prototype holds the tag and no data: its keys
    // called on it threw into the program's comparison); LEAN_BREAK=snapshot-brand: by the tag alone, as before
    if ((tag === '[object Map]' && (broken('snapshot-brand') || utilTypes.isMap(v))) || (tag === '[object Set]' && (broken('snapshot-brand') || utilTypes.isSet(v)))) { // the built-in methods read the internal slots, whatever realm made the collection; no code of the program runs
      const keys = []; for (const k of (tag === '[object Map]' ? Map.prototype.keys.call(v) : Set.prototype.values.call(v))) { keys.push(k); if (keys.length >= 16) break; }
      return { collection: true, keys, obj: v, has: (x) => (tag === '[object Map]' ? Map.prototype.has.call(v, x) : Set.prototype.has.call(v, x)) };
    }
    if (Array.isArray(v)) { const keys = Array.prototype.slice.call(v, 0, 16); return { collection: true, keys, obj: v, has: (x) => Array.prototype.includes.call(v, x) }; }
    if ((tag === '[object WeakMap]' || tag === '[object WeakSet]') && !broken('collection-holds')) return { collection: true, keys: [], obj: v, has: (x) => { try { return tag === '[object WeakMap]' ? WeakMap.prototype.has.call(v, x) : WeakSet.prototype.has.call(v, x); } catch { return false; } } }; // (the lead, design/collection-holds.md)
  }
  return { value: v };
}
// (lane w9di) the receiver of a lookup site (run.mjs siteState.mt): a string is held as text, met by meetPairOf; anything
// else as meetHeld holds it. LEAN_BREAK=w9di-text-meet: a string receiver is held as a value, so it meets nothing
export const meetReceiver = (v) => (typeof v === 'string' && !broken('w9di-text-meet') ? { text: v } : meetHeld(v));
// ----- the values of the changed lines (design/w9l-bounded-and-moves.md): reach, infect, propagate -----
// The expressions of the unit whose value a changed line computes: a call's or a `new`'s arguments, an initialiser, the
// right of an assignment, what a return or a throw hands back, a condition. A function or class expression is left
// out (a wrapper would change the name it infers). The two sides' sequences of these values tell whether an input
// INFECTS: the change made a value differ even where the observation agrees (the difference was masked after it).
const valueKey = (n) => `${n.pos}:${n.end}:${n.kind}`;
const namesItself = (n) => { let e = n; while (ts.isParenthesizedExpression(e)) e = e.expression; return ts.isFunctionExpression(e) || ts.isArrowFunction(e) || ts.isClassExpression(e); };
export function valueSites(sf, unit, changed) {
  const u = (broken('implicit-ctor-plan') ? topLevelFunctions(sf).get(unit) : unitNamed(sf, unit));
  const node = u && (u.node ?? u.fn);
  if (!node) return [];
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const on = (n) => { for (let L = lineOf(n.getStart(sf)); L <= lineOf(n.end); L++) if (changed.has(L)) return true; return false; };
  const out = [], seen = new Set();
  const add = (n, cond = false) => { if (!n || namesItself(n) || ts.isSpreadElement(n) || !on(n) || seen.has(valueKey(n))) return; seen.add(valueKey(n)); out.push({ key: valueKey(n), pos: n.pos, end: n.end, cond }); };
  const assigns = new Set([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken, ts.SyntaxKind.AsteriskEqualsToken, ts.SyntaxKind.SlashEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken]);
  const visit = (n) => {
    const loads = ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require')); // a module the loader resolves by its literal keeps it as written
    if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && n.arguments && !loads) for (const a of n.arguments) add(a);
    if (ts.isVariableDeclaration(n) && n.initializer && !ts.isForInStatement(n.parent?.parent) && !ts.isForOfStatement(n.parent?.parent)) add(n.initializer);
    if (ts.isParameter(n) && n.initializer && !broken('hs-reach-state-param-default')) add(n.initializer); // (lane hs-reach-state, design/hs-reach-state.md) a parameter's default: computed when the call leaves the parameter out, so a changed default infects every such call; before, no value site read it, no draw infected and the world search had nothing to climb
    if (ts.isBinaryExpression(n) && assigns.has(n.operatorToken.kind)) add(n.right);
    if ((ts.isReturnStatement(n) || ts.isThrowStatement(n)) && n.expression) add(n.expression);
    if (ts.isIfStatement(n) || ts.isWhileStatement(n) || ts.isDoStatement(n)) add(n.expression, true);
    if (ts.isConditionalExpression(n)) add(n.condition, true);
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(node, visit);
  // a condition inside a value the reading already holds adds nothing that value does not show (a side that adds the
  // condition would only count one value more): it is read where no enclosing value reads it
  const inside = (c) => out.some((v) => !v.cond && v.pos <= c.pos && c.end <= v.end);
  // own (design/w9bd-early-exit.md): the value evaluates a changed line itself, one outside every function the value
  // only creates (an object literal whose method holds the change computes without running it; a property's name and
  // the punctuation on the line evaluate nothing); the world search's
  // `executed` counts only these (run.mjs executedOf). A function the value calls while it evaluates (an array's or a
  // string's method's callback, an immediately invoked function: drives.mjs calledNow, the rule that tells a handed-out
  // function, lane w9bf) runs with it, so a changed token in it is the value's own (design/w9bu-merge.md;
  // LEAN_BREAK=w9bu-own-called-now: every nested function is one the value only creates)
  const runsNow = (c) => !broken('w9bu-own-called-now') && calledNow(c);
  const ownOn = (n) => { let hit = false; const walk = (c) => { if (hit) return; if (c !== n && ts.isFunctionLike(c) && !runsNow(c)) return; if (!c.getChildCount(sf)) { const inert = (c.kind >= ts.SyntaxKind.FirstPunctuation && c.kind <= ts.SyntaxKind.LastPunctuation) || ((ts.isPropertyAssignment(c.parent) || ts.isMethodDeclaration(c.parent)) && c.parent.name === c); if (!inert && changed.has(lineOf(c.getStart(sf)))) hit = true; return; } c.getChildren(sf).forEach(walk); }; walk(n); return hit; };
  const nodes = new Map(); const index = (n) => { nodes.set(valueKey(n), n); ts.forEachChild(n, index); }; index(node);
  const linesOf = (n) => { const out = []; for (let L = lineOf(n.getStart(sf)); L <= lineOf(n.end); L++) if (changed.has(L)) out.push(L); return out; }; // the changed lines the value spans (its hunks, design/w9cw-hunk-witnesses.md)
  return out.filter((e) => !e.cond || !inside(e)).map((e, k) => ({ k, key: e.key, own: ownOn(nodes.get(e.key)), lines: linesOf(nodes.get(e.key)) }));
}
// the value marks: `state.v(file, k, value)` around each value site (the value comes back unchanged), after the branch marks
export function valueMarks(sites, abs, stateName) {
  const byKey = new Map(sites.map((e) => [e.key, e]));
  return (context) => {
    const f = context.factory;
    const visit = (node) => {
      const n = ts.visitEachChild(node, visit, context);
      const o = ts.getOriginalNode(node);
      const e = byKey.get(valueKey(o));
      if (!e || n.kind !== o.kind || !ts.isExpression(n)) return n;
      return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'v'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(e.k), n]);
    };
    return (sf) => ts.visitNode(sf, visit);
  };
}
// a value as the infection reading compares it: a primitive by itself, anything else by its kind alone, so the reading
// calls no getter, no trap and no conversion of the program's (the probe observes nothing the unit could tell)
export const seenValue = (v) => (v === null ? 'null' : typeof v === 'object' ? (Array.isArray(v) ? 'array' : 'object') : typeof v === 'function' ? 'function' : typeof v === 'symbol' ? 'symbol' : typeof v === 'bigint' ? `${v}n` : typeof v === 'number' && Object.is(v, -0) ? '-0' : `${typeof v}:${String(v)}`);

// the search's plan for a pair: the branch table of each file, the targets (side-tagged: P parent, C candidate) and the
// literals of both versions of the unit; with `reach` (design/w9i-reach.md) also the unit's changed statements, as
// targets `P:s<id>` / `C:s<id>` (`statements`)
// (lane m-hard-survivors, design/read-chain-order.md) the read chains of each target condition: every member, element or
// call chain the condition reads (`executionData.source`, `source[kState].state`, `outputTypes.length`), its root
// followed through the unit's locals (a const bound to a chain, a for-of variable over one: `item` of `items[i]`),
// closures of the unit included, to a parameter (`param:<index>`), the receiver (`this`) or a module name (an import:
// `NodeHelpers.getConnectionTypes()`). A chain is a list of steps: a member name, `[]` for an element read, `()` after
// a call's name. Syntax only. LEAN_BREAK=read-chain-order: none, and the search's order is the tiers' alone
// (lane m-hard-survivors, design/throw-shape-repair.md) the shape reads of the unit: every read of a member `X.m`, call
// `X.m(...)`, construction `new X.m(...)` and member write `X.p = v` in the unit and in the functions of its own file it
// calls by name or, for a member unit, the methods of its class it calls on `this` (one step), a receiver field the
// unit assigns from a parameter (`this.object = object`) read as that parameter, each with X's chain (guardChains' reading: through const locals and for-of variables to a
// parameter `param:i`, the receiver `this`, or a module name). SHAPE_READS: member name -> [{ chain, kind }], per plan.
// A run that throws a shape error (run.mjs shapeErrorOf: reading 'm' of null or undefined, `m` is not a function or
// not a constructor, creating 'p' on a primitive) names m; shapeRepairChanges repairs the places those chains reach.
// LEAN_BREAK=throw-shape-repair: none
export const SHAPE_READS = new Map(); export const SHAPE_REPAIRS_PER_RUN = 6;
export function shapeReads(sf, unit) {
  const fns = topLevelFunctions(sf), u = fns.get(unit), node = u && (u.node ?? u.fn), out = new Map();
  if (!node) return out;
  const bodies = [{ n: node, fn: u.fn ?? node }];
  const cls = unit.includes('.') ? unit.slice(0, unit.lastIndexOf('.')) : null; // a member unit's class: its methods called on `this` are read too
  const callees = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && fns.has(n.expression.text)) { const f = fns.get(n.expression.text); const b = f && (f.node ?? f.fn); if (b && !bodies.some((x) => x.n === b)) bodies.push({ n: b, fn: f.fn ?? b }); }
    if (cls && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === ts.SyntaxKind.ThisKeyword && ts.isIdentifier(n.expression.name) && fns.has(`${cls}.${n.expression.name.text}`)) { const f = fns.get(`${cls}.${n.expression.name.text}`); const b = f && (f.node ?? f.fn); if (b && !bodies.some((x) => x.n === b)) bodies.push({ n: b, fn: f.fn ?? b }); }
    ts.forEachChild(n, callees);
  };
  callees(node);
  // a receiver field the unit assigns from one of its parameters (`this.object = object`): a chain through `this.object` is that parameter's
  const unitFn = u.fn ?? node, unitParams = new Map(); (unitFn.parameters ?? []).forEach((q, i) => { if (ts.isIdentifier(q.name)) unitParams.set(q.name.text, i); });
  const fields = new Map(); const fieldsOf = (n) => { if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left) && n.left.expression.kind === ts.SyntaxKind.ThisKeyword && ts.isIdentifier(n.left.name)) { let r = n.right; while (r && (ts.isParenthesizedExpression(r) || ts.isAsExpression(r) || ts.isNonNullExpression(r))) r = r.expression; if (r && ts.isIdentifier(r) && unitParams.has(r.text) && !fields.has(n.left.name.text)) fields.set(n.left.name.text, unitParams.get(r.text)); } ts.forEachChild(n, fieldsOf); }; fieldsOf(node);
  for (const { n: body, fn } of bodies) {
    const params = new Map(); (fn.parameters ?? []).forEach((q, i) => { if (ts.isIdentifier(q.name)) params.set(q.name.text, i); });
    const own = body === node; // a callee's parameters are not the unit's inputs
    const binds = new Map();
    const bind = (n) => {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && n.parent && (n.parent.flags & ts.NodeFlags.Const) && !binds.has(n.name.text)) binds.set(n.name.text, { e: n.initializer, elem: false });
      if (ts.isForOfStatement(n) && ts.isVariableDeclarationList(n.initializer) && n.initializer.declarations.length === 1 && ts.isIdentifier(n.initializer.declarations[0].name) && !binds.has(n.initializer.declarations[0].name.text)) binds.set(n.initializer.declarations[0].name.text, { e: n.expression, elem: true });
      ts.forEachChild(n, bind);
    };
    bind(body);
    const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isAwaitExpression(e))) e = e.expression; return e; };
    const chainOf = (e, dd = 0) => {
      e = strip(e); if (!e || dd > 4) return null;
      if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { if (e.expression.kind === ts.SyntaxKind.ThisKeyword && fields.has(e.name.text)) return [`param:${fields.get(e.name.text)}`]; const c = chainOf(e.expression, dd); return c ? [...c, e.name.text] : null; }
      if (ts.isElementAccessExpression(e)) { const c = chainOf(e.expression, dd); return c ? [...c, '[]'] : null; }
      if (ts.isCallExpression(e)) { const c = chainOf(e.expression, dd); return c && c.length ? [...c.slice(0, -1), `${c[c.length - 1]}()`] : null; }
      if (e.kind === ts.SyntaxKind.ThisKeyword) return ['this'];
      if (ts.isIdentifier(e)) {
        if (params.has(e.text)) return own ? [`param:${params.get(e.text)}`] : null;
        const b = binds.get(e.text); if (b) { const c = chainOf(b.e, dd + 1); return c ? (b.elem ? [...c, '[]'] : c) : null; }
        return [e.text];
      }
      return null;
    };
    const add = (m, chain, kind) => { if (!chain) return; if (!out.has(m)) out.set(m, []); const xs = out.get(m); if (xs.length < 16 && !xs.some((x) => x.chain.join('.') === chain.join('.') && x.kind === kind)) xs.push({ chain, kind }); };
    const visit = (n) => {
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.name)) {
        let q = n.parent; while (q && ts.isParenthesizedExpression(q)) q = q.parent;
        const kind = q && ts.isCallExpression(q) && strip(q.expression) === n ? 'call' : q && ts.isNewExpression(q) && strip(q.expression) === n ? 'construct' : q && ts.isBinaryExpression(q) && q.left === n && q.operatorToken.kind === ts.SyntaxKind.EqualsToken ? 'write' : 'read';
        add(n.name.text, chainOf(n.expression), kind);
      }
      ts.forEachChild(n, visit);
    };
    visit(body);
  }
  return out;
}
// the repairs of a run that threw a shape error on member m: for each chain that reads m (or calls it, constructs it,
// writes it), the place the chain reaches. An input chain (`param:i` and its members; an element step as index 0) is
// walked on the run's inputs: where the walk meets null or undefined (a member drawn so, or absent) that place becomes a
// handle of no declared type (search.mjs applyChange `handle`, a fake with no spec: every member there, callable and
// constructible), where it meets a primitive
// a member is written on, a plain object; where the chain ends on a plain object that lacks the member it calls or
// constructs, that member becomes a handle. A receiver chain (`this.k...`) becomes the world's handle at that path
// (`world-kind` fake), as unblockChanges makes a stopped answer one. In the meets' tier, marked `unblock` (a repair that
// takes the run further is climbed, so the next shape error repairs the next read), SHAPE_REPAIRS_PER_RUN at most
export function shapeRepairChanges(inputs, shape) {
  if (!shape || !SHAPE_READS.size || broken('throw-shape-repair')) return [];
  const out = [], seen = new Set();
  const push = (c) => { const k = JSON.stringify([c.at, c.op, c.value ?? null]); if (seen.has(k) || out.length >= SHAPE_REPAIRS_PER_RUN) return; seen.add(k); out.push({ ...c, tier: MEET_TIER, unblock: true, repair: shape.member }); };
  for (const { chain, kind } of SHAPE_READS.get(shape.member) ?? []) {
    if (shape.kind === 'write' && kind !== 'write') continue;
    if (/^param:\d+$/.test(chain[0])) {
      const at = [Number(chain[0].slice(6))]; let v = inputs?.[at[0]], ok = true;
      if (at[0] >= (inputs?.length ?? 0)) continue;
      for (const step of chain.slice(1)) {
        if (v === null || v === undefined) break;
        if (typeof v !== 'object') break;
        if (v.__isFake) { ok = false; break; } // a handle answers every member: no shape error comes from it
        if (step === '[]') { if (!Array.isArray(v) || !v.length) { ok = false; break; } at.push(0); v = v[0]; continue; }
        if (step.endsWith('()')) { ok = false; break; } // a call's result is the world's, not the input's
        at.push(step); v = Object.hasOwn(v, step) ? v[step] : undefined;
      }
      if (!ok) continue;
      if (v === null || v === undefined) push({ at, op: 'handle', spec: null });
      else if (typeof v === 'object' && !Array.isArray(v) && (shape.kind === 'call' || shape.kind === 'construct') && (kind === 'call' || kind === 'construct') && (v[shape.member] === null || v[shape.member] === undefined)) push({ at: [...at, shape.member], op: 'handle', spec: null }); // the object is there and lacks the function it is called for
      else if (typeof v !== 'object' && (shape.kind === 'write' || shape.kind === 'read')) push({ at, op: 'set', value: {} });
    } else if (chain[0] === 'this' && chain.length > 1 && !chain.slice(1).some((x) => x === '[]' || x.endsWith('()'))) {
      push({ at: ['world', chain.join('.')], op: 'world-kind', value: 'fake' });
    }
  }
  return out;
}
export const GUARD_CHAINS = new Map();
// (design/used-lists.md) a world list a statement past a reached target reads: a place a use chain (`<tag>>`, what reads
// what a changed statement wrote, with its containers: design/past-reach.md) holds whole. run.mjs worldListsOf keeps such
// a list past its cap, and its moves go only to that read past reach (searchInputs listFor). LEAN_BREAK=used-lists: none
export const usedListAt = (p, keys) => { if (broken('used-lists') || broken('past-reach') || broken('use-chains')) return false; const used = [...GUARD_CHAINS].filter(([t]) => t.endsWith('>')).flatMap(([, cs]) => cs); if (!used.length) return false; const u = chainMatch(placeSteps(['world', p, ...keys]), used); return u.whole && u.m > 0; };
const CHAIN_DEPTH = 4;
const COERCE_CALLS = new Set(['String', 'Number', 'Boolean']), COERCE_FORMS = new Set(['trim', 'trimStart', 'trimEnd', 'toLowerCase', 'toUpperCase', 'toLocaleLowerCase', 'toLocaleUpperCase', 'toString', 'valueOf']); // (design/creation-gates.md "A coerced read")
// (design/typed-member-places.md) the world path of the first answer of a call the chain's steps up to `j` (the call
// step, `f()`) make, rooted at `name`, a binding the file imports from a module by name (`import { name } from 'm'`,
// `import { other as name } from 'm'`: `module:m.other`), then the member steps (`name.read()`), then `()#1`; null when
// the root is no such import or a step on the way is an element or a call
function importedCallPath(sf, steps, j) {
  const name = /^([A-Za-z_$][\w$]*)(\(\))?$/.exec(steps[0] ?? '')?.[1]; if (!name) return null;
  const mid = steps.slice(1, j + 1).map((s, i) => (i === j - 1 ? s.slice(0, -2) : s));
  if (mid.some((s) => !/^[A-Za-z_$][\w$]*$/.test(s))) return null;
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || st.importClause?.isTypeOnly) continue;
    const nb = st.importClause?.namedBindings, m = st.moduleSpecifier.text; if (!nb || !ts.isNamedImports(nb)) continue;
    for (const el of nb.elements) if (!el.isTypeOnly && el.name.text === name) return `module:${[m, el.propertyName?.text ?? name, ...mid].join('.')}()#1`;
  }
  return null;
}
export function guardChains(sf, unit, table, targets, statements = null) { // statements (design/read-chain-order.md "A statement's containers"): the unit's changed statements that are targets, [{ tag, start, end }]
  const u = (broken('implicit-ctor-plan') ? topLevelFunctions(sf).get(unit) : unitNamed(sf, unit)), node = u && (u.node ?? u.fn), out = new Map();
  if (!node) return out;
  const binds = new Map(); // a local's name -> the expression it is bound to (`[]` appended for a for-of variable), with the keys a pattern unpacked it by; or the parameter whose pattern unpacked it
  // (design/read-chain-order.md "Unpacked names") each name a binding pattern unpacks, with the keys that lead to it (a
  // list element is `[]`); a rest element and a computed key are not read. LEAN_BREAK=unpacked-chains: none
  const unpackOn = !broken('unpacked-chains'), isPattern = (n) => ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n);
  const unpack = (pattern, to, keys = []) => { for (const el of pattern.elements) { if (!ts.isBindingElement(el) || el.dotDotDotToken) continue; const key = ts.isArrayBindingPattern(pattern) ? '[]' : el.propertyName ? (ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName) ? el.propertyName.text : null) : ts.isIdentifier(el.name) ? el.name.text : null; if (key === null) continue; if (ts.isIdentifier(el.name)) to(el.name.text, [...keys, key]); else if (isPattern(el.name) && keys.length < CHAIN_DEPTH) unpack(el.name, to, [...keys, key]); } };
  const params = new Map(); const fnOf = u.fn ?? node; (fnOf.parameters ?? []).forEach((p, i) => { if (ts.isIdentifier(p.name)) params.set(p.name.text, i); else if (unpackOn && isPattern(p.name)) unpack(p.name, (name, keys) => { if (!binds.has(name)) binds.set(name, { param: i, keys }); }); });
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && n.parent && (n.parent.flags & ts.NodeFlags.Const) && !binds.has(n.name.text)) binds.set(n.name.text, { e: n.initializer, elem: false });
    if (ts.isForOfStatement(n) && ts.isVariableDeclarationList(n.initializer) && n.initializer.declarations.length === 1 && ts.isIdentifier(n.initializer.declarations[0].name) && !binds.has(n.initializer.declarations[0].name.text)) binds.set(n.initializer.declarations[0].name.text, { e: n.expression, elem: true });
    if (unpackOn && ts.isVariableDeclaration(n) && isPattern(n.name) && n.initializer && n.parent && (n.parent.flags & ts.NodeFlags.Const)) unpack(n.name, (name, keys) => { if (!binds.has(name) && !params.has(name)) binds.set(name, { e: n.initializer, elem: false, keys }); });
    if (unpackOn && ts.isForOfStatement(n) && ts.isVariableDeclarationList(n.initializer) && n.initializer.declarations.length === 1 && isPattern(n.initializer.declarations[0].name)) unpack(n.initializer.declarations[0].name, (name, keys) => { if (!binds.has(name) && !params.has(name)) binds.set(name, { e: n.expression, elem: true, keys }); });
    if (!broken('use-chains') && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.name) && LIST_CALLBACKS.has(n.expression.name.text) && n.arguments.length >= 1) { // (design/past-reach.md) the element name of a list-method callback leads to the receiver's element
      const cb = n.arguments[0], p = cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) ? cb.parameters[n.expression.name.text.startsWith('reduce') ? 1 : 0] : null;
      if (p && ts.isIdentifier(p.name)) { if (!binds.has(p.name.text) && !params.has(p.name.text)) binds.set(p.name.text, { e: n.expression.expression, elem: true }); }
      else if (p && unpackOn && isPattern(p.name)) unpack(p.name, (name, keys) => { if (!binds.has(name) && !params.has(name)) binds.set(name, { e: n.expression.expression, elem: true, keys }); });
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isAwaitExpression(e))) e = e.expression; return e; };
  const chainOf = (e, d = 0) => { // [steps] or null
    e = strip(e); if (!e || d > CHAIN_DEPTH) return null;
    if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { const c = chainOf(e.expression, d); return c ? [...c, e.name.text] : null; }
    if (ts.isElementAccessExpression(e)) { const c = chainOf(e.expression, d); return c ? [...c, '[]'] : null; }
    // (design/creation-gates.md "A coerced read") a value the unit coerces before it tests it is read where the coerced
    // value comes from: `String(x)`, `Number(x)`, `Boolean(x)`; a text form of it (`x.trim()`, `x.toLowerCase()`); the
    // left of `x ?? d` / `x || d`. `const id = String(args?.id ?? '').trim()` reads `args.id`. LEAN_BREAK=coerced-chains: none
    if (!broken('coerced-chains')) {
      if (ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || e.operatorToken.kind === ts.SyntaxKind.BarBarToken)) return chainOf(e.left, d);
      if (ts.isCallExpression(e) && e.arguments.length === 1 && ts.isIdentifier(e.expression) && COERCE_CALLS.has(e.expression.text)) return chainOf(e.arguments[0], d);
      if (ts.isCallExpression(e) && !e.arguments.length && ts.isPropertyAccessExpression(e.expression) && ts.isIdentifier(e.expression.name) && COERCE_FORMS.has(e.expression.name.text)) return chainOf(e.expression.expression, d);
    }
    if (ts.isCallExpression(e)) { const c = chainOf(e.expression, d); return c && c.length ? [...c.slice(0, -1), `${c[c.length - 1]}()`] : null; }
    if (ts.isConditionalExpression(e)) return chainOf(e.whenTrue, d) ?? chainOf(e.whenFalse, d);
    if (e.kind === ts.SyntaxKind.ThisKeyword) return ['this'];
    if (ts.isIdentifier(e)) {
      if (params.has(e.text)) return [`param:${params.get(e.text)}`];
      const b = binds.get(e.text); if (b) { const c = b.e ? chainOf(b.e, d + 1) : [`param:${b.param}`]; return c ? [...c, ...(b.elem ? ['[]'] : []), ...(b.keys ?? [])] : null; }
      return [e.text];
    }
    return null;
  };
  const readsInto = (root, chains) => { // every member, element or call chain an expression reads, a call's arguments included
    const walk = (n) => {
      if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isCallExpression(n) || ts.isIdentifier(n)) {
        const c = chainOf(n); if (c && c.length && !chains.some((x) => x.join('.') === c.join('.'))) chains.push(c);
        if (!ts.isIdentifier(n)) { if (ts.isCallExpression(n)) n.arguments.forEach(walk); if (ts.isElementAccessExpression(n)) walk(n.argumentExpression); }
        return;
      }
      ts.forEachChild(n, walk);
    };
    walk(root); return chains;
  };
  for (const t of targets) {
    const k = Number(String(t).slice(0, -1)), e = table[k]; if (!e) continue;
    const cond = conditionAt(node, e.cs, e.ce); if (!cond) continue;
    const chains = readsInto(cond, []);
    if (chains.length) out.set(t, chains.slice(0, 16));
  }
  // (design/read-chain-order.md "A statement's containers") a changed statement that is a target of its own: the read
  // chains of each for-of or for-in collection it lies in and of the receiver of each list-method callback it lies in,
  // up to the unit. LEAN_BREAK=statement-chains: none
  if (!broken('statement-chains')) for (const s of statements ?? []) {
    let at = null; const find = (n) => { if (n.getStart(sf) <= s.start && n.end >= s.end) { at = n; ts.forEachChild(n, find); } }; find(node);
    // (design/creation-gates.md) a statement inside a function the unit makes (a callback it hands to a call or puts in a
    // prop) runs only when that function was made: the conditions on the way from where it is made up to the function
    // that makes it are containers too (an `if` or a conditional it lies in, the left of `&&` / `||` / `??` it is the
    // right of, and each earlier `if` of a block it lies in whose branch always exits). LEAN_BREAK=creation-gates: none
    const exits = (st) => { if (!st) return false; if (ts.isReturnStatement(st) || ts.isThrowStatement(st)) return true; if (ts.isBlock(st)) return exits(st.statements[st.statements.length - 1]); if (ts.isIfStatement(st)) return !!st.elseStatement && exits(st.thenStatement) && exits(st.elseStatement); return false; };
    const gatesInto = (fn, chains) => { for (let c = fn, a = fn.parent; a && a !== node && !ts.isFunctionLike(a) && !ts.isSourceFile(a); c = a, a = a.parent) {
      if (ts.isIfStatement(a) && c !== a.expression) readsInto(a.expression, chains);
      else if (ts.isConditionalExpression(a) && c !== a.condition) readsInto(a.condition, chains);
      else if (ts.isBinaryExpression(a) && a.right === c && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(a.operatorToken.kind)) readsInto(a.left, chains);
      else if (ts.isBlock(a) || ts.isCaseClause(a) || ts.isDefaultClause(a)) for (const st of a.statements) { if (st === c) break; if (ts.isIfStatement(st) && exits(st.thenStatement)) readsInto(st.expression, chains); }
    } };
    const containersInto = (from, chains) => { for (let n = from; n && n !== node && n.parent; n = n.parent) {
      const p = n.parent;
      if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && !broken('creation-gates')) gatesInto(n, chains);
      if ((ts.isForOfStatement(p) || ts.isForInStatement(p)) && p.statement === n) readsInto(p.expression, chains);
      else if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && ts.isCallExpression(p) && p.arguments.includes(n) && ts.isPropertyAccessExpression(p.expression) && ts.isIdentifier(p.expression.name) && LIST_CALLBACKS.has(p.expression.name.text)) readsInto(p.expression.expression, chains);
    } return chains; };
    const chains = containersInto(at, []);
    if (chains.length) out.set(s.tag, chains.slice(0, 16));
    // (design/past-reach.md) what reads what the statement wrote: the locals it writes (the root name of a call's receiver
    // or of an assignment's left side, a declared name; never a parameter), then every later expression that reads one, with
    // its containers: the tag `<tag>>`. LEAN_BREAK=use-chains: none
    if (!broken('use-chains') && at && at.end === s.end) {
      const rootName = (e) => { e = strip(e); while (e && (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isCallExpression(e))) e = strip(e.expression); return e && ts.isIdentifier(e) ? e.text : null; };
      const wrote = new Set();
      if (ts.isExpressionStatement(at)) { const x = strip(at.expression); if (x && ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression)) { const r = rootName(x.expression.expression); if (r) wrote.add(r); } else if (x && ts.isBinaryExpression(x) && x.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && x.operatorToken.kind <= ts.SyntaxKind.LastAssignment) { const r = rootName(x.left); if (r) wrote.add(r); } }
      else if (ts.isVariableStatement(at)) for (const d of at.declarationList.declarations) { if (ts.isIdentifier(d.name)) wrote.add(d.name.text); else if (isPattern(d.name)) unpack(d.name, (name) => wrote.add(name)); }
      for (const w of [...wrote]) if (params.has(w)) wrote.delete(w);
      const uses = [];
      const seek = (n) => { if (ts.isIdentifier(n) && wrote.has(n.text) && n.getStart(sf) >= s.end && uses.length < 8 && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !((ts.isVariableDeclaration(n.parent) || ts.isBindingElement(n.parent) || ts.isParameter(n.parent)) && n.parent.name === n)) { let top = n; while (top.parent && (((ts.isPropertyAccessExpression(top.parent) || ts.isElementAccessExpression(top.parent) || ts.isCallExpression(top.parent)) && top.parent.expression === top))) top = top.parent; uses.push(top); } ts.forEachChild(n, seek); };
      if (wrote.size) seek(node);
      const used = []; for (const u of uses) { readsInto(u, used); containersInto(u, used); }
      if (used.length) out.set(`${s.tag}>`, used.slice(0, 16));
    }
  }
  // (design/typed-member-places.md) a chain that starts at the answer of a call of a function the file imports by name
  // (`f()`, `a`: the name neither a parameter nor a local of the unit) reads a member of what the world answered that
  // call, at `module:<specifier>.<name>()#<n>` (fake.mjs request): the chain carries that place for the first call,
  // non-enumerable (`world`), its steps unchanged. LEAN_BREAK=typed-member-places: none
  if (!broken('typed-member-places')) for (const cs of out.values()) for (const c of cs) {
    const j = c.findIndex((s) => typeof s === 'string' && s.endsWith('()')), root = typeof c[0] === 'string' ? c[0].replace(/\(\)$/, '') : '';
    if (j < 0 || c.world || params.has(root) || binds.has(root)) continue;
    const w = importedCallPath(sf, c, j); if (w) Object.defineProperty(c, 'world', { value: { path: w, keys: c.slice(j + 1) } });
  }
  return out;
}
// a change's place as steps: an input path [i, ...keys] is `param:i` then its keys (an element index as `[]`); a world
// path (`module:pkg.NodeHelpers.getConnectionTypes()#1`, `arg0.nodeTypes.get()#2.description`, `this.x`) its dotted steps,
// a call's answer count dropped, `argN` as `param:N`
export function placeSteps(at) {
  if (!Array.isArray(at) || !at.length) return [];
  if (at[0] === 'world') { const p = String(at[1] ?? ''); const steps = p.replace(/^module:[^.]*\./, '').replace(/#\d+/g, '').replace(/\[\d+\]/g, '.[]').split('.').filter(Boolean).map((x) => (/^arg\d+$/.test(x) ? `param:${x.slice(3)}` : x)); return [...steps, ...at.slice(2).map((k) => (typeof k === 'number' ? '[]' : String(k)))]; }
  if (typeof at[0] !== 'number') return [];
  return [`param:${at[0]}`, ...at.slice(1).map((k) => (typeof k === 'number' ? '[]' : String(k)))];
}
// how much of a change's place a read chain holds: the longest m with the place's last m steps the chain's first m
// (an element step matches an element step); whole: the place's every step is the chain's start (the change sets the
// place the chain reads, or a container it reads through)
export function chainMatch(steps, chains) {
  let best = 0, whole = false;
  for (const c of chains) for (let m = Math.min(steps.length, c.length); m > best; m--) { let ok = true; for (let j = 0; j < m; j++) if (steps[steps.length - m + j] !== c[j]) { ok = false; break; } if (ok) { best = m; whole = m === steps.length; break; } }
  return { m: best, whole };
}
export function searchPlan(parent, candidate, unit, readText, { reach = false, resolve = null } = {}) {
  const tP = readText(parent), tC = readText(candidate);
  const pairKey = `${path.resolve(parent)}\n${path.resolve(candidate)}\n${reach}`;
  let pair = sideFiles.get(pairKey);
  if (!pair || pair.tP !== tP || pair.tC !== tC) {
    const sfP = readingOf(parent, tP);
    const sfC = readingOf(candidate, tC);
    const ch = changedLines(tP, tC);
    const index = hunkIndex(ch.hunks);
    // (lane hs-meet-callees) the callees of each side's changed functions: those of its own file join its meet spans,
    // those of another file are that file's meet probes (`callees`: abs -> { meets }, one entry per pair, so the loader
    // compiles each once, run.mjs compileWithSites)
    const absP = path.resolve(parent), absC = path.resolve(candidate), own = { [absP]: [], [absC]: [] }, other = new Map();
    if (reach && resolve && !broken('w9bm-meet')) for (const [abs, sf, changed] of [[absP, sfP, ch.parent], [absC, sfC, ch.candidate]]) {
      const roots = [...topLevelFunctions(sf)].filter(([, u]) => { const n = u.node ?? u.fn; return n && touches([sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, sf.getLineAndCharacterOfPosition(n.end).line + 1], changed); }).map(([k]) => k);
      for (const [to, spans] of calleeSpans(abs, sf, roots, { resolve, read: readText })) {
        if (to === abs) own[abs].push(...spans);
        else if (to !== absP && to !== absC) { if (!other.has(to)) other.set(to, []); for (const s of spans) if (!other.get(to).some((x) => x[0] === s[0] && x[1] === s[1])) other.get(to).push(s); }
      }
    }
    const callees = {};
    for (const [to, spans] of other) { try { const sf = readingOf(to, readText(to)), meets = meetTable(sf, spans); if (meets.length) callees[to] = { tag: 'callee', meets }; } catch { /* a file lean cannot read is no probe */ } }
    pair = { tP, tC, sfP, sfC, ch, index, callees, files: (() => { const hk = reach ? headChanges(sfP, sfC) : null; return { [absP]: sideProbes(parent, 'P', sfP, ch.parent, reach, index, own[absP], hk?.P), [absC]: sideProbes(candidate, 'C', sfC, ch.candidate, reach, index, own[absC], hk?.C) }; })() }; // (design/head-entry.md) the heads that changed, read across both versions
    sideFiles.clear(); sideFiles.set(pairKey, pair); // one pair at a time: a worker checks the units of one pair in a row
  }
  const { sfP, sfC, ch, files, index, callees } = pair;
  const P = files[path.resolve(parent)], C = files[path.resolve(candidate)], tables = { P: P.table, C: C.table }, reachOf = { P: P.reach, C: C.reach };
  const bP = unitBranches(sfP, unit, tables.P, ch.parent, P.reach, reach), bC = unitBranches(sfC, unit, tables.C, ch.candidate, C.reach, reach);
  const statements = [...bP.statements.map((t) => `P:${t}`), ...bC.statements.map((t) => `C:${t}`)];
  // (lane w9dd) the split targets: a condition whose own text changed on both sides of one hunk (`Number.isInteger(r.id)`
  // against `Number.isSafeInteger(r.id)`) is a target `X:<parent k>|<candidate k>` reached by an input on which the two
  // sides answer it differently. Each side's T and F, reached on inputs where the sides agree, say nothing of where the
  // change is: the input that splits the two conditions is the one the change acts on (reach, then infect). The owned
  // conditions of a hunk pair in their order, when both sides hold as many; otherwise no split target for that hunk
  // (tests/break.mjs search-split-target)
  const splits = [];
  if (!broken('search-split-target')) {
    const byHunk = (side, F, owned, changed) => { const m = new Map(); for (const k of owned) for (const h of index.ofRange(side, F.table[k].cond, changed)) { if (!m.has(h)) m.set(h, []); m.get(h).push(k); } return m; };
    const hp = byHunk('parent', P, bP.owned, ch.parent), hc = byHunk('candidate', C, bC.owned, ch.candidate);
    for (const [h, ps] of hp) { const cs = hc.get(h); if (cs && cs.length === ps.length) ps.forEach((pk, j) => splits.push({ tag: `X:${pk}|${cs[j]}`, p: pk, c: cs[j], hunk: h })); }
  }
  const withSplits = (hits) => { for (const x of splits) if ((hits.has(`P:${x.p}T`) && hits.has(`C:${x.c}F`)) || (hits.has(`P:${x.p}F`) && hits.has(`C:${x.c}T`))) hits.add(x.tag); return hits; };
  const targets = [...bP.targets.map((t) => `P:${t}`), ...bC.targets.map((t) => `C:${t}`), ...statements, ...splits.map((x) => x.tag)];
  SHAPE_READS.clear(); if (!broken('throw-shape-repair')) for (const sf of [sfC, sfP]) for (const [m, xs] of shapeReads(sf, unit)) { if (!SHAPE_READS.has(m)) SHAPE_READS.set(m, []); for (const x of xs) if (!SHAPE_READS.get(m).some((y) => y.chain.join('.') === x.chain.join('.') && y.kind === x.kind)) SHAPE_READS.get(m).push(x); } // (lane m-hard-survivors, design/throw-shape-repair.md)
  if (!broken('read-chain-order')) { GUARD_CHAINS.clear(); for (const [side, sf, table, b] of [['P', sfP, tables.P, bP], ['C', sfC, tables.C, bC]]) for (const [k, cs] of guardChains(sf, unit, table, b.targets, b.statements.map((t) => { const r = reachOf[side][Number(t.slice(1))]; return r ? { tag: t, start: r.start, end: r.end } : null; }).filter(Boolean))) GUARD_CHAINS.set(`${side}:${k}`, cs); } // (lane m-hard-survivors, design/read-chain-order.md)
  const strings = [...new Set([...bC.literals.strings, ...bP.literals.strings])], numbers = [...new Set([...bC.literals.numbers, ...bP.literals.numbers])];
  const loops = [...bC.loops, ...bP.loops.filter((l) => !bC.loops.some((x) => JSON.stringify(x.at) === JSON.stringify(l.at)))]; // (lane w9bf) the loops a changed line sits in, either version
  const near = { strings: [...new Set([...bC.literals.near.strings, ...bP.literals.near.strings])], numbers: [...new Set([...bC.literals.near.numbers, ...bP.literals.near.numbers])], inner: [...new Set([...(bC.literals.near.inner ?? []), ...(bP.literals.near.inner ?? [])])], truths: [...new Set([...(bC.literals.near.truths ?? []), ...(bP.literals.near.truths ?? [])])], owns: [...new Set([...(bC.literals.near.owns ?? []), ...(bP.literals.near.owns ?? [])])], classes: [...(bC.literals.near.classes ?? []), ...(bP.literals.near.classes ?? []).filter((t) => !(bC.literals.near.classes ?? []).some((x) => x.key === t.key && x.cls === t.cls))], pairs: [...(bC.literals.near.pairs ?? []), ...(bP.literals.near.pairs ?? []).filter((t) => !(bC.literals.near.pairs ?? []).some((x) => JSON.stringify(x) === JSON.stringify(t)))], bits: [...(bC.literals.near.bits ?? []), ...(bP.literals.near.bits ?? []).filter((t) => !(bC.literals.near.bits ?? []).some((x) => x.param === t.param && x.key === t.key))] };
  // (lane hs-pass-bounded, design/hs-pass-bounded.md) the compared members (lane hs-compared-members) on the pair path too:
  // each side's, with those of the tests that decide its target conditions' locals (decidedMembers), the candidate's
  // first. LEAN_BREAK=hs-pass-bounded-members: none (the pair path's plan dropped them before)
  if (!broken('hs-pass-bounded-members')) { const mC = decidedMembers(sfC, unit, tables.C, bC.targets, bC.literals.near.members ?? [], { strings: bC.literals.near.strings, numbers: bC.literals.near.numbers }), mP = decidedMembers(sfP, unit, tables.P, bP.targets, bP.literals.near.members ?? [], { strings: bP.literals.near.strings, numbers: bP.literals.near.numbers }); near.members = [...mC, ...mP.filter((t) => !mC.some((x) => JSON.stringify(x) === JSON.stringify(t)))].map((m) => ({ ...m, values: [...m.values] })); }
  const statementOf = (tag) => { const [side, rest] = tag.split(':'); const r = reachOf[side][Number(rest.slice(1))]; return { side: side === 'P' ? 'parent' : 'candidate', line: r.line, endLine: r.endLine, statement: r.text }; };
  const describe = (tag) => { const [side, rest] = tag.split(':'); if (side === 'X') { const x = splits.find((y) => y.tag === tag); return { side: 'both', line: tables.P[x.p].cond[0], condition: `${tables.P[x.p].text} / ${tables.C[x.c].text}`, outcome: 'split' }; } if (rest.startsWith('s')) return statementOf(tag); const k = Number(rest.slice(0, -1)); const e = tables[side][k]; return { side: side === 'P' ? 'parent' : 'candidate', line: e.cond[0], condition: e.text, outcome: rest.slice(-1) }; };
  // the value sites are the unit's (the world search, w9l); the pair's probes are cached across its units (w9i), so each unit's plan holds its own copy of the file entries
  const values = { P: valueSites(sfP, unit, ch.parent), C: valueSites(sfC, unit, ch.candidate) };
  // the hunks (design/w9cw-hunk-witnesses.md): per value site its hunks (valueHunks, by the side's file), per target its
  // hunks (hunksOfTarget), the hunk a site line lies in (hunkOf). `lines` is the record's form of a hunk
  const valueHunks = { P: values.P.map((v) => index.ofLines('parent', v.lines)), C: values.C.map((v) => index.ofLines('candidate', v.lines)) };
  const planFiles = { [path.resolve(parent)]: { ...P, values: values.P, valueHunks: valueHunks.P }, [path.resolve(candidate)]: { ...C, values: values.C, valueHunks: valueHunks.C } };
  // a hunk is the unit's (`unit`) when it holds a line of the unit's span on either side, or sits inside it (a deletion)
  const spanOf = (sf) => { const u = (broken('implicit-ctor-plan') ? topLevelFunctions(sf).get(unit) : unitNamed(sf, unit)), node = u && (u.node ?? u.fn); return node ? [sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, sf.getLineAndCharacterOfPosition(node.end).line + 1] : null; };
  const spans = { parent: spanOf(sfP), candidate: spanOf(sfC) };
  const inUnit = (h) => ['parent', 'candidate'].some((side) => { const s = spans[side]; if (!s) return false; const r = h[side]; return r ? r[0] <= s[1] && r[1] >= s[0] : h.before[side] !== null && s[0] < h.before[side] && h.before[side] <= s[1]; });
  const hunks = ch.hunks.map((h, id) => ({ id, lines: { parent: h.parent, candidate: h.candidate }, before: h.before, unit: inUnit(h) }));
  const hunkOf = (side, line) => index.of(side, line);
  const hunksOfTarget = (tag) => { const [side, rest] = tag.split(':'); if (side === 'X') return [splits.find((y) => y.tag === tag)?.hunk].filter((h) => h !== undefined); const F = side === 'P' ? P : C; return rest.startsWith('s') ? F.reachHunks[Number(rest.slice(1))] ?? [] : F.branchHunks[Number(rest.slice(0, -1))] ?? []; };
  // the reads a changed numeric conversion takes, or a changed ordered comparison holds against a number (lane w9dh), on
  // either side (compared.mjs changedConversions; the world search's infection); each gated by its own break in comparedTable
  let conversions = new Map();
  if (!broken('w9aj-world-conversions') || !broken('w9dh-world-boundaries')) { try { for (const [t, f, c] of [[tP, parent, ch.parent], [tC, candidate, ch.candidate]]) for (const [k, ks] of changedConversions(comparedTable(t, f), c)) conversions.set(k, [...new Set([...(conversions.get(k) ?? []), ...ks])]); } catch { conversions = new Map(); } }
  // the hunk proposals (design/w9dk-hunk-proposals.md): per hunk of the unit, the values its changed expressions'
  // two sides disagree on, on the input paths they read; each with the targets of its hunk (the inputs that ran it)
  let proposals = [];
  if (!broken('w9dk-hunk-proposals')) { try { const uP = broken('implicit-ctor-plan') ? topLevelFunctions(sfP).get(unit) : unitNamed(sfP, unit), uC = broken('implicit-ctor-plan') ? topLevelFunctions(sfC).get(unit) : unitNamed(sfC, unit), hp = hunkProposals({ parent: { sf: sfP, unit: uP }, candidate: { sf: sfC, unit: uC } }, ch.hunks, (h, id) => hunks[id].unit); proposals = hp.map((p) => ({ ...p, targets: targets.filter((t) => hunksOfTarget(t).includes(p.hunk)) })); planFiles[path.resolve(parent)].reads = hp.reads.parent; planFiles[path.resolve(candidate)].reads = hp.reads.candidate; } catch { proposals = []; } } // (lane hs-proposal-reach) the read sites each side's file probes (run.mjs compileWithSites, readMarks)
  // (lane hs-pass-bounded, design/hs-pass-bounded.md) a hunk proposal at a read site of a local's member (`['@',
  // 'pairedItemData.input']`: the read's holder is no parameter path hunkProposals could name) reaches an input only
  // where the run's read took a world answer or a drive argument (changesOf `reads`, run.mjs readPlace); a member of a
  // plain object the input holds has no such place. Its primitive values join the compared members at the member's name
  // (changesOf `members`: set where the declared type says nothing of the member), so the object the read took them
  // from can hold them. LEAN_BREAK=hs-pass-bounded-read-members: none
  if (!broken('hs-pass-bounded-read-members') && !broken('hs-pass-bounded-members')) for (const p of proposals) {
    const m = p.at?.[0] === '@' && typeof p.at[1] === 'string' ? /\.([A-Za-z_$][\w$]*)$/.exec(p.at[1]) : null, x = p.value;
    if (!m || x === ABSENT || (x !== null && typeof x === 'object') || typeof x === 'function' || SKIP_MEMBERS.has(m[1]) || Object.hasOwn(Object.prototype, m[1])) continue;
    let en = near.members.find((e) => e.key === m[1]);
    if (!en) { if (near.members.length >= MEMBER_KEYS) continue; en = { key: m[1], values: [] }; near.members.push(en); }
    if (en.values.length < MEMBER_VALUES && !en.values.some((y) => Object.is(y, x))) en.values.push(x);
  }
  const guardsOff = [...paramGuards(sfP, unit, tables.P).map((g) => ({ ...g, tag: `P:${g.k}` })), ...paramGuards(sfC, unit, tables.C).map((g) => ({ ...g, tag: `C:${g.k}` }))]; // (lane hs-search-depth) the guards on a parameter, either side
  // (lane m-speed, design/witness-control.md) the changed code a run executes beyond the changed statements: an outcome
  // whose arm holds a changed line (a changed expression in a concise arrow body or a conditional's arm, a handed-out
  // callback a drive runs). LEAN_BREAK=reach-changed-arms: the changed statements alone, as before
  const changedArms = broken('reach-changed-arms') ? [] : [...(bP.armTargets ?? []).map(([t, line]) => ({ tag: `P:${t}`, side: 'parent', line })), ...(bC.armTargets ?? []).map(([t, line]) => ({ tag: `C:${t}`, side: 'candidate', line }))];
  return { files: planFiles, callees, targets, statements, changedArms, guardsOff, ownReads: ownDerefReads([[sfP, unit], [sfC, unit]]), literals: { strings, numbers, near, loops, proposals }, conversions, changed: { parent: ch.parent.size, candidate: ch.candidate.size }, changedLines: ch, splits: splits.map((x) => x.tag), withSplits, values: { parent: values.P.length, candidate: values.C.length }, describe, statementOf, hunks, hunkOf, hunksOfTarget };
}

// ----- the changes of one input: leaves walked with their declared types -----
export const SAFE_EDGES = [0, -0, 1, -1, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1, Number.MIN_SAFE_INTEGER, Number.MIN_SAFE_INTEGER - 1, Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE]; // the boundaries of a number: zero of both signs, the unit, the safe integers on and just off each end, the largest and the smallest magnitudes
const isPlain = (v) => !!v && typeof v === 'object' && !v.__isFake && !Array.isArray(v) && (Object.getPrototypeOf(v) === null || Object.getPrototypeOf(Object.getPrototypeOf(v)) === null);
const optionsOf = (s, defs, d = 0) => { if (!s || d > 8) return []; if (s.kind === 'ref') return optionsOf(defs?.[s.key], defs, d + 1); if (s.kind === 'union') return s.options.flatMap((o) => optionsOf(o, defs, d + 1)); return [s]; };
const neighbours = (lit) => [...new Set([lit.toUpperCase(), lit.toLowerCase(), ` ${lit} `, lit + 'x', lit.slice(0, -1)])].filter((x) => x !== lit);
// the values a leaf of spec s holding v may take, each with its tier (1: the unit's own literals and the type's members,
// 2: the type's boundaries, 3: neighbours, by one and of a literal); only values the declared type admits
function leafValues(s, v, defs, lits, aware = true) {
  const out = [], seen = [];
  if (!aware) { lits = { strings: [], numbers: [] }; } // the --break of tests/search-inputs.mjs: no literal of the text, no boundary of the type
  const isNear = (x) => !!lits.near && (typeof x === 'string' ? lits.near.strings.includes(x) : lits.near.numbers.some((y) => Object.is(y, x)));
  const add = (tier, x) => { if (Object.is(x, v) || seen.some((y) => Object.is(y, x)) || !fits(s, x, defs)) return; seen.push(x); out.push({ tier: tier === 1 && isNear(x) ? 0 : tier, value: x }); }; // tier 0: a literal of a target condition
  const opts = optionsOf(s, defs);
  // a leaf a numeric conversion takes (spec.mjs boundaryOf `conv`, lane w9aj): its family's values, those of a leaf the
  // two versions convert differently with the target conditions' literals (tier 0), the rest with the unit's (tier 1)
  const cb = aware && !broken('w9aj-conversion-changes') ? (s?.boundary?.conv ? s.boundary : optionsOf(s, defs).find((o) => o.boundary?.conv)?.boundary) : null;
  if (cb) for (const x of cb.conv) add(cb.convTier ?? 1, x);
  for (const o of opts) {
    if (o.kind === 'string') { for (const x of lits.strings) add(1, x); add(2, ''); for (const x of lits.strings) for (const y of neighbours(x)) add(3, y); }
    else if (o.kind === 'number') { for (const x of lits.numbers) add(1, x); if (aware) for (const x of SAFE_EDGES) add(2, x); if (typeof v === 'number' && Number.isFinite(v)) { add(3, v + 1); add(3, v - 1); } for (const x of lits.numbers) { add(3, x + 1); add(3, x - 1); } }
    else if (o.kind === 'boolean') { add(1, !v); add(1, true); add(1, false); }
    else if (o.kind === 'literal') for (const x of o.values) add(1, x);
    else if (o.kind === 'null') add(2, null);
    else if (o.kind === 'undefined') add(2, undefined);
  }
  return out;
}
const copyOf = (x, d = 0) => { if (d > 8) throw new Error('deep'); if (x === null || typeof x !== 'object') { if (typeof x === 'function') throw new Error('function'); return x; } if (x.__isFake) throw new Error('fake'); if (Array.isArray(x)) return x.map((y) => copyOf(y, d + 1)); if (!isPlain(x)) throw new Error('instance'); const o = Object.create(Object.getPrototypeOf(x)); for (const k of Object.keys(x)) o[k] = copyOf(x[k], d + 1); return o; };
// (lane w9g34, design/w9g34-search-reads.md) the search's reading of live values (a draw's inputs, the world's answers) is lean's own: run as a render is (fake.mjs reading)
export function changesOf(...a) { return reading(() => changesRead(...a)); }
function changesRead(inputs, params, defs, lits, { maxDepth = 5, aware = true, lists = false, meets = null, grows = null, handles = false, paths = null, reads = null } = {}) { // reads (lane hs-proposal-reach): [{ text, at }], the places a run's read sites took (run.mjs readPlace) // lists (design/w9i-reach.md): an absent list may be made one element long, an empty one gains a literal of a target condition
  const out = [];
  // the hunk proposals (design/w9dk-hunk-proposals.md, searchPlan): on a leaf a changed hunk's expression reads, the
  // values its two sides disagree on, before every other change (PROPOSAL_TIER), when the declared type admits them
  const proposed = new Map();
  for (const p of lits.proposals ?? []) { const k = JSON.stringify(p.at); if (!proposed.has(k)) proposed.set(k, []); proposed.get(k).push(p); }
  // (lane hs-proposal-reach) a use guard's proposal (hunk-proposals.mjs formsOf) holds when its parameter is left out, so
  // its default applies: a given parameter is set undefined with it (`also`)
  const absentAlso = (p) => (p.absent !== undefined && p.absent < inputs.length && inputs[p.absent] !== undefined ? { also: [{ at: [p.absent], op: 'set', value: undefined }] } : {});
  const propose = (at, v, s, optional) => { for (const p of proposed.get(JSON.stringify(at)) ?? []) { const c = proposalChange(p, at, v, s, optional, defs, lits); if (c) out.push({ ...c, ...absentAlso(p), tier: p.paired ? PROPOSAL_TIER - 1 : PROPOSAL_TIER, proposal: { hunk: p.hunk, form: p.form, targets: p.targets ?? [] } }); } };
  if (!aware) lits = { strings: [], numbers: [] };
  const valuesOf = (s, v, d, l) => leafValues(s, v, d, l, aware);
  // (lane hs-meet-callees) a list a gated loop ran over empty or absent (run.mjs growsOf): one element, with the meets
  const grown = (at) => !!grows?.some((g) => JSON.stringify(g) === JSON.stringify(at));
  // the element: a leaf's first value, else a record of its fields' (each required one, and an optional primitive: the
  // keys a gate past the loop compares), plain data a recipe holds, else none
  const elementOf = (es, d = 0) => { const v = valuesOf(es, undefined, defs, lits)[0]; if (v) return v; if (d >= 3) return null; const rec = optionsOf(es, defs).find((o) => o.kind === 'record' && o.fields); if (rec) { const o = {}; for (const [k, f] of Object.entries(rec.fields)) { const x = elementOf(f.spec, d + 1); if (!x) { if (f.optional) continue; return null; } if (f.optional && x.value !== null && typeof x.value === 'object') continue; o[k] = x.value; } return fits(es, o, defs) ? { value: o } : null; } return optionsOf(es, defs).some((o) => o.kind === 'array') ? { value: [] } : null; };
  // (lane hs-paired-leaves, design/hs-paired-leaves.md) a list whose element type gives no leaf value (a record, a list, a
  // dictionary: valuesOf none) and that the input holds empty or absent: the list made one element long, the element drawn
  // from its type by the generator (gen.mjs elementDraw: every required field given), once plain and once a
  // special-number draw, in the meets' tier; seeded by the leaf's place, so a recipe is the same from run to run
  const placeSeed = (at) => { let h = 2166136261; for (const ch of JSON.stringify(at)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
  const drawnList = (at, s, of) => { if (!aware || broken('hs-paired-leaves-elements')) return; const xs = []; for (const sp of [null, 0]) { const x = elementDraw(of, defs, placeSeed(at), sp); if (x && !xs.some((y) => JSON.stringify(y) === JSON.stringify(x.value)) && fits(s, [x.value], defs)) xs.push(x.value); } for (const x of xs) out.push({ at, op: 'set', value: [x], tier: MEET_TIER, meet: true, element: true }); };
  // the same draw for a leaf held null or absent whose declared type admits a record no leaf value builds (`source:
  // Source | null` compared with null): the record drawn, every required field given, in the meets' tier
  const drawnRecord = (at, s) => { if (!aware || broken('hs-paired-leaves-elements') || at.length < 2) return; const rec = optionsOf(s, defs).find((o) => o.kind === 'record' && o.fields && Object.keys(o.fields).length); const x = rec && elementDraw(rec, defs, placeSeed(at)); if (x && x.value && typeof x.value === 'object' && fits(s, x.value, defs)) out.push({ at, op: 'set', value: x.value, tier: MEET_TIER, meet: true, element: true }); };
  // (lane hs-search-depth, design/hs-search-depth.md) a leaf held null or absent whose declared type admits an object
  // lean draws as a handle (a `service`: an interface, a class it fakes, a JSDoc `Object`) and no record a draw builds:
  // made a handle, as a draw makes one (gen.mjs `service`), in the meets' tier; at any depth, a parameter too. Without
  // it a draw that took the null option is held there by every change, and the gate past `x === null` waits for a draw
  // that took the handle with every other leaf the gate needs. Only for a caller that makes the handle on each side
  // (`handles`: the pair path's input search, run.mjs; a written test states no handle). LEAN_BREAK=hs-search-depth-handle: none
  const drawnHandle = (at, s) => { if (!handles || !aware || broken('hs-search-depth-handle')) return; const opts = optionsOf(s, defs); if (opts.some((o) => o.kind === 'record' && o.fields && Object.keys(o.fields).length)) return; const svc = opts.find((o) => o.kind === 'service'); if (svc) out.push({ at, op: 'handle', spec: svc, tier: MEET_TIER, meet: true, handle: true }); };
  const growOne = (at, s) => { const list = optionsOf(s, defs).find((o) => o.kind === 'array'), first = list && elementOf(list.of); if (first && fits(s, [first.value], defs)) out.push({ at, op: 'set', value: [first.value], tier: MEET_TIER, meet: true }); };
  // (lane hs-truth-keys) a leaf at a key a target condition tests for truth (unitBranches `truths`), holding a falsy
  // primitive or absent, whose type gives it no truthy value of its own (a member the declared type does not declare:
  // an opaque leaf the reads shaped): `true`, in the meets' tier. LEAN_BREAK=hs-truth-keys: none
  const truths = aware && !broken('hs-truth-keys') ? new Set(lits.near?.truths ?? []) : new Set();
  const TRUTHLESS = new Set(['opaque', 'undefined', 'null']);
  const owns = aware ? new Set(lits.near?.owns ?? []) : new Set(); // (lane hs-guard-shapes) the keys a target condition tests for owning
  // (lane hs-compared-members, design/hs-compared-members.md) the members a target condition compares (unitBranches
  // `members`): where the input's declared type says nothing of the member (an opaque leaf: `unknown`, `any`, an untyped
  // parameter; a dictionary's value; a record the reads shaped, or a declared field of an opaque type), a plain object
  // takes each deciding value at the member's key, absent or holding another primitive; a leaf held `undefined` or `null`
  // whose type admits an object of no declared shape becomes `{ [key]: value }` (the first value of each key), so one step
  // reaches the member; a parameter compared itself takes the values its type admits. The objects the walk would not enter
  // (no record option) are walked into, their held members as opaque leaves. All in the meets' tier. LEAN_BREAK=hs-compared-members: none
  const members = aware && !broken('hs-compared-members') ? (lits.near?.members ?? []) : [];
  const memberKeys = members.filter((m) => m.key !== undefined), memberParams = members.filter((m) => m.param !== undefined);
  const OPAQUE = { kind: 'opaque' };
  const shapeless = (s) => optionsOf(s, defs).some((o) => o.kind === 'opaque' && !o.unresolved);
  const memberValue = (x) => (x !== null && typeof x === 'object' ? structuredClone(x) : x);
  const memberMoves = (v, s, at, d) => {
    if (!members.length) return;
    const opts = optionsOf(s, defs), rec = isPlain(v) ? opts.find((o) => o.kind === 'record' && fits(o, v, defs)) ?? opts.find((o) => o.kind === 'record') : null, dict = opts.find((o) => o.kind === 'dict');
    if (at.length === 1) for (const m of memberParams) if (m.param === at[0] && shapeless(s)) for (const x of m.values) if (!Object.is(v, x) && JSON.stringify(v) !== JSON.stringify(x) && fits(s, x, defs)) out.push({ at, op: 'set', value: memberValue(x), tier: MEET_TIER, member: true });
    if (d + 1 > maxDepth || !memberKeys.length) return;
    if (v === null || v === undefined) { if (shapeless(s)) for (const m of memberKeys) { const o = { [m.key]: memberValue(m.values[0]) }; if (fits(s, o, defs)) out.push({ at, op: 'set', value: o, tier: MEET_TIER, member: true }); } // (lane w9g32) and every compared key at once: a chain of tests (`a && b && c`) holds only when each member does
      if (shapeless(s) && memberKeys.length > 1 && !broken('w9g32-members-together')) { const o = Object.fromEntries(memberKeys.map((m) => [m.key, memberValue(m.values[0])])); if (fits(s, o, defs)) out.push({ at, op: 'set', value: o, tier: MEET_TIER, member: true, together: true }); }
      return; }
    // (lane hs-planted-reach, design/hs-planted-reach.md) a handle the input holds (an interface, a class lean fakes): its
    // compared member is the world's answer at the member's path (`texture.isCompressedTexture === true`: a flag a
    // subclass sets, which the declared type does not name), set to each deciding value, in the meets' tier; fake.mjs
    // reads a member the type does not declare through the search's edits. LEAN_BREAK=hs-planted-reach-handle-members: none
    if (isHandle(v) && handles && !broken('hs-planted-reach-handle-members')) { for (const m of memberKeys) for (const x of m.values.slice(0, 2)) if (x === null || ['string', 'number', 'boolean'].includes(typeof x)) out.push({ at: ['world', `${String(v.__fakePath)}.${m.key}`], op: 'world', value: x, tier: MEET_TIER, member: true }); return; }
    if (!isPlain(v)) return;
    for (const m of memberKeys) {
      const fld = rec?.fields && Object.hasOwn(rec.fields, m.key) ? rec.fields[m.key] : null;
      if (fld ? !shapeless(fld.spec) : rec && !rec.refined && !dict) continue; // a declared field of a type of its own (its values are the walk's), or a member a declared record does not name
      const fs = fld ? fld.spec : dict ? dict.value : null, held = Object.hasOwn(v, m.key), cur = held ? v[m.key] : undefined;
      if (held && cur !== null && typeof cur === 'object') continue; // an object held there: the walk goes into it
      for (const x of m.values) if (!(held && Object.is(cur, x)) && (!fs || fits(fs, x, defs))) out.push({ at: [...at, m.key], op: 'set', value: memberValue(x), tier: MEET_TIER, member: true });
    }
    // (lane w9g32, design/w9g32-value-tests.md) every compared key the object may take, set at once to its first deciding
    // value: a chain of tests holds only when each member does, and one change per run never met them all
    // (`typeof v.owner === 'string' && typeof v.count === 'number' && v.state === 'open'`). LEAN_BREAK=w9g32-members-together: none
    if (!broken('w9g32-members-together')) {
      const add = {};
      for (const m of memberKeys) {
        const fld = rec?.fields && Object.hasOwn(rec.fields, m.key) ? rec.fields[m.key] : null;
        if (fld ? !shapeless(fld.spec) : rec && !rec.refined && !dict) continue;
        const fs = fld ? fld.spec : dict ? dict.value : null, held = Object.hasOwn(v, m.key), cur = held ? v[m.key] : undefined;
        if (held && cur !== null && typeof cur === 'object') continue;
        const x = m.values[0];
        if (!(held && Object.is(cur, x)) && (!fs || fits(fs, x, defs))) add[m.key] = memberValue(x);
      }
      if (Object.keys(add).length > 1) { let whole; try { whole = { ...structuredClone(v), ...add }; } catch { whole = null; } if (whole && fits(s, whole, defs)) out.push({ at, op: 'set', value: whole, tier: MEET_TIER, member: true, together: true }); }
    }
  };
  const truthMove = (v, s, at) => {
    if (!truths.size || at.length < 2 || typeof at.at(-1) !== 'string' || !truths.has(at.at(-1)) || v || (v !== null && typeof v === 'object')) return;
    const opts = optionsOf(s, defs);
    if (opts.length && opts.every((o) => TRUTHLESS.has(o.kind)) && fits(s, true, defs)) out.push({ at, op: 'set', value: true, tier: MEET_TIER, truth: true, fromFalsy: true });
    // (lane hs-meet-kinds, design/hs-meet-kinds.md) a falsy leaf whose declared type admits a record (`cache: Entry | null`):
    // that record, built as a grown list's element is (its required fields, an optional primitive). LEAN_BREAK=hs-meet-truth-record
    else if (!broken('hs-meet-truth-record')) { const rec = opts.find((o) => o.kind === 'record' && o.fields), x = rec && elementOf(rec); if (x && x.value && typeof x.value === 'object' && fits(s, x.value, defs)) out.push({ at, op: 'set', value: x.value, tier: MEET_TIER, truth: true, fromFalsy: true }); }
  };
  // (lane hs-paired-leaves) the leaves under a key a relation of a target condition reads (unitBranches `pairs`), held or
  // a declared field the input lacks: the paired changes below set two of them at once
  const pairs = aware && !broken('hs-paired-leaves') ? (lits.near?.pairs ?? []) : [], pairKeys = new Set(pairs.flatMap((r) => [...r.a, ...r.b]));
  const keyed = [], note = (at, v, s) => { if (pairKeys.size && at.length >= 2 && typeof at.at(-1) === 'string' && pairKeys.has(at.at(-1)) && (v === null || v === undefined || typeof v !== 'object') && keyed.length < 64) keyed.push({ at, v, s }); };
  // (lane hs-path-literals, design/hs-path-literals.md) a leaf whose reads make it a path (spec.mjs pathLeaves: a parameter
  // by its index, a member by its name) takes each of the path model's distinguished values its declared type admits,
  // with the unit's own literals (tier 1). LEAN_BREAK=hs-path-literals: none
  const pathy = paths && aware && !broken('hs-path-literals') ? (at) => (at.length === 1 ? (paths.params ?? []).includes(at[0]) : typeof at.at(-1) === 'string' && (paths.keys ?? []).includes(at.at(-1))) : null;
  const pathMoves = (v, s, at) => { if (!pathy?.(at) || (v !== null && v !== undefined && typeof v !== 'string')) return; for (const x of paths.strings ?? []) if (x !== v && fits(s, x, defs)) out.push({ at, op: 'set', value: x, tier: 1, path: true }); };
  // (lane hs-planted-reach, design/hs-planted-reach.md) a leaf a target condition tests for a class (`value instanceof
  // Date`; search.mjs classTests `at`) whose declared type says nothing of the value (`unknown`, `any`, an untyped
  // parameter; a declared type of its own may not admit the class, and the run's typed check refuses such a change):
  // an instance of that class, made in the side's realm when the
  // recipe is applied (applyChange `instance`, the caller's maker: fake.mjs classAnswer), in the meets' tier. Only for a
  // caller that makes it on each side (`handles`). LEAN_BREAK=hs-planted-reach-instances: none
  const instanceTests = handles && aware && !broken('hs-planted-reach-instances') ? (lits.near?.classes ?? []).filter((t) => t.at) : [];
  const instanceMoves = (v, s, at) => { if (!instanceTests.length) return; const opts = optionsOf(s, defs); if (!opts.some((o) => o.kind === 'opaque')) return; for (const t of instanceTests) if (JSON.stringify(t.at) === JSON.stringify(at)) { const is = !!v && typeof v === 'object' && !isHandle(v) && v.constructor?.name === t.cls; if (!is) out.push({ at, op: 'instance', cls: withArgs(t.cls), tier: MEET_TIER, meet: true }); else if (!OWN_INSTANCES.has(v) && !broken('hs-reach-joint-own')) out.push({ at, op: 'instance', cls: `${t.cls}~own`, tier: MEET_TIER, meet: true, climb: true }); } }; // (lane hs-reach-joint) an instance the test passes: next, one whose methods the world answers (fake.mjs classAnswer `~own`)
  // (lane m-hard-ask, design/bit-tests.md) a leaf a flag test of a target condition reads (bitTests: the parameter, or a
  // member by its key) takes every bit (BIT_VALUES) where its type admits it, in the meets' tier and as a meet change, so
  // an input whose other leaves first open the way to the test (a class change, a compared member) still tries it: a leaf
  // found inert on the draws, before the way was open, is not inert for a meet. LEAN_BREAK=bit-tests: none
  const bitLeaves = aware && !broken('bit-tests') ? (lits.near?.bits ?? []) : [];
  const bitMoves = (v, s, at) => { if (!bitLeaves.length || (v !== null && typeof v === 'object' && !isHandle(v))) return; for (const t of bitLeaves) if ((t.param !== undefined && at.length === 1 && at[0] === t.param) || (t.key !== undefined && at.length > 1 && at.at(-1) === t.key)) for (const x of BIT_VALUES) if (!Object.is(v, x) && fits(s, x, defs)) out.push({ at, op: 'set', value: x, tier: MEET_TIER, meet: true, bits: true }); };
  // (lane r3-leaf-values, design/leaf-member-switch.md) a union of records told apart by a tag: a key every record
  // option declares as a literal, no literal in two options (`{ kind: 'None' } | { kind: 'RefValue'; loc?: ... }`). A
  // value's own option is the one its tag names; a change may move the value to another option (a member switch): the
  // record of that option, its tag set, the fields both options declare kept, each other required field given its
  // first value, and only for a tag literal of the unit (a target condition's first). Without it a tag leaf takes only
  // its own option's literal (leafValues), and a value that fits no option is walked as the FIRST option, so the only
  // tag the search ever set was that option's. LEAN_BREAK=leaf-member-switch: none of this, as before
  const switching = aware && !broken('leaf-member-switch');
  const nearStrings = new Set(lits.near?.strings ?? []), unitStrings = new Set(lits.strings ?? []);
  const tagOf = (opts) => {
    const recs = opts.filter((o) => o && o.kind === 'record' && o.fields);
    if (recs.length < 2) return null;
    for (const key of Object.keys(recs[0].fields)) {
      const byValue = new Map(); let ok = true;
      for (const r of recs) {
        const f = r.fields[key], ls = f && !f.optional && f.spec?.kind === 'literal' ? f.spec.values : null;
        if (!ls || !ls.length || ls.some((x) => typeof x !== 'string' || byValue.has(x))) { ok = false; break; }
        for (const x of ls) byValue.set(x, r);
      }
      if (ok) return { key, byValue };
    }
    return null;
  };
  const tierOfTag = (x) => (nearStrings.has(x) ? 0 : unitStrings.has(x) ? 1 : null);
  // the record of option o for value v: the fields o declares that v holds and lean can copy, o's tag, each other
  // required field its first value (elementOf); null when a required field has none
  const switchedTo = (v, o, key, x) => {
    const r = {};
    for (const [k, f] of Object.entries(o.fields)) {
      if (k === key) { r[k] = x; continue; }
      if (isPlain(v) && Object.hasOwn(v, k)) { try { r[k] = copyOf(v[k]); continue; } catch { /* a function or a fake: drawn below */ } }
      if (f.optional) continue;
      const e = elementOf(f.spec); if (!e) return null; r[k] = e.value;
    }
    return r;
  };
  const memberSwitches = (v, s, at) => {
    if (!switching || !isPlain(v)) return;
    const opts = optionsOf(s, defs), tag = tagOf(opts); if (!tag) return;
    for (const [x, o] of tag.byValue) {
      if (Object.is(v[tag.key], x)) continue;
      const tier = tierOfTag(x); if (tier === null) continue;
      const r = switchedTo(v, o, tag.key, x);
      if (r && fits(s, r, defs)) out.push({ at, op: 'set', value: r, tier, switched: true });
    }
  };
  const walk = (v, s, at, d, optional = false) => {
    if (d > maxDepth) return;
    note(at, v, s);
    bitMoves(v, s, at);
    pathMoves(v, s, at);
    propose(at, v, s, optional);
    const opts = optionsOf(s, defs);
    if (meets) for (const b of meetValues(meets, v)) if (fits(s, b, defs)) out.push({ at, op: 'set', value: b, tier: MEET_TIER, meet: true }); // a meet (design/w9bm-world-decided.md): the leaf holds one side of a gate's equality that did not meet, and takes the other's value
    if (meets && isHandle(v) && !broken('hs-meet-callees')) for (const b of handleMeets(meets, v)) if (fits(s, b, defs)) out.push({ at, op: 'set', value: b, tier: MEET_TIER, meet: true }); // (lane hs-meet-callees) a leaf the draw made a handle (an untyped field), compared with a primitive at the handle's own path: it takes that primitive
    truthMove(v, s, at);
    memberMoves(v, s, at, d);
    instanceMoves(v, s, at);
    for (const c of valuesOf(s, v, defs, lits)) out.push({ at, op: 'set', value: c.value, tier: c.tier, ...(!v && (v === null || typeof v !== 'object') ? { fromFalsy: true } : {}) }); // fromFalsy: the leaf held a falsy primitive (the world search's unmask)
    if ((v === null || v === undefined) && grown(at)) growOne(at, s);
    if (v === null || v === undefined) { drawnRecord(at, s); drawnHandle(at, s); } // (lane hs-paired-leaves) a record the draws left null or absent; (lane hs-search-depth) a handle
    if (v === null || v === undefined) { // an absent dictionary the type admits present: one entry keyed by a literal of the unit, its value one the value type admits
      const dict = opts.find((o) => o.kind === 'dict'), val = dict && valuesOf(dict.value, undefined, defs, lits)[0];
      if (val) for (const k of lits.strings) { const o = {}; o[k] = val.value; if (fits(s, o, defs)) out.push({ at, op: 'set', value: o, tier: lits.near?.strings.includes(k) ? 1 : 2 }); }
      const list = lists && opts.find((o) => o.kind === 'array');
      if (list) for (const c of valuesOf(list.of, undefined, defs, lits).filter((c) => c.tier <= 1)) if (fits(s, [c.value], defs)) out.push({ at, op: 'set', value: [c.value], tier: c.tier + 1 });
      if (list && !grown(at) && !valuesOf(list.of, undefined, defs, lits).length) drawnList(at, s, list.of); // (lane hs-paired-leaves) an absent list of records
      return;
    }
    if (typeof v !== 'object' || v.__isFake) return;
    if (Array.isArray(v)) {
      const arr = opts.find((o) => o.kind === 'array'), tup = opts.find((o) => o.kind === 'tuple');
      if (tup) { v.slice(0, tup.items.length).forEach((x, i) => walk(x, tup.items[i], [...at, i], d + 1)); return; }
      if (!arr) return;
      const loop = (lits.loops ?? []).find((l) => JSON.stringify(l.at) === JSON.stringify(at));
      if (loop && v.length) for (const to of loop.to) if (to > v.length) out.push({ at, op: 'grow', to, tier: 0 }); // (lane w9bf) grown to the counts the loop reaches its changed line at (loopsOf), the new elements the draw's own in turn; before the elements' changes (the world search's infection takes a draw's tier-0 changes in this order)
      v.slice(0, 3).forEach((x, i) => walk(x, arr.of, [...at, i], d + 1));
      if (loop && v.length > 3) walk(v[v.length - 1], arr.of, [...at, v.length - 1], d + 1); // (lane w9bf) a grown loop collection: its last element too, the one the deep iteration reads
      if (v.length) { out.push({ at, op: 'pop', tier: 4 }, { at, op: 'shift', tier: 4 }); try { copyOf(v[v.length - 1]); out.push({ at, op: 'dup', tier: 4 }); } catch { /* an element lean cannot copy (a function, a fake) */ } }
      else { const vals = valuesOf(arr.of, undefined, defs, lits), first = vals[0] ?? (grown(at) ? elementOf(arr.of) : null); if (!vals.length) drawnList(at, s, arr.of); /* (lane hs-paired-leaves) an empty list of records: a drawn first element */ if (first) out.push({ at, op: 'push', value: first.value, ...(grown(at) ? { tier: MEET_TIER, meet: true } : { tier: 4 }) }); if (lists) for (const c of vals.filter((c) => c.tier === 0 && c !== first)) out.push({ at, op: 'push', value: c.value, tier: 1 }); } // (lane hs-meet-callees) grown: a list a gated loop ran over empty (run.mjs inputPathsOf), its first element pushed with the meets
      return;
    }
    if (!isPlain(v)) return;
    const tagged = switching ? tagOf(opts) : null, own = tagged && typeof v[tagged.key] === 'string' ? tagged.byValue.get(v[tagged.key]) ?? null : null; // (lane r3-leaf-values) the option the value's tag names, when it fits none
    const rec = opts.find((o) => o.kind === 'record' && fits(o, v, defs)) ?? own ?? opts.find((o) => o.kind === 'record');
    memberSwitches(v, s, at);
    // (lane hs-guard-shapes) a key a target condition tests the object for owning (unitBranches `owns`): held, the
    // object loses it; absent, it takes it, holding the first value its declared field admits, else `true` (the test
    // reads no value), in the meets' tier
    if (owns.size && d + 1 <= maxDepth) for (const k of owns) {
      if (Object.hasOwn(v, k)) out.push({ at: [...at, k], op: 'delete', tier: MEET_TIER, own: true });
      else { const f = rec?.fields && Object.hasOwn(rec.fields, k) ? valuesOf(rec.fields[k].spec, undefined, defs, lits).find((c) => c.value !== undefined) : null; out.push({ at: [...at, k], op: 'set', value: f ? f.value : true, tier: MEET_TIER, own: true }); }
    }
    if (rec) {
      // (lane w9bf) a record whose keys a for-in reads (spec.mjs `forIn`): each key it holds kept alone, so that key's
      // branch runs without the keys before it in the loop (exec/forin.mjs); before the fields' own changes
      if (rec.forIn && !broken('reach-for-in')) { const held = rec.forIn.filter((k) => Object.hasOwn(v, k)); if (held.length > 1) for (const k of held) out.push({ at: [...at, k], op: 'only', keys: rec.forIn, tier: (lits.near?.inner ?? []).some((L) => L && k.includes(L)) ? 0 : 1 }); } // at the kept key's own place: a leaf of its own in the search's turns; tier 0 where the key holds a literal of the condition the changed line sits under
      for (const k of rec.undeclaredTruths ?? []) if (truths.has(k) && !v[k] && d + 1 <= maxDepth) out.push({ at: [...at, k], op: 'set', value: true, tier: MEET_TIER, truth: true, fromFalsy: true }); // (lane hs-truth-keys) a member the declared record does not declare, tested for truth by a target condition (spec.mjs refineSpec)
      for (const [k, fld] of Object.entries(rec.fields)) {
        if (Object.hasOwn(v, k)) { walk(v[k], fld.spec, [...at, k], d + 1, fld.optional); if (fld.optional) out.push({ at: [...at, k], op: 'delete', tier: 2 }); }
        else if (note([...at, k], undefined, fld.spec), drawnRecord([...at, k], fld.spec), drawnHandle([...at, k], fld.spec), propose([...at, k], undefined, fld.spec, fld.optional), grown([...at, k]) && growOne([...at, k], fld.spec), truthMove(undefined, fld.spec, [...at, k]), true) for (const c of valuesOf(fld.spec, undefined, defs, lits)) out.push({ at: [...at, k], op: 'set', value: c.value, tier: rec.forIn?.includes(k) && !broken('reach-for-in') ? 4 : c.tier + 1 }); // (lane w9bf) an absent for-in key added last: the draws hold the keys, the search first keeps one alone
      }
      return;
    }
    const dict = opts.find((o) => o.kind === 'dict');
    if (dict) {
      const keys = Object.keys(v);
      // (lane w9cl3, design/w9cl3-forin-reach.md) a proposal's for-in dictionary holding the reach rule's keys (spec.mjs
      // foldForIn): each held key kept alone and each absent key added last, as for the record it replaced; a held key's
      // value walked by the value its branch reads
      const valueAt = (k) => (dict.byKey && Object.hasOwn(dict.byKey, k) ? dict.byKey[k] : dict.value);
      if (dict.forIn && dict.keys && !broken('w9cl3-forin-reach')) {
        const held = dict.keys.filter((k) => Object.hasOwn(v, k));
        if (held.length > 1) for (const k of held) out.push({ at: [...at, k], op: 'only', keys: dict.keys, tier: (lits.near?.inner ?? []).some((L) => L && k.includes(L)) ? 0 : 1 });
        for (const k of dict.keys) if (!Object.hasOwn(v, k)) for (const c of valuesOf(valueAt(k), undefined, defs, lits)) out.push({ at: [...at, k], op: 'set', value: c.value, tier: 4 });
      }
      keys.slice(0, 3).forEach((k) => walk(v[k], dict.forIn ? valueAt(k) : dict.value, [...at, k], d + 1));
      const fill = keys.length ? (() => { try { return { value: copyOf(v[keys[0]]) }; } catch { return null; } })() : (valuesOf(dict.value, undefined, defs, lits)[0] ?? null);
      if (!keys.length && !fill && aware && !broken('hs-paired-leaves-elements')) { const x = elementDraw(dict.value, defs, placeSeed(at)); if (x) out.push({ at: [...at, lits.near?.strings?.[0] ?? 'k0'], op: 'set', value: x.value, tier: MEET_TIER, meet: true, element: true }); } // (lane hs-paired-leaves) an empty index-signature dictionary whose value type gives no leaf value: one key (a literal of a target condition, else k0) holding a drawn value
      if (fill) for (const k of lits.strings) if (!Object.hasOwn(v, k)) out.push({ at: [...at, k], op: 'set', value: fill.value, tier: lits.near?.strings.includes(k) ? 0 : 1 });
      for (const k of keys.slice(0, 3)) out.push({ at: [...at, k], op: 'delete', tier: 2 });
    } else if (members.length && shapeless(s)) for (const k of Object.keys(v).slice(0, MEMBER_KEYS)) walk(v[k], OPAQUE, [...at, k], d + 1); // (lane hs-compared-members) an object of no declared shape: its held members, as opaque leaves
  };
  params.forEach((p, i) => { if (i < inputs.length) walk(inputs[i], p.spec, [i], 0, p.optional); else { propose([i], undefined, p.spec, true); if (i === inputs.length) drawnHandle([i], p.spec); } }); // (lane hs-search-depth) an omitted parameter right after the given ones: a handle too
  for (const c of pairedChanges(pairs, keyed, defs)) out.push(c);
  // (lane r3-leaf-values) a joint switch: the parameters whose declared type is a union of records with the same tag key,
  // moved at once to the option a tag literal of a target condition names (`a.kind !== b.kind` returns early, then
  // `case 'RefValue'`: one switch at a time leaves the tags unequal), in tier 0
  if (switching) {
    const tagged = params.map((p, i) => { const opts = i < inputs.length ? optionsOf(p.spec, defs) : []; const tag = tagOf(opts); return tag && isPlain(inputs[i]) ? { i, tag, s: p.spec } : null; }).filter(Boolean);
    for (const x of nearStrings) {
      const moved = tagged.filter((t) => t.tag.byValue.has(x) && !Object.is(inputs[t.i][t.tag.key], x)).map((t) => ({ t, r: switchedTo(inputs[t.i], t.tag.byValue.get(x), t.tag.key, x) })).filter(({ t, r }) => r && fits(t.s, r, defs));
      if (moved.length < 2 || moved.length !== tagged.filter((t) => t.tag.key === moved[0].t.tag.key && t.tag.byValue.has(x)).length) continue;
      const [first, ...rest] = moved;
      out.push({ at: [first.t.i], op: 'set', value: first.r, also: rest.map(({ t, r }) => ({ at: [t.i], op: 'set', value: r })), tier: 0, switched: true, joint: true });
    }
  }
  // (lane hs-proposal-reach, design/hs-proposal-reach.md) a read site's proposals (hunk-proposals.mjs readSite) at the
  // places the run's reads of it took: a world change there (fake.mjs edited; a drive's argument place, run.mjs
  // driveEdits), READ_PLACES places per read at most; a value that is a list's length needs the list, none
  if (reads?.length && !broken('hs-proposal-reach-reads')) {
    const by = new Map();
    for (const r of reads) { const k = JSON.stringify(['@', r.text]); if (!proposed.has(k) || (by.get(k) ?? 0) >= READ_PLACES) continue; by.set(k, (by.get(k) ?? 0) + 1);
      for (const p of proposed.get(k)) { const x = p.value; if (x !== null && typeof x === 'object') continue; out.push({ at: ['world', r.at], op: 'world', value: x === ABSENT ? undefined : x, ...absentAlso(p), tier: p.paired ? PROPOSAL_TIER - 1 : PROPOSAL_TIER, proposal: { hunk: p.hunk, form: p.form, targets: p.targets ?? [] } }); } }
  }
  if (!broken('operand-boundary-draws')) for (const c of memberProposals(inputs, params, defs, proposed, out)) out.push(c); // (lane m-hard-survivors, design/operand-boundary-draws.md)
  return out;
}
export const READ_PLACES = 2;
// (lane m-hard-survivors, design/operand-boundary-draws.md) a hunk proposal names the values on which the two sides of
// a changed operator answer differently (hunk-proposals.mjs formsOf: `x || d` against `x ?? d` on a present falsy x,
// `n > k` against `n >= k` at k), at the read the operator takes. Two places of such a read had no change: (1) a read
// at an input path whose member the drawn object does not hold, under a type that says nothing of it (an untyped or
// `any` parameter: `data?.port`, data drawn without `port`), or whose holder is absent there (data drawn undefined);
// (2) a read of a local's member (`pairedItemData.input`, the local bound from a loop's element or a conditional) whose
// holder is a plain object of the inputs whose declared record names that member (`input?: number`), where the
// compared-members route (hs-pass-bounded) sets only members a type says nothing of. Each takes the proposal's value
// there when the member's type admits it (a primitive only), in the proposal tier, on the inputs that ran the hunk (the
// search's ranHunk); a local's member is set on every candidate holder in one change, MEMBER_PROPOSAL_PLACES at most. Syntax and the declared types only.
// LEAN_BREAK=operand-boundary-draws: none
export const MEMBER_PROPOSAL_PLACES = 32;
function memberProposals(inputs, params, defs, proposed, have) {
  const out = [], OPAQUE = { kind: 'opaque' };
  const prim = (x) => x === null || ['string', 'number', 'boolean'].includes(typeof x);
  const shapeless = (s) => !s || optionsOf(s, defs).some((o) => o.kind === 'opaque' && !o.unresolved);
  const recordOf = (v, s) => { const opts = s ? optionsOf(s, defs) : []; return opts.find((o) => o.kind === 'record' && o.fields && fits(o, v, defs)) ?? opts.find((o) => o.kind === 'record' && o.fields) ?? null; };
  const done = (at, x) => [...have, ...out].some((c) => c.proposal && c.op === 'set' && JSON.stringify(c.at) === JSON.stringify(at) && Object.is(c.value, x));
  const change = (p, at, value) => ({ at, op: 'set', value, tier: p.paired ? PROPOSAL_TIER - 1 : PROPOSAL_TIER, proposal: { hunk: p.hunk, form: p.form, targets: p.targets ?? [] }, placed: 'member' });
  // (1) an input path: walk the declared spec with the drawn value; the last step a member the holder does not hold
  for (const [k, ps] of proposed) {
    const at = JSON.parse(k);
    if (!Array.isArray(at) || typeof at[0] !== 'number' || at.length < 2 || at[0] >= params.length) continue;
    let v = inputs[at[0]], s = params[at[0]].spec, ok = true;
    for (let d = 1; d < at.length - 1 && ok; d++) { const key = at[d]; if (!isPlain(v) || !Object.hasOwn(v, key)) { ok = false; break; } const rec = recordOf(v, s); s = rec?.fields?.[key]?.spec ?? (shapeless(s) ? OPAQUE : null); v = v[key]; if (!s) ok = false; }
    if (!ok) continue;
    const key = at[at.length - 1], rec = isPlain(v) ? recordOf(v, s) : null, fld = rec?.fields?.[key] ?? null;
    if (fld || (!shapeless(s) && !(rec && rec.refined))) continue; // a declared field: the walk proposes it (changesRead propose)
    for (const p of ps) {
      const x = p.value; if (x === ABSENT || !prim(x) || typeof key !== 'string') continue;
      if (isPlain(v)) { if (!(Object.hasOwn(v, key) && Object.is(v[key], x)) && !done(at, x)) out.push(change(p, at, x)); }
      else if (v === undefined || v === null) { const holder = at.slice(0, -1), o = { [key]: x }; if ((at.length > 2 || at[0] < inputs.length) && !done(holder, o)) out.push(change(p, holder, o)); }
    }
  }
  // (2) a local's member: every plain object of the inputs that may be the read's holder (its declared record names the
  // member, or its type says nothing of its shape) takes the value in ONE change: which object the local holds is the
  // run's (a loop's element, a conditional's arm), and the value on every candidate holder reaches the read whichever it is
  const places = [];
  const visit = (v, s, at, d) => {
    if (d > 6 || places.length > 256) return;
    if (Array.isArray(v)) { const arr = s ? optionsOf(s, defs).find((o) => o.kind === 'array') : null; v.slice(0, 4).forEach((x, i) => visit(x, arr?.of ?? (shapeless(s) ? OPAQUE : null), [...at, i], d + 1)); return; }
    if (!isPlain(v)) return;
    const rec = recordOf(v, s), free = !rec && shapeless(s); if (rec || free) places.push({ v, rec, at });
    for (const key of Object.keys(v).slice(0, 32)) visit(v[key], rec?.fields?.[key]?.spec ?? (free ? OPAQUE : null), [...at, key], d + 1);
  };
  params.forEach((p, i) => { if (i < inputs.length) visit(inputs[i], p.spec, [i], 0); });
  for (const [k, ps] of proposed) {
    const at = JSON.parse(k), m = at?.[0] === '@' && typeof at[1] === 'string' ? /\.([A-Za-z_$][\w$]*)$/.exec(at[1]) : null;
    if (!m || SKIP_MEMBERS.has(m[1]) || Object.hasOwn(Object.prototype, m[1])) continue;
    for (const p of ps) {
      const x = p.value; if (x === ABSENT || !prim(x)) continue;
      const to = [];
      for (const pl of places) {
        const fld = pl.rec ? (Object.hasOwn(pl.rec.fields, m[1]) ? pl.rec.fields[m[1]] : null) : null;
        if (pl.rec && (!fld || !fits(fld.spec, x, defs))) continue; // a declared record that does not name the member, or whose field refuses the value
        const cur = Object.hasOwn(pl.v, m[1]) ? pl.v[m[1]] : undefined; if ((cur !== undefined && !prim(cur)) || Object.is(cur, x)) continue;
        to.push([...pl.at, m[1]]); if (to.length >= MEMBER_PROPOSAL_PLACES) break;
      }
      if (!to.length || done(to[0], x)) continue;
      out.push({ ...change(p, to[0], x), ...(to.length > 1 ? { also: to.slice(1).map((t) => ({ at: t, op: 'set', value: x })) } : {}) });
    }
  }
  return out;
}
// (lane hs-paired-leaves, design/hs-paired-leaves.md) the paired changes: for a relation a target condition expresses
// between two reads (unitBranches `pairs`), a leaf under one of the receiver's keys (`a`) and one under the argument's
// (`b`), two different leaves of the same parameter (the nearest holders first, PAIRED_LEAVES pairs at most), each set
// in ONE change to a text the unit looks up in a text (the relation's `texts`; none: a text of the search's own): `b`
// takes it, and `a` takes `b`'s new value, then that value twice, so the receiver holds the argument at its start, the
// lookup finds it at 0 (`indexOf`, `startsWith`, `includes` alike; an equality holds), and the unit's own lookups find
// their texts inside it, and again past its end. An equality's leaves also meet at `b`'s held primitive (`a := b`). Each only where both declared types admit
// the value; PAIRED_PER_INPUT per input, one tier ahead of the meets (PAIRED_TIER, as a hunk's paired proposal is: a
// relation of a target condition met on the draw itself, before a single leaf's change takes the run elsewhere).
// LEAN_BREAK=hs-paired-leaves: none
export const PAIRED_LEAVES = 2, PAIRED_PER_INPUT = 6, PAIRED_TIER = MEET_TIER - 1, PAIRED_OWN_TEXT = 'lean';
const sharedPrefix = (x, y) => { let n = 0; while (n < x.length && n < y.length && x[n] === y[n]) n++; return n; };
function pairedChanges(pairs, keyed, defs) {
  const out = [], seen = new Set();
  for (const r of pairs) {
    const as = keyed.filter((l) => r.a.includes(l.at.at(-1))), bs = keyed.filter((l) => r.b.includes(l.at.at(-1)));
    const two = [];
    for (const A of as) for (const B of bs) if (A.at[0] === B.at[0] && JSON.stringify(A.at) !== JSON.stringify(B.at)) two.push({ A, B, near: sharedPrefix(A.at, B.at) });
    two.sort((x, y) => y.near - x.near);
    for (const { A, B } of two.slice(0, PAIRED_LEAVES)) {
      const values = [...(r.texts.length ? r.texts : [PAIRED_OWN_TEXT])];
      if (r.form === 'equal' && B.v !== undefined && (B.v === null || typeof B.v !== 'object') && !Object.is(A.v, B.v)) values.unshift(B.v);
      for (const t of values) for (const a of typeof t === 'string' && r.form !== 'equal' ? [t, t + t] : [t]) { // a text lookup: the receiver the argument alone, then the argument followed by the text again (a lookup past the argument's end finds the text there)
        if (!fits(A.s, a, defs) || !fits(B.s, t, defs)) continue;
        const key = `${JSON.stringify(A.at)}|${JSON.stringify(B.at)}|${valueText(a)}|${valueText(t)}`; if (seen.has(key)) continue; seen.add(key);
        if (out.length < PAIRED_PER_INPUT) out.push(Object.is(B.v, t) ? { at: A.at, op: 'set', value: a, tier: PAIRED_TIER, meet: true, paired: true } : { at: A.at, op: 'set', value: a, also: [{ at: B.at, op: 'set', value: t }], tier: PAIRED_TIER, meet: true, paired: true });
      }
    }
  }
  return out;
}
// one proposal as a change of the leaf at `at` holding v (spec s): the read absent (a key deleted, a parameter not
// passed: only where the binding is optional or its type admits undefined), a list cut or grown to a length, a value
// the type admits; null when the leaf already holds it or the type refuses it
export const PROPOSAL_TIER = -1;
function proposalChange(p, at, v, s, optional, defs, lits) {
  const x = p.value;
  if (x === ABSENT) { if (v === undefined) return null; if (optional) return at.length === 1 ? { at, op: 'set', value: undefined } : { at, op: 'delete' }; return fits(s, undefined, defs) ? { at, op: 'set', value: undefined } : null; }
  if (x && typeof x === 'object' && typeof x.length === 'number') {
    if (!Array.isArray(v) || x.length === v.length) return null;
    if (x.length < v.length) { try { return { at, op: 'set', value: copyOf(v.slice(0, x.length)) }; } catch { return null; } }
    if (v.length) return { at, op: 'grow', to: x.length };
    const arr = optionsOf(s, defs).find((o) => o.kind === 'array'), first = arr && leafValues(arr.of, undefined, defs, lits)[0];
    return first && x.length === 1 ? { at, op: 'set', value: [first.value] } : null;
  }
  if (Object.is(x, v) || !fits(s, x, defs)) return null;
  return { at, op: 'set', value: x };
}
// one change applied to an input as drawn; false when its holder is no longer there (an earlier change removed it)
export function applyChange(inputs, c, make = null) { // make(at, spec): a fresh handle of the side's world, for a `handle` change (lane hs-search-depth)
  if (c.op === 'world' || c.op === 'world-kind') return true; // a world change (meetValues, unblockChanges) is the world's answer, set by fake.mjs, not the input's
  let holder = inputs;
  const keys = c.op === 'set' || c.op === 'delete' || c.op === 'only' || c.op === 'handle' || c.op === 'instance' ? c.at.slice(0, -1) : c.at;
  for (const k of keys) { if (holder === null || typeof holder !== 'object' || holder.__isFake) return false; holder = holder[k]; }
  if (holder === null || typeof holder !== 'object' || holder.__isFake) return false;
  const last = c.at.at(-1);
  try {
    switch (c.op) {
      case 'set': holder[last] = c.value !== null && typeof c.value === 'object' ? copyOf(c.value) : c.value; return true;
      case 'handle': { if (!make || (holder[last] !== null && holder[last] !== undefined)) return false; holder[last] = make(c.at, c.spec); return true; }
      case 'instance': { const x = make?.instance?.(c.cls); if (!x) return false; holder[last] = x; return true; } // (lane hs-planted-reach) an instance of the class a condition tests, made in the side's realm (the maker's `instance`)
      case 'delete': return delete holder[last];
      case 'pop': if (!Array.isArray(holder) || !holder.length) return false; holder.pop(); return true;
      case 'shift': if (!Array.isArray(holder) || !holder.length) return false; holder.shift(); return true;
      case 'dup': if (!Array.isArray(holder) || !holder.length) return false; holder.push(copyOf(holder[holder.length - 1])); return true;
      case 'push': if (!Array.isArray(holder)) return false; holder.push(c.value); return true;
      case 'grow': { if (!Array.isArray(holder) || !holder.length || holder.length >= c.to) return false; const L = holder.length; for (let j = 0; holder.length < c.to; j++) holder.push(copyOf(holder[j % L])); return true; } // (lane w9bf) up to the count: copies of the drawn elements in turn, so each draw's deep iteration meets its own values
      case 'only': { if (Array.isArray(holder) || !Object.hasOwn(holder, last)) return false; for (const k of c.keys) if (k !== last) delete holder[k]; return true; } // (lane w9bf) one for-in key kept alone
    }
  } catch { return false; }
  return false;
}
export function applyRecipe(inputs, recipe, make = null) { for (const c of recipe.changes) { if (!applyChange(inputs, c, make)) return false; for (const x of c.also ?? []) if (!applyChange(inputs, x, make)) return false; } return true; } // (lane hs-paired-leaves) a paired change sets its other leaf too
const valueText = (v) => (v === undefined ? 'undefined' : Object.is(v, -0) ? '-0' : typeof v === 'number' && !Number.isFinite(v) ? String(v) : JSON.stringify(v));
const mapKey = (k) => !!k && typeof k === 'object' && Object.hasOwn(k, 'map'); // (lane hs-member-search) a Map's entry among a world leaf's keys (run.mjs worldLeavesOf)
const changeText = (c) => c.op === 'world-kind' ? `world ${c.at[1]} := ${c.value}` : c.op === 'world' ? `world ${c.at[1]}${c.at.slice(2).map((k) => (typeof k === 'number' ? `[${k}]` : mapKey(k) ? `.get(${valueText(k.map)})` : `.${k}`)).join('')} = ${valueText(c.value)}` : `${c.at.map((k, i) => (i === 0 ? `arg${k}` : typeof k === 'number' ? `[${k}]` : `.${k}`)).join('')} ${c.op}${c.op === 'set' || c.op === 'push' ? ' ' + valueText(c.value) : c.op === 'grow' ? ' ' + c.to : c.op === 'instance' ? ' ' + c.cls : ''}`;
const changeTexts = (c) => [changeText(c), ...(c.also ?? []).map(changeText)].join(' & '); // (lane hs-paired-leaves) a paired change: both leaves, in one change
export const recipeText = r => {
  const replies = r.changes.filter(c => c.reply).map(c => ({ call: c.at[1], ...c.reply }));
  return { from: r.from, changes: r.changes.map(changeTexts), ...(r.aim ? { aim: r.aim } : {}),
    ...(replies.length ? { underAnswers: replies } : {}) };
};
const recipeKey = (r) => `${r.from}|${r.changes.map(changeTexts).join(';')}`;
// a change on a leaf the recipe already changed replaces that change, so a kept input's next step is one leaf away from it
const extend = (r, c) => { const ks = new Set([c, ...(c.also ?? [])].map((x) => JSON.stringify(x.at))), leafOp = (x) => ['set', 'delete', 'world', 'world-kind'].includes(x.op); const keep = r.changes.filter((x) => !(ks.has(JSON.stringify(x.at)) && leafOp(x) && leafOp(c))); return { from: r.from, changes: [...keep, c] }; }; // (lane hs-paired-leaves) a paired change replaces the changes on both its leaves

// ----- the search -----
export const SEARCH_SHARE = 0.25; // the share of the unit's seconds the search may take, in CPU time of the thread (design/w3c-search-inputs.md, design/w9cx-cpu-bounds.md, design/constants.md)
export const REACH_CEILING = 0.75; // past a witness the search ends by this share of the unit's seconds since the unit began, in CPU time (design/w9i-reach.md)
// start: the drawn inputs that ran on both sides, [{ input, hits }]; run(recipe) mounts both sides on the recipe's input,
// calls them and returns { status: 'equal' | 'diff' | 'skip', hits, ... }; changes(recipe) mounts one side and lists the
// changes of its input as drawn. Deterministic for a seed: the order of the entries, their changes and the tie-breaks
// come from the seed and the hits, never from the clock; the time bound is CPU time of the thread (exec/cpu-clock.mjs, lane w9cx: the load
// changes the wall it takes, not the inputs tried), the wall only a far guard, and the summary names the bound that stopped it
// onDiff (design/w9i-reach.md): a divergence is handed to it and the search goes on for the targets not yet reached; it
// returns true when the run holds enough sites. Without it the first divergence ends the search (w3c)
// goals (design/w9cw-hunk-witnesses.md): a live set of the targets whose hunks hold no witness yet; the entries are
// ordered by their frontier among the goals first, then among every target. The stops are unchanged
// proposed (design/w9dk-hunk-proposals.md): the pair holds hunk proposals (changesOf's PROPOSAL_TIER changes); each is
// tried on at most PROPOSAL_INPUTS inputs that ran its hunk (a goal hunk's, past a witness), first among an entry's
// changes, and the search does not stop at "every target branch reached" while one is left: past that point only they run
export const PROPOSAL_INPUTS = 2;
// (lane w9dt, design/w9dt-stall-bound.md) the input bound counts the tries since the search last reached a target branch
// no input had reached (a kept input), not the tries since it began: a search still climbing the guards toward the
// change is not cut at a fixed count while the one that stalls stops where it stopped before. The CPU bound (maxMs) is
// unchanged and a far cap, SEARCH_RENEWALS times maxInputs, ends any search. LEAN_BREAK=w9dt-stall-bound: the count
// since the start, as before
export const SEARCH_RENEWALS = 4;
// (lane hs-member-search, design/hs-member-search.md) turns: each start (a drawn input and the inputs kept from it) spends
// at most its share of the search's inputs and CPU time (maxInputs and maxMs over the starts, TURN_MIN inputs at least)
// before the next start takes its turn: a start whose inputs stop completing new target branches yields (its entries go
// below every other start's) and its turn begins anew when it comes back round, while the bounds last; a start that keeps
// completing new targets keeps its turn. Without it the start on top may spend the whole stall bound on a path that never
// meets its gate (an empty collection a lookup reads) while the next start's would. The test writer's searches take turns
// (new-test.mjs reachSearch); LEAN_BREAK=hs-member-search-turns: the start on top runs until its changes or the bound end
export const TURN_MIN = 3;
// (lane hs-unreached-budget, design/hs-unreached-budget.md) a search that stops at its stall bound or its share's clock
// with targets unreached keeps its state (its stack, its kept inputs, its inert leaves): the result's `resume(maxMs)`
// (not enumerable) goes on from where it stopped with the seconds the unit did not spend, aimed at the unreached targets
// alone, in rounds: in a round each unreached target takes one turn, the targets with the most entries at their
// frontier (an entry that evaluated the target's condition and took the other outcome) first. A turn's frontier entries
// go on top (a start's turns among them, the writer's, yield by their count alone), and it ends when its target is
// reached or at maxInputs tries since its last new target (its share: one target never
// takes the rest). Rounds go on while targets are left, SEARCH_RENEWALS rounds with no new target at most (the first
// search's own far cap). The time is the outer bound alone, as the first search's: every try starts only with
// RESUME_TRIES tries' worth of the time left, measured on the search's own tries, and a run it never stopped is
// byte-equal from run to run.
// LEAN_BREAK=hs-unreached-budget: no resume, the search ends at its bound as before
export const RESUME_TRIES = 2;
// (lane hs-unit-cost, design/hs-unit-cost.md) the turns climb toward a difference the runs have not shown: with
// `statements` (the unit's changed statements, searchPlan's), a turn's target is a changed statement no input completed
// or a split no input reached (the two sides answering a changed condition differently: pair observed_stubbed's
// witness under LEAN_BREAK=w9cz-observed comes from a split's turn), past a witness one of a hunk with no witness
// (`goals`); never a plain branch outcome of code whose changed statements were all completed, which runs the same arm on
// both sides (the first search spent its whole stall bound on it already; on the census's 7 units with turns, 2,522
// tries and 111 CPU s, no turn completed any target). A search with no such target left keeps no resume. Without
// `statements` (the writer's searches, a unit with no statement target) every unreached target takes turns, as before.
// LEAN_BREAK=hs-unit-cost-turns: every unreached target takes turns
export const TURNS_CEILING = 0.9; // the pair path's turns end by this share of the unit's allowance in the worker's process CPU (run.mjs runPair): the last tenth is the margin for a witness's replay, the records after the turns (1.8 s measured on cline#14359~h3) and the parent's CPU poll (CPU_POLL_MS)
const SEARCH_LOG = process.env.LEAN_SEARCH_LOG === '1';
// (the lead, design/search-trace.md) LEAN_MEASURE_SEARCH=1, a measuring aid an operator sets: the tries of the input
// search are kept on its summary (`trace`: [n, start, status, marks, fresh targets, changes, the last change, the run's end]), at most
// TRACE_TRIES of them, each change text cut at TRACE_TEXT, so a real run's record says what the search tried. No
// verdict reads it; without the setting the summary has no such key
export const MEASURE_SEARCH = process.env.LEAN_MEASURE_SEARCH === '1'; const TRACE_TRIES = 300, TRACE_TEXT = 200; // exported: the run says how a try ended (run.mjs runPair)
export async function searchInputs({ seed = 1, targets, start, run, changes, maxInputs, maxMs, makeAim = null, onTargetTry = null, keep = true, onDiff = null, goals = null, proposed = false, turns = false, statements = null, readSteps = false }) { // readSteps (design/truth-receivers.md "A first read is a step for any change"): the writer's reach search only // keep false: the --break of tests/search-inputs.mjs, an input that reaches a new branch is not kept
  const clock = clockBound(maxMs); let resumed = null; // resumed: the turn's clock, target, share and last gain, while resume() runs
  const T = new Set(targets), reached = new Set();
  for (const s of start) for (const h of s.hits) if (T.has(h)) reached.add(h);
  const before = reached.size;
  const turning = !!turns && start.length > 1, turnInputs = Math.max(TURN_MIN, Math.ceil(maxInputs / Math.max(1, start.length))), turnMs = maxMs / Math.max(1, start.length);
  let turn = null, yields = 0; // the start whose turn it is: { root, tries, t0 } (tries since its turn began or its last new target)
  const trace = MEASURE_SEARCH ? [] : null; // (design/search-trace.md) one list for the search and its resumed turns
  // (design/search-trace.md "A later window") past the first TRACE_TRIES tries, the last TRACE_TRIES of the rest are kept
  // beside them (`traceTail`): a search that runs out its time past the first window shows how it ended
  const traceTail = MEASURE_SEARCH ? [] : null, traceKeep = (e) => { if (trace.length < TRACE_TRIES) { trace.push(e); return; } traceTail.push(e); if (traceTail.length > TRACE_TRIES) traceTail.shift(); };
  const summary = (stop, extra = {}) => ({ source: 'search', seed, targets: T.size, reachedByDraws: before, reached: reached.size, unreached: [...T].filter((t) => !reached.has(t)), tried: tried, kept: kept.length, ...(onDiff ? { divergences } : {}), ...(turning ? { turns: { inputs: turnInputs, yields } } : {}), ...(aimedTries ? { aimed: aimedTries } : {}), ...(trace ? { trace, ...(traceTail.length ? { traceTail } : {}) } : {}), stop, bound: { inputs: maxInputs, ms: maxMs, ...clock.read(stop === 'time bound' || stop === 'wall guard') }, ...extra });
  let tried = 0, divergences = 0, gainedAt = 0; const kept = []; // gainedAt: the tries when the search last reached a new target branch
  const stall = !broken('w9dt-stall-bound'), bounded = () => (resumed ? tried - resumed.gainedAt >= maxInputs : stall ? tried - gainedAt >= maxInputs || tried >= maxInputs * SEARCH_RENEWALS : tried >= maxInputs);
  const firstMs = { spent: 0, tried: 0 }; // the first search's CPU and tries: a try's measured cost, for resume()
  const overNow = () => { if (!resumed) return clock.over(); const o = resumed.clock.over(); if (o) return o === 'bound' ? 'time bound' : o; const left = resumed.ms - resumed.clock.spent(), per = tried > 0 ? (firstMs.spent + resumed.clock.spent()) / tried : 0; if (left < RESUME_TRIES * per) return 'time bound'; return null; }; // the turns' clock is their outer bound alone: a turn ends by its count, so a run the time never stopped stays byte-equal from run to run
  const proposing = Array.isArray(proposed) && proposed.length > 0 && !broken('w9dk-hunk-proposals');
  let only = null, proposalsTried = 0; const proposalRuns = []; // only: every target reached, the stop the search gives once the proposals are spent
  const usedProposal = new Map();
  let aimedTries = 0;
  const aim = makeAim?.();
  const aimedKeys = new Set();
  // A reached statement borrows up to half the ordinary search share when
  // there are unreached targets or hunk proposals. Both parts share one clock and try count.
  const fraction = reached.size < T.size || proposing ? 0.5 : 1;
  while (aim && tried < Math.floor(maxInputs * fraction) && !bounded() && !overNow() && clock.spent() < maxMs * fraction) {
    const recipe = await aim.next(() => overNow() || clock.spent() >= maxMs * fraction);
    if (!recipe || overNow() || clock.spent() >= maxMs * fraction) break;
    onTargetTry?.(recipe.aim);
    const result = await run(recipe);
    tried++;
    aimedTries++;
    if (result.status === 'skip') continue;
    aimedKeys.add(recipeKey(recipe));
    for (const h of result.hits) if (T.has(h)) reached.add(h);
    if (result.status === 'diff') {
      if (!onDiff) return summary('divergence', { witness: result, recipe });
      divergences++;
      const stop = await onDiff(result, recipe);
      if (stop) return summary(typeof stop === 'string' ? stop : 'sites held');
      break;
    }
  }
  if (!T.size) { if (!proposing) return summary('no target branch'); only = 'no target branch'; }
  else if (reached.size === T.size) {
    const stop = aimedTries ? 'every target reached after the aimed draws' : 'every target branch reached by the draws';
    if (!proposing) return summary(stop);
    only = stop;
  }
  const rng = makeRng((seed ^ 0x51ed270b) >>> 0);
  const gain = (hits) => [...hits].filter((h) => T.has(h)).length;
  const hitKey = (hits) => [...hits].sort().join(',');
  // with onDiff (design/w9i-reach.md) the drawn inputs at the frontier go first: those that took the other outcome of a
  // target branch not yet reached (they evaluated its condition), the most such branches first
  const other = (t) => (/[TF]$/.test(t) ? t.slice(0, -1) + (t.endsWith('T') ? 'F' : 'T') : null);
  const frontier = (hits, of = T) => (onDiff ? [...of].filter((t) => !reached.has(t) && hits.has(other(t))).length : 0);
  const goalFrontier = (hits) => (goals && goals.size ? frontier(hits, goals) : 0);
  // (lane w9bm) among those, a drawn input whose run recorded a gate's pair that did not meet (run.mjs keepMeets) goes
  // first: a meet change takes it to the gate's other outcome (LEAN_BREAK=w9bm-meet: no meets, the order as before)
  const order = start.map((s, j) => ({ s, j, gf: goalFrontier(s.hits), f: frontier(s.hits), m: s.meets ? 1 : 0, g: gain(s.hits) })).sort((a, b) => b.gf - a.gf || b.f - a.f || b.m - a.m || b.g - a.g || a.j - b.j).map((x) => ({ recipe: { from: x.s.input, changes: [] }, base: hitKey(x.s.hits), hits: x.s.hits, ops: null, root: x.j }));
  // (lane w9dd) a split target (searchPlan: the two sides answer one changed condition differently) shows no outcome
  // before it is reached: a change that turns either side's outcome of an unreached split's condition, against the
  // entry it changed, moves toward it (the leaf is read by that condition), so its leaf is not inert
  const splitConds = [...T].map((t) => /^X:(\d+)\|(\d+)$/.exec(t)).filter(Boolean).map((m) => ({ t: m[0], conds: [`P:${m[1]}`, `C:${m[2]}`] }));
  const splitMoved = (base, hits) => !!base && splitConds.some((x) => !reached.has(x.t) && x.conds.some((c) => ['T', 'F'].some((o) => base.has(c + o) !== hits.has(c + o))));
  const stack = order.reverse(); // the best drawn input on top; a kept input goes on top of everything
  // (lane hs-proposal-reach, design/hs-proposal-reach.md) past every target from the start (only the proposals run), the
  // drawn inputs whose runs reached the most of the unit's branch outcomes (either side's probes) go first, ties in their
  // order: a value a proposal sets shows only where the run goes on past its read, and a run that stopped early (a
  // throw, a guard's early return) takes no proposal there. LEAN_BREAK=hs-proposal-reach-depth: the order as before
  if (only && !broken('hs-proposal-reach-depth')) { const depth = (e) => e.hits?.size ?? 0; stack.sort((a, b) => depth(a) - depth(b)); } // the top is the stack's end; Array.prototype.sort is stable
  const seen = new Set([...aimedKeys, ...stack.map((e) => recipeKey(e.recipe))]);
  // an entry's changes: by tier, and within a tier one change per leaf in turn (the leaves rotated by the seed), so no
  // leaf spends the budget before every other leaf had its first value
  const listFor = async (e) => {
    const all = (await changes(e.recipe) ?? null)?.filter((c) => !c.proposal || (proposing && ranHunk(e, c))); if (!all) return [];
    // (design/creation-gates.md "An absent key on the way") a frontier chain into a parameter's record whose last key the
    // record lacks (the read sits past a gate the entry's run never passed, so it is no leaf of the entry) takes a text
    // at that key when the entry sets a sibling key of the same record to a text. LEAN_BREAK=chain-absent-keys: none
    if (!broken('read-chain-order') && !broken('chain-absent-keys') && GUARD_CHAINS.size) {
      const front = [...T].filter((t) => !reached.has(t) && /:s\d+$/.test(t) && GUARD_CHAINS.has(t)).flatMap((t) => GUARD_CHAINS.get(t));
      for (const ch of front) {
        if (ch.length < 2 || !/^param:\d+$/.test(ch[0]) || ch.slice(1).some((k) => k === '[]' || k.endsWith('()'))) continue;
        const at = [Number(ch[0].slice(6)), ...ch.slice(1)], key = JSON.stringify(at), up = JSON.stringify(at.slice(0, -1));
        if (all.some((c) => JSON.stringify(c.at) === key)) continue;
        const sib = all.find((c) => c.op === 'set' && !c.also && Array.isArray(c.at) && c.at.length === at.length && JSON.stringify(c.at.slice(0, -1)) === up && typeof c.value === 'string' && c.value.length > 0);
        if (sib) { all.push({ ...sib, at, climb: true, gate: true }); continue; }
        if (all.some((c) => Array.isArray(c.at) && c.at[0] === at[0] && c.at.length > 1)) continue; // the record is there: its own keys are the entry's leaves
        const text = all.find((c) => c.op === 'set' && !c.also && typeof c.value === 'string' && c.value.length > 0);
        if (text) { let v = text.value; for (const k of at.slice(1).reverse()) v = { [k]: v }; all.push({ ...text, at: [at[0]], value: v, climb: true, gate: true }); }
      }
    }
    // (design/typed-member-places.md) a frontier chain into the world's answer of an imported function's call (guardChains
    // `world`) names a place in that answer: the answer's path, then the chain's keys (fake.mjs edited sets a member of a
    // plain answer, a typed record's). It takes null there, in the meets' tier: the absent value turns a truth test of
    // it and takes a nullish arm, which no draw of a typed answer whose member is always truthy gives.
    // LEAN_BREAK=typed-member-places: none
    if (!broken('read-chain-order') && !broken('typed-member-places') && GUARD_CHAINS.size) {
      const front = [...T].filter((t) => !reached.has(t) && GUARD_CHAINS.has(t) && (other(t) ? e.hits?.has?.(other(t)) : /:s\d+$/.test(t) && !broken('statement-chains'))).flatMap((t) => GUARD_CHAINS.get(t));
      for (const ch of front) {
        if (!ch.world || !ch.world.keys.length || ch.world.keys.some((k) => k === '[]' || String(k).endsWith('()'))) continue;
        const at = ['world', ch.world.path, ...ch.world.keys], key = JSON.stringify(at);
        if (all.some((c) => c.op === 'world' && c.value === null && JSON.stringify(c.at) === key)) continue;
        all.push({ at, op: 'world', value: null, tier: MEET_TIER, gate: true, memberPlace: true });
      }
    }
    const leaves = [...new Set(all.map((c) => JSON.stringify(c.at)))];
    const turn = leaves.length ? Math.floor(rng() * leaves.length) : 0;
    const rank = new Map(leaves.map((l, i) => [l, (i - turn + leaves.length) % leaves.length]));
    const nth = new Map(); // a change's place among its leaf's changes of the same tier
    const kindOf = (c) => (c.meet ? (c.once ? 'kind' : `meet:${c.op}`) : 'value'), kn = new Map(); // (m-hard-ask, idle-moves) a change's place among the changes of its kind in its tier
    const placed = all.map((c, i) => { const k = `${c.tier}|${JSON.stringify(c.at)}`; const m = nth.get(k) ?? 0; nth.set(k, m + 1); const kk = `${c.tier}|${kindOf(c)}`, km = kn.get(kk) ?? 0; kn.set(kk, km + 1); return { c, i, m: c.op === 'only' ? -1 : m, km: c.op === 'only' ? -1 : km, leaf: JSON.stringify(c.at) }; }); // (lane w9bf) a for-in key kept alone goes first in its tier: it chooses the branch the loop takes, a leaf's value moves within one
    if (!broken('read-chain-order') && GUARD_CHAINS.size) { // (lane m-hard-survivors, design/read-chain-order.md) the guards at the entry's frontier: a target not reached whose other outcome the entry's run took
      const front = [...T].filter((t) => !reached.has(t) && GUARD_CHAINS.has(t) && (other(t) ? e.hits?.has?.(other(t)) : /:s\d+$/.test(t) && !broken('statement-chains'))), chains = front.flatMap((t) => GUARD_CHAINS.get(t)); // ("A statement's containers") an unreached statement target that has chains is at every entry's frontier
      const used = past ? [...(goals ?? T)].filter((t) => reached.has(t) && GUARD_CHAINS.has(`${t}>`)).flatMap((t) => GUARD_CHAINS.get(`${t}>`)) : []; // (design/past-reach.md) past reach: what reads what the reached statement wrote
      for (const x of placed) { const r = chains.length ? chainMatch(placeSteps(x.c.at), chains) : { m: 0, whole: false }; x.whole = r.whole && r.m > 0 ? 0 : 1; x.cm = r.m; x.front = x.whole === 0; if (used.length) { const u = chainMatch(placeSteps(x.c.at), used); if (u.whole && u.m > 0) { x.whole = -1; x.cm = Math.max(x.cm, u.m); x.use = true; } } if (past && (x.c.join || (x.c.empties && x.use))) x.whole = -2; } // past reach the meets of the entry's own run go first: they are made for the gates that run met, a later lookup's join among them
    }
    // (m-hard-ask, design/idle-moves.md "the order within a kind") a change's turn among its kind's changes is its place in
    // the order the search takes without the turns (frontier chain, tier, the leaf's own n-th change, the leaves' rotation):
    // the first value of every leaf comes before any leaf's second, as before idle-moves. Counted in the changes' given
    // order, the turns put a leaf's every value before the next leaf's first, and a chain of guards each on its own leaf
    // was climbed one leaf a two tries (tests/w9dt-stall-bound.mjs: guard 7 of 16 at the bound).
    // LEAN_BREAK=kind-turns-in-order: the turns counted in the given order, as idle-moves first made them
    const before = (a, b) => (a.whole ?? 1) - (b.whole ?? 1) || a.c.tier - b.c.tier || (b.cm ?? 0) - (a.cm ?? 0) || a.m - b.m || rank.get(a.leaf) - rank.get(b.leaf) || a.i - b.i;
    if (idlePart('kinds') && !broken('kind-turns-in-order')) { const turns = new Map(); for (const x of [...placed].sort(before)) { if (x.c.op === 'only') continue; const kk = `${x.c.tier}|${kindOf(x.c)}`, t = turns.get(kk) ?? 0; turns.set(kk, t + 1); x.km = t; } }
    return placed.filter((x) => (!x.c.empties && !x.c.pastList) || !!x.use).sort((a, b) => (a.whole ?? 1) - (b.whole ?? 1) || a.c.tier - b.c.tier || (b.cm ?? 0) - (a.cm ?? 0) || (idlePart('kinds') ? a.km - b.km : 0) || a.m - b.m || rank.get(a.leaf) - rank.get(b.leaf) || a.i - b.i).map((x) => ({ c: x.c, leaf: x.leaf, done: false, ...(x.use ? { use: true } : {}), ...(x.front ? { front: true } : {}) })); // use (design/past-reach.md): a change at a chain read past reach; front (design/read-chain-order.md "A kept try at a frontier chain")
  };
  // a leaf whose changes moved no branch outcome of the entry (every probe, either side) twice is inert: its other changes
  // wait until every live leaf's are tried
  // (lane w9bm) a meet change (meetValues) is made for the gate this entry's own run met: its leaf is never inert for it
  // a proposal is live on an entry that ran its hunk (a goal hunk past a witness), within PROPOSAL_INPUTS entries
  const ranHunk = (e, c) => { const tg = c.proposal.targets; if (goals && !tg.some((t) => goals.has(t))) return false; return !tg.length || tg.some((t) => e.hits?.has?.(t)); }; // goals (past a witness): only a hunk with no witness yet
  const hosts = (e) => !only || (proposing && proposed.some((p) => ranHunk(e, { proposal: p }))); // past every target, an entry no proposal's hunk ran is not opened
  const proposalKey = (c) => `${JSON.stringify(c.at)}|${c.op}|${broken('operand-boundary-draws') ? changeText(c) : changeTexts(c)}`; // (lane m-hard-survivors, design/operand-boundary-draws.md) a change that sets several places (`also`) is its own proposal on each set of places
  const spare = (o) => !o.c.proposal || (usedProposal.get(proposalKey(o.c)) ?? 0) < PROPOSAL_INPUTS;
  // (lane m-hard-ask-kind-climb-once) the kind changes climbed, by start, leaf and value: a kind change to a record or a
  // list reads new places on every run (its members), so the idle bound (REPEAT_CLIMBS) never stops its climbs, and a
  // start's kind changes climbed in every order fill the stack above the other starts. Each is climbed once a start.
  // LEAN_BREAK=kind-climb-once: every such climb is made, as before
  const climbedOnce = new Set();
  // (lane h28-ask, design/skip-steps.md) the skipped tries kept as steps, at most SKIP_STEPS
  const SKIP_STEPS = 8; let skipSteps = 0;
  let repairSteps = 0; // (design/list-receivers.md "A repair is a step") the tries kept for their repair alone, at most REPAIR_STEPS
  // (m-hard-ask, design/idle-moves.md) an IDLE move: its run reads equal, completes no target branch it had not, reaches no
  // new compared site (further, newRead) and hits no branch outcome no input hit before. An idle move is never a base to
  // climb from (idle-moves-climb); the same change idle once from a start is not tried again from that start's other
  // entries (idle-moves-once: per start, since a change's effect depends on the start's drawn values); a kept climb that
  // reached no new compared site waits below every start not opened yet (idle-moves-breadth); within a tier the kinds of
  // change (each meet's operation, the kind meets, a plain value) take their turns (idle-moves-kinds).
  // LEAN_BREAK=idle-moves: none of it, as before; LEAN_BREAK=idle-moves-<part>: that part alone off
  const idleOn = !broken('idle-moves'), idlePart = (p) => idleOn && !broken(`idle-moves-${p}`), idleSeen = new Set(), idleKey = (c, e) => `${e.root}>${broken('idle-once-by-reach') ? '' : `${[...(e.hits ?? [])].filter((h) => T.has(h)).sort().join(',')}>`}${e.uses ?? ''}${JSON.stringify(c.at)}|${c.op}|${changeTexts(c)}`; // (design/used-lists.md "Idle once by use step") e.uses: the use steps that made the entry, so a change idle before them is tried again from it // (m-hard-ask, design/idle-moves.md "idle once by reach") the same change from the same start at the same reached targets (the entry's hits that are target branches): an entry whose run completed a target the idle try's entry had not (an earlier conjunct passed) tries it again. LEAN_BREAK=idle-once-by-reach: per start alone, as before // the same change from the same start
  let idleSkipped = 0, idleTries = 0;
  const pick = (e) => { let fallback = null; for (const o of e.ops) { if (o.done || !spare(o) || (only && !o.c.proposal)) continue; if (!e.inert.has(o.leaf) || o.c.meet || o.c.unblock || o.c.proposal || o.use) return o; fallback ??= o; } return fallback; };
  // with onDiff (design/w9i-reach.md) a leaf found inert on one input is inert on every entry (inert: twice no probe
  // outcome that no input hit before), and when the top entry has live changes no more, the next entry down with a live
  // change goes first (its fallbacks wait too)
  const shared = onDiff ? { inert: new Set(), still: new Map(), seen: new Set(start.flatMap((x) => [...x.hits])) } : null;
  const open = async (e) => { if (!e.ops) { e.ops = await listFor(e); e.inert = shared?.inert ?? new Set(); e.still = shared?.still ?? new Map(); } };
  const live = (e) => e.ops.find((o) => !o.done && spare(o) && (!only || o.c.proposal) && (!e.inert.has(o.leaf) || o.c.meet || o.c.unblock || o.c.proposal || o.use)) ?? null;
  // (design/past-reach.md) past reach: when the search would stop on reach while a reached statement target of a hunk with
  // no witness (goals) has chains of what reads what it wrote, it goes on for at most PAST_REACH tries. LEAN_BREAK=past-reach
  let past = null; const pastOn = !!onDiff && !broken('past-reach'); // goals null: no hunk has a witness yet, every target is one
  const pastOpen = () => [...(goals ?? T)].some((t) => reached.has(t) && GUARD_CHAINS.has(`${t}>`));
  const pastStart = (stop) => { if (!pastOn || past || !pastOpen()) return false; past = { left: PAST_REACH, stop }; return true; };
  const loop = async () => { while (stack.length) {
    if (past && (past.left-- <= 0 || !pastOpen())) return summary(past.stop, { ...proposalsOf(), past: PAST_REACH - Math.max(0, past.left + 1) });
    if (bounded()) return summary(only ?? 'input bound', proposalsOf());
    const over = overNow(); if (over) return summary(only ?? (over === 'bound' ? 'time bound' : over), proposalsOf());
    let e = stack[stack.length - 1];
    if (!hosts(e)) { stack.pop(); continue; }
    if (turning) { // (lane hs-member-search) the start on top has spent its share: it yields to the next start; (lane hs-unreached-budget) in the unreached targets' turns by its count alone
      if (turn?.root !== e.root) turn = { root: e.root, tries: 0, t0: clock.spent() };
      else if ((turn.tries >= turnInputs || (!resumed && clock.spent() - turn.t0 >= turnMs)) && stack.some((x) => x.root !== e.root)) { const mine = stack.filter((x) => x.root === e.root), rest = stack.filter((x) => x.root !== e.root); stack.length = 0; stack.push(...mine, ...rest); turn = null; yields++; continue; }
    }
    await open(e);
    let o = shared ? live(e) : pick(e);
    if (shared && !o) {
      for (let j = stack.length - 2; j >= 0 && !o; j--) { if (!hosts(stack[j])) continue; await open(stack[j]); const x = live(stack[j]); if (x) { e = stack[j]; o = x; } }
      if (!o) o = pick(e = stack[stack.length - 1]);
    }
    if (!o) { stack.pop(); continue; }
    o.done = true;
    if (o.c.proposal) { usedProposal.set(proposalKey(o.c), (usedProposal.get(proposalKey(o.c)) ?? 0) + 1); proposalsTried++; if (proposalRuns.length < 16) proposalRuns.push(`${e.recipe.from}:${[...e.recipe.changes, o.c].map(changeText).join(';')}`); }
    // (m-merge-lean, design/idle-moves.md) an unblock change (a stopping answer set to a handle, a seeded fault taken back) is
    // not skipped as idle once: the answer it sets is the one the entry's own earlier changes made the run reach, so from a
    // deeper entry of the same start the same change goes further (a chain of calls, each past the last).
    // LEAN_BREAK=idle-moves-once-unblock: unblock changes are skipped as any other, as on 5fbad880d2
    const onceOff = (c) => !!c.unblock && !broken('idle-moves-once-unblock');
    if (idlePart('once') && !o.c.proposal && !onceOff(o.c) && idleSeen.has(idleKey(o.c, e))) { idleSkipped++; continue; } // (m-hard-ask, idle-moves) this site and value was idle once already
    const recipe = extend(e.recipe, o.c);
    const key = recipeKey(recipe); if (seen.has(key)) continue; seen.add(key);
    if (resumed) onTargetTry?.(resumed.target);
    const r = await run(recipe); tried++; if (turn) turn.tries++;
    if (trace) traceKeep([tried, recipe.from, r.status, (r.further ? 'f' : '') + (r.deeper ? 'd' : '') + (r.newRead ? 'r' : '') + (r.repair ? 'p' : '') + (r.placed ? 'k' : ''), [...(r.hits ?? [])].filter((h) => T.has(h) && !reached.has(h)).length, recipe.changes.length, recipe.changes.length ? String(changeTexts(recipe.changes.at(-1))).slice(0, TRACE_TEXT) : '', String(r.end ?? ''), ...([...(r.hits ?? [])].some((h) => T.has(h) && !reached.has(h)) && r.outHead ? [String(r.outHead)] : [])]); // a ninth part on a try with a fresh target: the head of the candidate's outcome
    if (SEARCH_LOG) process.stderr.write(`lean search-try ${JSON.stringify({ n: tried, from: recipe.from, changes: recipe.changes.map(changeTexts), status: r.status, fresh: [...(r.hits ?? [])].filter((h) => T.has(h) && !reached.has(h)), further: !!r.further, deeper: !!r.deeper, ...(r.newRead ? { newRead: true } : {}), root: e.root })}\n`); // LEAN_SEARCH_LOG=1: each try of the input search on stderr (a debug aid, no verdict reads it)
    // (lane h28-ask, design/skip-steps.md) a try whose outcome is not compared (a side stopped: an unsettled await, a
    // timeout) still ran where it ran: when it completed a target branch no input had, it is a step the next changes
    // build on (a brand test passed, then the state test past it), never a witness, its targets not counted reached.
    // LEAN_BREAK=skip-steps: dropped, as before
    if (r.status === 'skip') { if (!broken('skip-steps') && keep && skipSteps < SKIP_STEPS && r.hits && [...r.hits].some((h) => T.has(h) && !reached.has(h))) { skipSteps++; stack.push({ recipe, base: hitKey(r.hits), hits: new Set(r.hits), ops: null, root: e.root, places: r.places }); } continue; }
    if (r.status === 'diff' && !onDiff) { for (const h of r.hits) if (T.has(h)) reached.add(h); return summary('divergence', { witness: r, recipe, ...proposalsOf(o.c) }); } // the witness's branches count as reached
    if (r.status === 'diff') { divergences++; const held = await onDiff(r, recipe); if (held) { for (const h of r.hits) if (T.has(h)) reached.add(h); return summary(typeof held === 'string' ? held : 'sites held', proposalsOf(o.c)); } } // (lane hs-unit-cost) onDiff may name the stop: past a witness, 'every hunk witnessed'
    const moved = (shared ? [...(r.hits ?? [])].some((h) => !shared.seen.has(h)) : hitKey(r.hits) !== e.base) || splitMoved(e.hits, r.hits ?? new Set()); // with onDiff: a change moves when it hits an outcome no input hit before (one that leaves the frontier for a region the draws knew does not)
    if (shared) for (const h of r.hits ?? []) shared.seen.add(h);
    if (!moved) { const n = (e.still.get(o.leaf) ?? 0) + 1; e.still.set(o.leaf, n); if (n >= 2) e.inert.add(o.leaf); }
    const fresh = [...r.hits].filter((h) => T.has(h) && !reached.has(h));
    // (lane m-hard-ask-next-gates) a meet change after which the run compared at a site it had not compared at before (the
    // first conjunct of a filter held, so the second was evaluated) is kept as one that ran more statements is: no new
    // statement runs inside one expression, and the next conjunct's meet is only in the kept run. At most NEW_READ_DEPTH
    // such keeps in a row from an entry. LEAN_BREAK=new-read-keep: none
    const newRead = !!r.newRead && !r.deeper && !o.c.climb && (e.reads ?? 0) < NEW_READ_DEPTH && !broken('new-read-keep');
    const onceKey = o.c.once && !broken('kind-climb-once') ? `${e.root}|${JSON.stringify(o.c.at)}|${o.c.value}` : null, climbOnce = !onceKey || !climbedOnce.has(onceKey); // (lane m-hard-ask-kind-climb-once) a kind change is climbed once per start and leaf; past that it is tried, not climbed
    const repairStep = !!r.repair && repairSteps < REPAIR_STEPS; // (the lead, design/list-receivers.md "A repair is a step") the run holds a list repair its base's did not
    const useStep = !!past && ((!!o.use && (!!r.deeper || !!r.newRead)) || !!o.c.join || (!!o.use && !!o.c.empties) || (!!o.use && o.c.op === 'world' && Array.isArray(o.c.value) && !broken('use-list-steps'))); // (design/used-lists.md "A list move is a step") any move of a world list read past reach is a step: the later loop may need the id put in as well as taken out, with the join in another change // (design/past-empty.md) an emptied list read past reach is a step: the join it needs is in another change // (design/past-reach.md) past reach, a change at a chain the later read touches that ran more statements or read a new compared site; a join of a later lookup is a step too: the later read may need it AND a place it touches in one input
    const placedStep = !!r.placed && !!o.c.climb; // (design/kind-placed.md) a kind set whose run compared a member of the object it made, at a place no earlier run of the entry had a pair at: no idle move
    const idle = idleOn && r.status === 'equal' && !fresh.length && !r.further && !r.newRead && !moved && !repairStep && !useStep && !o.c.gate && !placedStep; // (m-hard-ask, idle-moves); (design/creation-gates.md) a gate change is no idle move; (design/kind-placed.md) nor a placed kind set
    // (lane h28-ask, design/idle-climb-own.md) a change marked `climb` (an own-methods instance, fake.mjs classAnswer
    // `~own`; a reply or a kind its own run first consumed) brings leaves no run had: what its methods answer. Its own run
    // reads equal and new nowhere (the answers are the world's plain ones), so it was an idle move and was never climbed,
    // and the answers it brought were never set (a date whose own getTime answers a text: `isNaN` against `Number.isNaN`).
    // It is climbed once a start, as hs-reach-joint states, idle or not. LEAN_BREAK=idle-climb-own: held back, as before
    const ownClimb = !!o.c.climb && climbOnce && !broken('idle-climb-own');
    if (idle && !o.c.proposal) { if (!onceOff(o.c)) idleSeen.add(idleKey(o.c, e)); idleTries++; }
    // (design/arm-steps.md) a try that completes no new target and no longer runs a target branch outcome its entry's run
    // ran (an arm that holds changed code) left the changed code: a meet that met an earlier gate's equality, an unblock
    // or a climb took the run into another arm. That it ran more statements there is no step toward an unreached target,
    // and a step there holds the search in that arm. LEAN_BREAK=arm-steps: such a try is a step as before
    // Narrowed (the lead, 29 Nov): a try that runs a target outcome its entry did not run went THROUGH a guard toward the
    // changed code (it left the guard's blocking outcome for the next test), it did not leave the arm: it stays a step.
    // LEAN_BREAK=arm-steps-through: any lost target outcome counts, as first written
    // (design/arm-steps.md "A meet alone") the refusal holds for a meet step only: a meet sets a leaf the run already
    // had to the value an outside gate compared it with, so it picks that gate's branch; an unblock or a climb makes a
    // world answer another kind (a handle, an instance) and its run's new places are what the next changes set, even
    // where the guard of the arm reads that answer and so turns. LEAN_BREAK=arm-steps-meets: every step kind refused
    const leftArm = !broken('arm-steps') && !fresh.length && !!e.hits && [...e.hits].some((h) => T.has(h) && !(r.hits ?? new Set()).has(h)) && (broken('arm-steps-through') || ![...(r.hits ?? [])].some((h) => T.has(h) && !e.hits.has(h)));
    if (!(idle && idlePart('climb') && !ownClimb) && !fresh.length && (((o.c.unblock ? r.further && (!leftArm || !broken('arm-steps-meets')) : (o.c.climb && climbOnce && (!leftArm || !broken('arm-steps-meets'))) || (o.c.meet && (r.deeper || newRead) && !leftArm) || (readSteps && !o.c.meet && !o.c.unblock && newRead && !leftArm && !broken('read-steps-any')))) || repairStep || useStep) && (r.status !== 'diff' || !!o.front || !!o.c.unblock || repairStep || useStep || !!r.asks || broken('diff-steps-aimed')) && keep) { // (design/diff-steps.md "Bounded to aimed changes") a differing try is a start only when aimed, unblocking, or kept for its repair or past reach; (design/diff-steps-asks.md) or when it set a reply body whose own run read a member the body lacks (exec/run.mjs asksOf)
      if (repairStep && !useStep && !(o.c.unblock ? r.further : (o.c.climb && climbOnce) || (o.c.meet && (r.deeper || newRead)))) repairSteps++; if (onceKey && o.c.climb) climbedOnce.add(onceKey); const idle = r.places && e.places && ![...r.places].some((p) => !e.places.has(p)) && !broken('m-reach-repeat') ? (e.idle ?? 0) + 1 : 0; if (idle <= REPEAT_CLIMBS || repairStep) { const x = { recipe, base: hitKey(r.hits), hits: new Set(r.hits), ops: null, root: e.root, idle, places: r.places, reads: (e.reads ?? 0) + (newRead && (o.c.meet || (readSteps && !broken('read-steps-any'))) ? 1 : 0), ...(useStep && !broken('use-step-idle') ? { uses: `${e.uses ?? ''}${JSON.stringify(o.c.at)}=${changeTexts(o.c)}>` } : e.uses ? { uses: e.uses } : {}) }; const below = idlePart('breadth') && !r.further && !r.newRead && !repairStep && !useStep && !placedStep && !(o.front && !broken('front-keep')) ? stack.findIndex((y) => !y.ops && !y.recipe.changes.length) : -1; if (below >= 0) stack.splice(below, 0, x); else stack.push(x); } /* (m-hard-ask, idle-moves) a climb waits below every start not opened yet */ continue; } // (lane hs-reach-joint) a change marked `climb` (an own-methods instance: its methods' answers are leaves its own run first consumed) is climbed once, whatever it reached; (lane w9bm) an unblock change that took the run further is climbed: the gates past the answer that stopped it come next; (lane hs-meet-callees) so is a meet change that ran more statements than its entry (a gate past which the run had thrown, met: what is past it comes next; never a meet that returns early)
    if (fresh.length) {
      fresh.forEach((h) => reached.add(h)); gainedAt = tried; if (resumed) resumed.gainedAt = tried; if (turn) { turn.tries = 0; turn.t0 = clock.spent(); } // a start that completes new targets keeps its turn
      kept.push({ recipe: recipeText(recipe), reached: fresh });
      if (keep) stack.push({ recipe, base: hitKey(r.hits), hits: new Set(r.hits), ops: null, root: e.root, places: r.places });
      if (reached.size === T.size && !pastStart('every target branch reached') && !past) { if (!proposing) return summary('every target branch reached'); only ??= 'every target branch reached'; } // with proposals the kept input's go first, then the other entries' left
      if (resumed && reached.has(resumed.target) && !pastStart('turn target reached') && !past) { if (!proposing || aims().length || broken('operand-boundary-draws')) return summary('turn target reached'); only ??= 'turn target reached'; } // (lane m-hard-survivors, design/operand-boundary-draws.md) the turn reached the last changed statement or split: the hunk proposals of the inputs that ran it go first, as on every target reached, before the search stops
    }
  }
  return summary(only ?? 'no change left', proposalsOf()); };
  const first = await loop();
  firstMs.spent = clock.spent(); firstMs.tried = tried;
  Object.defineProperty(first, 'spentMs', { value: firstMs.spent, enumerable: false }); // the search's CPU time, for a caller whose resume takes what is left of the search's own share
  if ((first.stop === 'input bound' || first.stop === 'time bound') && stack.length && reached.size < T.size && aims().length && !broken('hs-unreached-budget')) Object.defineProperty(first, 'resume', { value: resume, enumerable: false });
  return first;
  // the targets a turn may take (TURNS_CEILING above): the unreached changed statements and splits (of the goals' hunks
  // while goals are given), or every unreached target without `statements` or under the break
  function aims() { const un = [...T].filter((t) => !reached.has(t)); if (!statements || broken('hs-unit-cost-turns')) return un; const S = new Set(statements); return un.filter((t) => (S.has(t) || /^X:/.test(t)) && (!goals || goals.has(t))); }
  // the unreached targets' turns (RESUME_TRIES above): within ms of CPU time, the targets left in the order of the
  // entries at their frontier (most first, then the targets' order); the summary is the whole search's, with `resumed`
  async function resume(ms) {
    const c0 = clockBound(ms), tried0 = tried, reached0 = reached.size, turnsRun = [];
    const at = (e, t) => !!other(t) && !!e.hits?.has?.(other(t));
    const ahead = (t) => stack.filter((e) => at(e, t)).length; // the entries at t's frontier: they evaluated its condition and took the other outcome
    let last = null, rounds = 0, idle = 0;
    rounds: while (idle < SEARCH_RENEWALS && stack.length && reached.size < T.size && aims().length) { // a round: each target left one turn, the most entries at its frontier first; the rounds go on while time is left, SEARCH_RENEWALS rounds with no new target at most (the first search's own far cap)
      const round = aims().map((t, j) => ({ t, j, f: ahead(t) })).sort((a, b) => b.f - a.f || a.j - b.j).map((x) => x.t);
      const gained0 = reached.size; rounds++;
      for (let k = 0; k < round.length && stack.length; k++) {
        const t = round[k]; if (reached.has(t) || !aims().includes(t)) continue; // (lane hs-unit-cost) a goal whose hunk was witnessed meanwhile is no turn's target
        const k0 = tried;
        resumed = { clock: c0, ms, target: t, gainedAt: tried };
        const near = stack.filter((e) => at(e, t)), far = stack.filter((e) => !at(e, t)); stack.length = 0; stack.push(...far, ...near); // the turn's frontier on top, each part in its order
        last = await loop();
        if (turnsRun.length < 64) turnsRun.push({ round: rounds - 1, target: t, tried: tried - k0, reached: reached.has(t), stop: last.stop });
        if (!['input bound', 'turn target reached'].includes(last.stop)) break rounds; // a witness, the sites held, every target, the time left, no change left
      }
      idle = reached.size > gained0 ? 0 : idle + 1;
    }
    resumed = null;
    const stop = last?.stop === 'turn target reached' || last?.stop === 'input bound' || !last ? (reached.size === T.size ? 'every target branch reached' : !aims().length ? 'every changed statement and split reached' : 'every unreached target had its turn') : last.stop; // (lane hs-unit-cost) the turns' targets were spent: no changed statement or split left unreached (of a hunk with no witness)
    return { ...(last ?? summary(stop)), ...summary(stop), ...(last?.witness ? { witness: last.witness, recipe: last.recipe } : {}), resumed: { tried: tried - tried0, reached: reached.size - reached0, rounds, turns: turnsRun, ...(stop === 'time bound' || stop === 'wall guard' ? { ms: Math.round(ms), cpuMs: Math.round(c0.spent()) } : {}) } }; // the CPU only when the time stopped the turns: a run it never stopped stays byte-equal
  }
  function proposalsOf(c = null) { return proposing ? { proposals: { tried: proposalsTried, runs: proposalRuns, ...(c?.proposal ? { witness: { hunk: c.proposal.hunk, form: c.proposal.form, change: changeText(c) } } : {}) } } : {}; }
}

// ----- the world search (design/w9l-bounded-and-moves.md): propagate a masked change -----
// After the draws (and the input search) agree, an input that INFECTS (the values of the changed lines differ between the
// sides) had its difference masked by what the world answered after it: a handle where the code calls a function, a
// value where it reads a member, a cached entry where it builds one, a seeded fault. The search re-runs such an input
// with the world's varied answers (fake.mjs Environment.answer, the same menu; faultDraw) set one path at a time, the
// same on both sides. A move is kept when the run stays infected and goes further: more statements ran (every loaded
// file's statement marks), or as many and more of the world answered (a call reached, then its fault). A divergence
// counts only after the replay. With no infected input left, one leaf change to a literal of a changed condition (the
// input search's tier 0) is tried on each draw in turn (at most half the budget), and an input it infects is climbed next. Every climb has at most `perStart` tries; the search, maxInputs and maxMs.
// starts: [{ recipe, answered, ran, threw, infected, at }] the draws that ran on both sides, in order; run(recipe, world)
// mounts both sides on the recipe's input with the world recipe set and returns the same fields and a status;
// changes(recipe) lists the leaf changes of the recipe's input (changesOf). Deterministic: the order is the draws', the
// moves the runs'.
// The moves of a world. A run that threw stopped at its frontier: the answers latest first (what stopped it). A run that
// returned passed every guard: first the answers consumed after the infected value, nearest first (the guard that
// masked the difference), then the ones before it, latest first. A path a kept move set stays as it set it, and a move
// that took no run further is not tried again in that climb.
// The answers a move sets: the three a guard tells apart (a handle, absent, null), absent first where the answer is no
// handle (a cache or a lazy field read as missing builds its entry), a plain value first where it is one
const ALTERNATIVES = { fake: ['undefined', 'null'], undefined: ['fake', 'null'], null: ['undefined', 'fake'], fault: ['ok'] }; // fault: a call the seeded draw made throw (fake.mjs faultDraw), taken back; an answer that carries `alts` (lane w9eo: a call in a try whose catch holds a change, `ok` -> `fault`) is moved to those
// A move a climb kept is tried first on every later climb whose run consumed that path (the code is the same for every start)
// A guided move (design/w9ac-compare-literals.md): an answer read through a member (or a call) that a function the run
// entered compares against a literal (`d === undefined`, `xs.length === 0`, `case 'a':`; exec/compared.mjs) set to that
// literal; these come after the kept moves and before the order's others, in the order's own order (LEAN_BREAK=
// w9ac-compare-literals: none). A guided move takes the branch a guard names, so the run it gives is kept while it
// stays infected even when it goes no further: what the branch meets next (a seeded fault, an absent member) is for the
// next moves to take back, and its path, once set, is moved no more
const worldMoves = (answered, world, at, rejected, threw, kept = new Map(), guide = null) => {
  const set = new Set(world.map(([p]) => p)), out = [];
  for (const { path: p, kind } of answered) if (!set.has(p) && kept.has(p) && kept.get(p) !== kind && !rejected.has(`${p}=${kept.get(p)}`)) out.push([p, kept.get(p)]);
  const from = threw ? answered.length : Math.max(0, Math.min(at ?? 0, answered.length));
  const order = [...answered.keys()].filter((i) => i >= from).concat([...answered.keys()].filter((i) => i < from).reverse());
  if (guide && guide.size && !broken('w9ac-compare-literals')) for (const i of order) {
    const { path: p, kind } = answered[i];
    if (set.has(p)) continue;
    for (const k of guide.get(pathKey(p)) ?? []) if (k !== kind && !rejected.has(`${p}=${k}`) && kept.get(p) !== k) out.push([p, k, true]);
  }
  for (const i of order) {
    const { path: p, kind, alts } = answered[i];
    if (set.has(p)) continue; // a path a kept move set stays as it set it
    for (const k of alts ?? ALTERNATIVES[kind] ?? ['undefined', 'fake']) if (!rejected.has(`${p}=${k}`) && kept.get(p) !== k) out.push([p, k]);
  }
  return out;
};
export const worldText = (world) => world.map(([p, k]) => `${p} = ${k}`);
// onDiff (design/w9cw-hunk-witnesses.md): a divergence is handed to it; when it returns false (the difference shows at a
// hunk already witnessed, kept as its site by the caller) the search goes on from that run as from an equal one, with
// what it tells (ran, answered, infected, executed). Without it the first divergence ends the search (w9l)
export const CATCH_STARTS = 3; // (lane hs-faults) the draws whose try block of a changed catch ran on both sides, climbed first (searchWorld)
export async function searchWorld({ seed = 1, starts, run, changes, maxInputs, maxMs, perStart = 12, conversions = null, onDiff = null }) {
  const clock = clockBound(maxMs);
  let tried = 0, infectTried = 0, climbed = 0, byChange = 0, reachedChange = 0, passed = 0;
  const taken = async (r, recipe, world) => r.status === 'diff' && (!onDiff || (await onDiff(r, recipe, world)) || (passed++, false));
  // an infected draw whose every differing value is falsy on both sides (run.mjs infectionOf: '' against null) is one a
  // truth test or `x || d` erases: it waits (`deferred`) until the draws a difference survives in, and the leaf changes
  // that infect, are spent; one a change infects that way waits too (LEAN_BREAK=w9ac-falsy-last: the draws' order alone)
  const infected = starts.filter((s) => s.infected), falsyLast = !broken('w9ac-falsy-last');
  const queue = falsyLast ? infected.filter((s) => !s.falsy) : infected, deferred = falsyLast ? infected.filter((s) => s.falsy) : [];
  const byDraws = infected.length, climbs = [], kept = new Map(); // kept: path -> the answer a kept move set, across climbs
  const summary = (stop, extra = {}) => ({ source: 'world', seed, starts: starts.length, infectedByDraws: byDraws, infectedByChange: byChange, tried, climbed, climbs, ...(pastExit ? { pastExit: { climbs: exitAt, reachedChange } } : {}), ...(onDiff ? { passed } : {}), ...(catchStarts.length ? { catchStarts: catchStarts.length, catchTried } : {}), ...(faultTried ? { faultStarts: faultTried } : {}), stop, bound: { inputs: maxInputs, ms: maxMs, ...clock.read(stop === 'time bound' || stop === 'wall guard') }, ...extra });
  const over = () => { if (tried >= maxInputs) return 'input bound'; const o = clock.over(); return o === 'bound' ? 'time bound' : o; };
  // infect: one leaf change to a literal of a changed condition (the input search's tier 0), the m-th change of every
  // draw before the (m+1)-th of any; at most half the budget. The next infected input, or why there is none
  // (lane hs-typed, design/hs-typed-lists.md) the draws that ran the changed code first, in their order, then the others:
  // a change infects only a run that computes the changed values, and the half budget reaches the m-th change of a few
  // draws only (LEAN_BREAK=hs-typed-infect-ran: the draws' order alone)
  const infectOrder = broken('hs-typed-infect-ran') ? starts.map((_, k) => k) : [...starts.keys()].filter((k) => starts[k].executed !== false).concat([...starts.keys()].filter((k) => starts[k].executed === false));
  const lists = new Map();
  const listOf = async (j) => { if (!lists.has(j)) lists.set(j, ((await changes(starts[j].recipe)) ?? []).filter((c) => c.tier === 0)); return lists.get(j); };
  let m = 0, oj = 0;
  const infectNext = async () => {
    for (; ; m++, oj = 0) {
      let any = false;
      for (; oj < starts.length; oj++) {
        const j = infectOrder[oj];
        const l = await listOf(j);
        if (m >= l.length) continue;
        any = true;
        if (infectTried >= Math.ceil(maxInputs / 2)) return { stop: byDraws + byChange ? 'no change left' : 'no input infects' };
        const stop = over(); if (stop) return { stop, over: true };
        const recipe = { from: starts[j].recipe.from, changes: [...starts[j].recipe.changes, l[m]] };
        const r = await run(recipe, []); tried++; infectTried++;
        if (await taken(r, recipe, [])) return { diff: r, recipe };
        if (r.status !== 'skip' && r.infected) { oj++; byChange++; return { start: { recipe, answered: r.answered, ran: r.ran, threw: r.threw, infected: true, at: r.at, guide: r.guide ?? null, ...(r.falsy ? { falsy: true } : {}) } }; }
      }
      if (!any) return worldInfect();
    }
  };
  // infect by the world (lane w9aj): when no leaf change is left, an answer a changed numeric conversion takes
  // (compared.mjs changedConversions) set to each value its family disagrees on, or one a changed ordered comparison holds
  // against a number set to that number (lane w9dh: the boundary where `<` and `<=` part), the draws in order, the answers
  // in the order they were read; within the same half of the budget. LEAN_BREAK=w9aj-world-conversions,
  // w9dh-world-boundaries: none of each
  let wj = 0, wa = 0, wk = 0;
  const worldInfect = async () => {
    const none = { stop: byDraws + byChange ? 'no change left' : 'no input infects' };
    if (!conversions || !conversions.size) return none; // the plan's rows: each mechanism's break empties its own (compared.mjs)
    for (; wj < starts.length; wj++, wa = 0, wk = 0) {
      const st = starts[wj];
      if (st.infected) continue;
      for (; wa < st.answered.length; wa++, wk = 0) {
        const { path: p, kind } = st.answered[wa], ks = conversions.get(pathKey(p)) ?? [];
        for (; wk < ks.length; wk++) {
          if (ks[wk] === kind) continue;
          if (infectTried >= Math.ceil(maxInputs / 2)) return none;
          const stop = over(); if (stop) return { stop, over: true };
          const world = [[p, ks[wk]]], r = await run(st.recipe, world); tried++; infectTried++;
          if (await taken(r, st.recipe, world)) { wk++; return { diff: r, recipe: st.recipe, world }; }
          if (r.status !== 'skip' && r.infected) { wk++; byChange++; return { start: { recipe: st.recipe, world, answered: r.answered, ran: r.ran, threw: r.threw, infected: true, at: r.at, guide: r.guide ?? null, ...(r.falsy ? { falsy: true } : {}) } }; }
        }
      }
    }
    return none;
  };
  // unmask: a deferred draw's leaves that hold a falsy primitive set to a truthy value its type admits, by tier, within
  // the infection's half of the budget; a run whose difference is no longer falsy is climbed
  let unmaskAt = 0;
  const unmaskNext = async () => {
    for (; unmaskAt < deferred.length; unmaskAt++) {
      const d = deferred[unmaskAt];
      d.unmask ??= ((await changes(d.recipe)) ?? []).filter((c) => c.fromFalsy && c.op === 'set' && c.value).sort((a, b) => a.tier - b.tier);
      while (d.unmask.length) {
        if (infectTried >= Math.ceil(maxInputs / 2)) return {};
        const stop = over(); if (stop) return { stop, over: true };
        const recipe = { from: d.recipe.from, changes: [...d.recipe.changes, d.unmask.shift()] };
        const r = await run(recipe, []); tried++; infectTried++;
        if (await taken(r, recipe, [])) return { diff: r, recipe };
        if (r.status !== 'skip' && r.infected && !r.falsy) { byChange++; return { start: { recipe, answered: r.answered, ran: r.ran, threw: r.threw, infected: true, at: r.at, guide: r.guide ?? null } }; }
      }
    }
    return {};
  };
  // past the exit (design/w9bd-early-exit.md, search-past-exit): when no draw ran the changed code (each start's
  // `executed`: a value of the changed lines computed, or with none to compute a changed statement completed), every
  // draw left the unit before the change, and what it left at is the world's answer on its path: a seeded fault, a
  // dead value read on, a member called that was not there. The draws are climbed first, by the same
  // moves as an infected climb (the latest answer first after a throw); a move is kept when the run goes further (more
  // statements ran, or as many and more of the world answered) or when it first runs the change. The draw that ran the
  // most statements stopped nearest the change, so the draws go furthest first. A run that runs the
  // change and infects climbs on as an infected climb does; a difference ends the search as one there does. The climbs
  // share the budget, the infecting changes after them get what is left (LEAN_BREAK=search-past-exit: the infected draws alone)
  const pastExit = !broken('search-past-exit') && starts.length > 0 && starts.every((s) => s.executed === false);
  // the draw that ran the most statements stopped nearest the change: the draws are climbed furthest first, ties in their order
  const exitOrder = pastExit ? starts.map((s, j) => ({ s, j })).sort((a, b) => b.s.ran - a.s.ran || a.j - b.j).map((x) => x.s) : [];
  let exitAt = 0; // the next draw an exit climb starts from
  const exitNext = () => (exitAt < exitOrder.length && !over() ? { ...exitOrder[exitAt++], exit: true } : null);
  // (lane hs-faults, design/hs-faults-world-reach.md) the catch starts: a draw on which both sides ran a try block whose
  // catch clause holds a change (each made a call there, fake.mjs faultDraw `alts`) reached the change's handler but for
  // a throw, and is neither infected (the handler never ran) nor an exit (it ran past the change's place), so no climb
  // started from it, and the climbs of the infected draws (one side left before the try: its difference is another
  // hunk's) spent the budget. Before them, at most CATCH_STARTS such draws, the draws' order, each with the calls both
  // sides made in the try made to fail, one at a time (only those moves): a difference is the search's as any is, a run
  // the fault infects climbs next as an infected input. LEAN_BREAK=hs-faults-catch-starts: none, as before
  const catchStarts = broken('hs-faults-catch-starts') ? [] : starts.filter((s) => !s.infected && s.catchAlts?.length).slice(0, CATCH_STARTS);
  let catchTried = 0, faultTried = 0;
  for (const s of catchStarts) {
    for (const p of s.catchAlts) {
      const stop = over(); if (stop) return summary(stop);
      const world = [...(s.world ?? []), [p, 'fault']];
      const r = await run(s.recipe, world); tried++; catchTried++;
      if (await taken(r, s.recipe, world)) return summary('divergence', { witness: r, recipe: s.recipe, world });
      if (r.status !== 'skip' && r.infected) { queue.unshift({ recipe: s.recipe, world, answered: r.answered, ran: r.ran, threw: r.threw, infected: true, at: r.at, guide: r.guide ?? null, ...(r.falsy ? { falsy: true } : {}) }); break; }
    }
  }
  // (lane hs-reach-state, design/hs-reach-state.md) the fault starts: a start whose run left the unit at a seeded fault
  // (fake.mjs faultDraw: one call in twelve, lean's own draw, the same on both sides) stopped at nothing the program
  // does, and the move that takes it back is the first its climb would try (worldMoves: a throw's latest answer
  // first). But the climbs go one start at a time, perStart tries each, and the starts before it spent the budget on
  // moves of answers that stopped nothing (gemini#27570~h2: the 23rd climb's first move was the witness). Before the
  // climbs, every start that threw at a seeded fault, the infected ones in the queue's order and then the exits in
  // theirs, is run once with that fault taken back: a difference is the search's, and a run that went further is the
  // start its climb begins from (a next fault it meets is its climb's first move). One try a start, within the search's
  // budget. LEAN_BREAK=hs-reach-state-fault-starts: none
  if (!broken('hs-reach-state-fault-starts')) for (const s of [...queue, ...exitOrder]) {
    const last = s.answered.at(-1);
    if (!s.threw || last?.kind !== 'fault' || (s.world ?? []).some(([p]) => p === last.path)) continue;
    const stop = over(); if (stop) return summary(stop);
    const world = [...(s.world ?? []), [last.path, 'ok']];
    const r = await run(s.recipe, world); tried++; faultTried++;
    if (await taken(r, s.recipe, world)) return summary('divergence', { witness: r, recipe: s.recipe, world });
    if (r.status === 'skip' || !(r.ran > s.ran || (r.ran === s.ran && r.answered.length > s.answered.length))) continue;
    Object.assign(s, { world, answered: r.answered, ran: r.ran, threw: r.threw, at: r.at, guide: r.guide ?? null });
    if (!s.infected && r.infected) queue.push({ recipe: s.recipe, world, answered: r.answered, ran: r.ran, threw: r.threw, infected: true, at: r.at, guide: r.guide ?? null, ...(r.falsy ? { falsy: true } : {}) }); // an exit the take-back ran into the change: an infected start too
  }
  for (;;) { // propagate: climb the world from each infected input, the draws' first, then the ones a change infects
    let s = queue.shift() ?? exitNext();
    if (!s && falsyLast && deferred.length) {
      const next = await unmaskNext();
      if (next.diff) return summary('divergence', { witness: next.diff, recipe: next.recipe, world: [] });
      if (next.over) return summary(next.stop);
      s = next.start;
    }
    if (!s) {
      const next = await infectNext();
      if (next.diff) return summary('divergence', { witness: next.diff, recipe: next.recipe, world: next.world ?? [] });
      if (next.start && falsyLast && next.start.falsy) { deferred.push(next.start); continue; }
      if (next.start) s = next.start;
      else if (deferred.length && !next.over) s = deferred.shift();
      else return summary(next.stop);
    }
    let world = s.world ?? [], cur = s.answered, ran = s.ran, at = s.at, threw = s.threw, guide = s.guide ?? null, here = 0;
    let exit = !!s.exit, executed = !!s.executed; // an exit climb (pastExit) until a run infects; whether a run of it ran the change
    const seen = new Set(), rejected = new Set(), climb = { ...recipeText(s.recipe), world: worldText(world), ran, ...(exit ? { exit: true } : {}) };
    climbs.push(climb);
    for (let moved = true; moved && here < perStart;) {
      moved = false;
      for (const [p, k, byGuide] of worldMoves(cur, world, at, rejected, threw || exit, kept, guide)) { // an exit climb's leaf is what the run read last before it left, by a throw or a return: the latest answer first
        const stop = over(); if (stop) return summary(stop);
        if (here >= perStart) break;
        const next = [...world, [p, k]], key = JSON.stringify(next);
        if (seen.has(key)) continue; seen.add(key);
        const r = await run(s.recipe, next); tried++; here++;
        if (await taken(r, s.recipe, next)) return summary('divergence', { witness: r, recipe: s.recipe, world: next });
        const further = r.ran > ran || (r.ran === ran && r.answered.length > cur.length); // more statements ran, or as many and more of the world answered (a call reached, then its fault)
        const keep = r.status !== 'skip' && (exit && !r.infected ? further || (r.executed && !executed) : r.infected && (byGuide || further));
        if (!keep) { rejected.add(`${p}=${k}`); continue; }
        if (!kept.has(p)) kept.set(p, k);
        if (r.executed && !executed) { executed = true; reachedChange++; climb.executed = true; }
        if (exit && r.infected) { exit = false; climb.infected = true; } // the change ran and its values differ: an infected climb from here
        world = next; cur = r.answered; ran = r.ran; at = r.at; threw = r.threw; guide = r.guide ?? null; climbed++; moved = true; climb.world = worldText(world); climb.ran = ran; break;
      }
    }
  }
}
