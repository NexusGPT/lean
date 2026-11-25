// The element-tree patch of a front-end WITNESS: the edit that turns the parent's rendered tree into the candidate's,
// so a reviewer reads what changed on the page instead of two serialised trees.
//
//   patch(parentTree, candidateTree) -> ops[]   (ops.reason holds why, when either side is not an element tree)
//
// The trees are the ones lane B observes (exec/run.mjs): an element is {$el, props, children} with `rendered` under
// --deep; children are text strings, elements and fakes; a root may be an array. A tree may be raw (sequence and
// finite observations, function props as functions or 'fn') or already rendered (the one-render observation, function
// props as {$fn} or an observed {$handler}). Children at one level are matched by their `key` prop when every child on
// both sides carries a distinct key, else by position. The ops, exactly five kinds:
//   insert     a node present in the candidate only (path in the candidate's tree)
//   remove     a node present in the parent only (the ancestors' path in the candidate's tree, the last index the parent's)
//   text       a text child whose string differs
//   attribute  a prop whose rendered value differs; a function prop is compared as 'fn', as the sequence observation does
//   move       a keyed child whose place among the kept keys changed (the kept keys outside a longest run in order)
// A changed tag at one position is a remove and an insert. A path is the child-index path from the root in the labels
// the handlers carry (exec/run.mjs treeHandlers): `[i]` under an array or a fragment, `div[i]` under a div, `C[i]` under
// a component; '' is the root itself. Values are printed with render (exec/fake.mjs), so a fake prints as its path; an
// op's node is printed with renderTree, whose depth bound restarts at every element, so a deep subtree keeps its
// elements and their children lists (render alone cuts a deep element's children to one {$deep} object).
// `children` is read one way by every reader (kidsOf): nothing is no child, an array is the children, anything else (one
// element, one text, a rendered value cut by a depth bound) is one child.
import { render, renderTree } from './exec/fake.mjs';
import { broken } from './break.mjs';

// an op's node rendered to its last element: render's depth bound restarts at every element, as in the observed trees
// (exec/fake.mjs renderTree, the one definition lane B's outcome uses too); a value inside a prop keeps the bound

const KINDS = ['insert', 'remove', 'text', 'attribute', 'move'];
const MAX_DEPTH = 64, MAX_OPS = 500; // the walk is total: past the depth a differing subtree is one remove and one insert; past the op budget the list is cut and says so

const isFake = (v) => (typeof v === 'object' || typeof v === 'function') && v !== null && v.__isFake === true;
const isNode = (v) => !!v && typeof v === 'object' && !isFake(v) && !Array.isArray(v) && Object.hasOwn(v, '$el');
const isNothing = (v) => v === null || v === undefined || typeof v === 'boolean' || (!!v && typeof v === 'object' && !isFake(v) && v.$undefined === true && Object.keys(v).length === 1); // React renders nothing for these
const isText = (v) => typeof v === 'string' || typeof v === 'number';
export const kidsOf = (v) => (v === null || v === undefined ? [] : Array.isArray(v) ? v : [v]);
const json = (v) => JSON.stringify(render(v));
const treeJson = (v) => JSON.stringify(renderTree(v)); // a tree compared to its last element, never equal because both sides were cut at one depth
// a function prop is compared as 'fn': a raw function, a rendered {$fn}, an observed {$handler}
const isFnValue = (v) => (typeof v === 'function' && !isFake(v)) || (!!v && typeof v === 'object' && !isFake(v) && (Object.hasOwn(v, '$fn') || Object.hasOwn(v, '$handler')));
const propValue = (v) => (isFnValue(v) ? 'fn' : render(v));
const tagOf = (n) => json(n.$el);
const segTag = (n) => (n && typeof n.$el === 'string' ? n.$el : 'C'); // treeHandlers' label of a child: the containing element's tag, 'C' for a component
const join = (prefix, seg) => (prefix ? `${prefix}/${seg}` : seg);

function keysOf(list) { // the keys of one level, or null when the level is not fully and distinctly keyed
  const out = [];
  for (const c of list) { if (!isNode(c) || !c.props || c.props.key === undefined || c.props.key === null) return null; out.push(json(c.props.key)); }
  return new Set(out).size === out.length ? out : null;
}

// the longest increasing run of a sequence of numbers: its members keep their relative order, every other kept key moved
function longestRun(seq) {
  const n = seq.length, len = new Array(n).fill(1), prev = new Array(n).fill(-1);
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (seq[j] < seq[i] && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; }
  let best = -1; for (let i = 0; i < n; i++) if (best < 0 || len[i] > len[best]) best = i;
  const keep = new Set(); for (let i = best; i >= 0; i = prev[i]) keep.add(i);
  return keep;
}

function diffChildren(A, B, prefix, seg, st, depth) {
  const ka = keysOf(A), kb = keysOf(B);
  if (ka && kb && A.length && B.length) { // keyed: React's reconciliation identity
    const ia = new Map(ka.map((k, i) => [k, i])), ib = new Map(kb.map((k, j) => [k, j]));
    ka.forEach((k, i) => { if (!ib.has(k)) emit(st, { kind: 'remove', path: join(prefix, seg(i)), key: render(A[i].props.key), before: renderTree(A[i]), after: null }); });
    const kept = kb.map((k, j) => [k, j]).filter(([k]) => ia.has(k));
    const inOrder = longestRun(kept.map(([k]) => ia.get(k)));
    let m = 0;
    kb.forEach((k, j) => {
      const p = join(prefix, seg(j));
      if (!ia.has(k)) { emit(st, { kind: 'insert', path: p, key: render(B[j].props.key), before: null, after: renderTree(B[j]) }); return; }
      const i = ia.get(k);
      if (!inOrder.has(m)) emit(st, { kind: 'move', path: p, key: render(B[j].props.key), before: i, after: j });
      m++;
      diffNode(A[i], B[j], p, st, depth + 1);
    });
    return;
  }
  for (let i = 0; i < Math.max(A.length, B.length); i++) { // by position
    const p = join(prefix, seg(i));
    if (i >= B.length) emit(st, { kind: 'remove', path: p, before: renderTree(A[i]), after: null });
    else if (i >= A.length) emit(st, { kind: 'insert', path: p, before: null, after: renderTree(B[i]) });
    else diffNode(A[i], B[i], p, st, depth + 1);
  }
}

function diffNode(a, b, path, st, depth) {
  if (st.cut) return;
  if (isText(a) && isText(b)) { if (String(a) !== String(b)) emit(st, { kind: 'text', path, before: String(a), after: String(b) }); return; }
  if (isNode(a) && isNode(b) && tagOf(a) === tagOf(b) && depth < MAX_DEPTH) {
    const pa = a.props ?? {}, pb = b.props ?? {};
    for (const name of [...new Set([...Object.keys(pa), ...Object.keys(pb)])].sort()) {
      const x = Object.hasOwn(pa, name) ? propValue(pa[name]) : render(undefined), y = Object.hasOwn(pb, name) ? propValue(pb[name]) : render(undefined);
      if (JSON.stringify(x) !== JSON.stringify(y)) emit(st, { kind: 'attribute', path, name, before: x, after: y });
    }
    diffChildren(kidsOf(a.children), kidsOf(b.children), path, (i) => `${segTag(b)}[${i}]`, st, depth);
    if (Object.hasOwn(a, 'rendered') || Object.hasOwn(b, 'rendered')) diffRoot(a.rendered, b.rendered, join(path, 'rendered'), st, depth + 1); // --deep: the child component's own tree
    return;
  }
  if (treeJson(eraseFns(a)) === treeJson(eraseFns(b))) return; // the same fake, the same value
  emit(st, { kind: 'remove', path, before: renderTree(a), after: null });
  emit(st, { kind: 'insert', path, before: null, after: renderTree(b) });
}

function diffRoot(a, b, path, st, depth) {
  if (Array.isArray(a) || Array.isArray(b) || isNothing(a) || isNothing(b)) diffChildren(toList(a), toList(b), path, (i) => `[${i}]`, st, depth);
  else diffNode(a, b, path, st, depth);
}
const toList = (v) => (Array.isArray(v) ? v : isNothing(v) ? [] : [v]);
const eraseFns = (v) => (Array.isArray(v) ? v.map(eraseFns) : isNode(v) ? { ...v, props: Object.fromEntries(Object.entries(v.props ?? {}).map(([k, x]) => [k, isFnValue(x) ? 'fn' : x])), children: kidsOf(v.children).map(eraseFns), ...(Object.hasOwn(v, 'rendered') ? { rendered: eraseFns(v.rendered) } : {}) } : v);
function emit(st, op) { if (st.cut) return; if (st.ops.length >= MAX_OPS) { st.cut = true; return; } st.ops.push(op); }

// a tree lane B can render: an element, an array, or (beside one) text or nothing
const treeish = (v) => isNode(v) || Array.isArray(v);
const rootish = (v) => treeish(v) || isNothing(v) || isText(v);

export function patch(parentTree, candidateTree) {
  const none = (reason) => Object.assign([], { reason });
  try {
    if (!rootish(parentTree)) return none('the parent did not render an element tree');
    if (!rootish(candidateTree)) return none('the candidate did not render an element tree');
    if (!treeish(parentTree) && !treeish(candidateTree)) return none('neither side rendered an element tree');
    const st = { ops: [], cut: false };
    diffRoot(parentTree, candidateTree, '', st, 0);
    if (st.cut) st.ops.cut = `more than ${MAX_OPS} ops; the list is cut`;
    return st.ops;
  } catch (e) { return none(`the trees could not be compared: ${String(e && e.message).slice(0, 120)}`); } // total: a value the walk does not know is a reason, never a throw
}

// one line: the count per kind, in the fixed order
export function summarize(ops) {
  const parts = KINDS.map((k) => [k, ops.filter((o) => o.kind === k).length]).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`);
  return parts.join(', ') + (ops.cut ? ` (${ops.cut})` : '');
}

const FIELD = { trace: 'the trace', pending: 'the pending work', heap: 'the object graph', receiver: 'the receiver', clock: 'the clock', threw: 'the thrown value', outcome: 'the outcome' };
// the tree an observation carries: a sequence or finite step ({tree}), a one-render call ({outcome: {returned}}), or a tree itself
function treeOf(x, side) {
  if (x === null || x === undefined) return { why: `the ${side} has no observation at this step` };
  if (treeish(x)) return { tree: x };
  if (typeof x !== 'object') return { why: `the ${side} did not render an element tree` };
  if (Object.hasOwn(x, 'tree')) return { tree: x.tree };
  if (x.outcome && Object.hasOwn(x.outcome, 'returned')) return { tree: x.outcome.returned };
  if (x.outcome && Object.hasOwn(x.outcome, 'threw')) return { why: `the ${side} threw` };
  if (Object.hasOwn(x, 'threw')) return { why: `the ${side} threw` };
  if (x.missing) return { why: `the ${side} has no handler ${x.command}` };
  if (x.harness) return { why: `the ${side} stopped: ${x.harness}` };
  if (x.command === 'unmount') return { why: 'no tree at the unmount step' };
  return { why: `the ${side} did not render an element tree` };
}

// the fields a witness gains: the patch and its one-line summary. An empty patch always says why, so it never reads as
// equality: no tree difference and which other part of the observation differs, or why there is no tree to compare.
export function witnessPatch(parentObs, candidateObs, otherwise = null) {
  try { return witnessPatchOf(parentObs, candidateObs, otherwise); } catch (e) { return { patch: [], patchSummary: `no patch: the observations could not be compared: ${String(e && e.message).slice(0, 120)}` }; } // total: a witness is never lost to its patch
}
function witnessPatchOf(parentObs, candidateObs, otherwise) {
  const p = treeOf(parentObs, 'parent'), c = treeOf(candidateObs, 'candidate');
  if (p.why || c.why) return { patch: [], patchSummary: `no patch: ${p.why ?? c.why}` };
  const ops = patch(p.tree, c.tree);
  if (ops.reason) return { patch: [], patchSummary: `no patch: ${ops.reason}` };
  if (ops.length) return { patch: ops, patchSummary: summarize(ops) };
  if (treeJson(p.tree) !== treeJson(c.tree)) return { patch: [], patchSummary: "no element difference; a handler's observed result differs" };
  const other = parentObs && candidateObs && typeof parentObs === 'object' && typeof candidateObs === 'object' && !Array.isArray(parentObs) && !treeish(parentObs)
    ? Object.keys(FIELD).filter((k) => k !== 'outcome' && (Object.hasOwn(parentObs, k) || Object.hasOwn(candidateObs, k)) && json(parentObs[k]) !== json(candidateObs[k])) : [];
  if (other.length) return { patch: [], patchSummary: `no tree difference; ${other.map((k) => FIELD[k]).join(' and ')} ${other.length > 1 ? 'differ' : 'differs'}` };
  return { patch: [], patchSummary: `no tree difference; ${otherwise ?? 'the difference is outside the tree'}` };
}

// one op on one line, path first. Total, the same contract as witnessPatch: a value the line printer cannot print (a
// bigint, a cycle, a getter that throws) is printed as its rendered JSON with a note, so a verdict's report never kills
// a run. The walk stops once the line is past its room, so a large subtree costs its first `room` characters.
const ellipsis = (s, room) => (s.length > room ? s.slice(0, room - 3) + '...' : s);
const short = (v, room = 100) => {
  try { return ellipsis(shortNode(v, { left: room + 1 }), room); }
  catch (e) {
    let s; try { s = JSON.stringify(render(v)) ?? String(v); } catch { s = Object.prototype.toString.call(v); }
    return `${ellipsis(s, room)} (not printed as a tree: ${String(e && e.message).slice(0, 60)})`;
  }
};
function shortNode(v, budget) {
  const spend = (s) => { budget.left -= s.length; return s; };
  if (budget.left <= 0) return '';
  if (typeof v === 'string') return spend(JSON.stringify(v));
  if (isNode(v)) {
    const tag = typeof v.$el === 'string' ? (v.$el || 'fragment') : v.$el && v.$el.$component ? v.$el.$component : v.$el && v.$el.$fake ? v.$el.$fake : JSON.stringify(v.$el);
    const attrs = Object.entries(v.props ?? {}).map(([k, x]) => `${k}=${isFnValue(x) ? 'fn' : JSON.stringify(x)}`).join(' ');
    const open = spend(`<${tag}${attrs ? ' ' + attrs : ''}>`);
    const kids = []; for (const c of kidsOf(v.children)) { if (budget.left <= 0) break; kids.push(shortNode(c, budget)); }
    return `${open}${kids.join(' ')}</${tag}>`;
  }
  if (v && typeof v === 'object' && Object.hasOwn(v, '$fake')) return spend(String(v.$fake));
  return spend(JSON.stringify(v));
}
export function formatOp(op) {
  try { return formatOpOf(op); } catch (e) { return `${(op && op.path) || '(root)'} ${op && op.kind} (not printed: ${String(e && e.message).slice(0, 60)})`; }
}
function formatOpOf(op) {
  const at = op.path || '(root)';
  if (op.kind === 'insert') return `${at} insert ${short(op.after)}`;
  if (op.kind === 'remove') return `${at} remove ${short(op.before)}`;
  if (op.kind === 'text') return `${at} text ${short(op.before, 60)} to ${short(op.after, 60)}`;
  if (op.kind === 'attribute') return `${at} attribute ${op.name}: ${short(op.before, 60)} to ${short(op.after, 60)}`;
  if (op.kind === 'move') return `${at} move key ${short(op.key, 40)} from index ${op.before} to index ${op.after}`;
  return `${at} ${op.kind}`;
}

// A function's parameters as a caller that leaves trailing arguments out meets them (design/w9af-omitted-args.md): per
// parameter its name, whether a caller may leave it out (a default value, `?`, a bracketed JSDoc @param, a body that
// tests it against undefined or null (`===`, `==`, `typeof`, `??`) or reads `arguments`, or a call in the file by the function's name that passes fewer
// arguments), and the first statement of the body that reads it (in source order,
// the innermost statement around the read): the line a difference an omitted argument makes is reported at. A rest or
// destructured parameter is never left out alone (`name` null)
// per source file, once: each called name (`f(...)`, `x.f(...)`) with the fewest arguments a call of it passes (a call
// with a spread argument says nothing)
const fewest = new WeakMap();
function fewestArguments(ts, sf) {
  if (fewest.has(sf)) return fewest.get(sf);
  const out = new Map();
  const walk = (n) => { if (ts.isCallExpression(n) && !n.arguments.some(ts.isSpreadElement)) { const c = n.expression, k = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : null; if (k !== null) out.set(k, Math.min(out.get(k) ?? Infinity, n.arguments.length)); } ts.forEachChild(n, walk); };
  walk(sf); fewest.set(sf, out); return out;
}
export function parameterReads(ts, fn, sf, siteValue) {
  const usesArguments = (() => { let hit = false; const walk = (n) => { if (hit) return; if (ts.isIdentifier(n) && n.text === 'arguments') { hit = true; return; } if (ts.isFunctionLike(n) && !ts.isArrowFunction(n) && n !== fn) return; ts.forEachChild(n, walk); }; if (fn.body) walk(fn.body); return hit; })();
  const isRead = (id) => { const p = id.parent; if (!p) return false; if ((ts.isPropertyAccessExpression(p) && p.name === id) || (ts.isPropertyAssignment(p) && p.name === id) || (ts.isVariableDeclaration(p) && p.name === id) || (ts.isParameter(p) && p.name === id) || (ts.isBindingElement(p) && p.name === id) || ts.isTypeReferenceNode(p) || ts.isQualifiedName(p)) return false; return true; };
  const undefinedTest = (id) => { const p = id.parent; if (ts.isTypeOfExpression(p)) return true; if (ts.isBinaryExpression(p) && p.left === id && p.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) return true; if (!ts.isBinaryExpression(p) || ![ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(p.operatorToken.kind)) return false; const o = p.left === id ? p.right : p.left; return (ts.isIdentifier(o) && o.text === 'undefined') || ts.isVoidExpression(o) || o.kind === ts.SyntaxKind.NullKeyword; };
  const fnName = fn.name && ts.isIdentifier(fn.name) ? fn.name.text : fn.parent && (ts.isVariableDeclaration(fn.parent) || ts.isPropertyAssignment(fn.parent)) && ts.isIdentifier(fn.parent.name) ? fn.parent.name.text : null;
  const passed = fnName ? fewestArguments(ts, sf).get(fnName) ?? Infinity : Infinity; // the fewest arguments a call of the function's name in the file passes
  const statementOf = (n) => { let s = n; while (s.parent && s.parent !== fn.body && !(ts.isStatement(s) && (ts.isBlock(s.parent) || ts.isCaseClause(s.parent) || ts.isDefaultClause(s.parent) || ts.isSourceFile(s.parent)))) s = s.parent; return s; };
  return fn.parameters.map((p, index) => {
    if (!ts.isIdentifier(p.name) || p.dotDotDotToken) return { name: null, optional: false, read: null };
    const name = p.name.text; let first = null, tested = false;
    const walk = (n) => { if (ts.isIdentifier(n) && n.text === name && isRead(n)) { if (!first) first = n; if (undefinedTest(n)) tested = true; } ts.forEachChild(n, walk); };
    if (fn.body) walk(fn.body);
    const jsdoc = (() => { try { return ts.getJSDocParameterTags(p).some((t) => t.isBracketed); } catch { return false; } })();
    const optional = !!p.initializer || !!p.questionToken || jsdoc || tested || usesArguments || index >= passed;
    const read = first ? (ts.isBlock(fn.body) ? siteValue(statementOf(first)) : siteValue(fn.body)) : null;
    return { name, optional, ...(p.initializer ? { initializer: p.initializer.getText(sf).slice(0, 80) } : {}), read };
  });
}

// Each function keeps its own statement frame. The sandbox reads the active frame.
// Sites are metadata. They never enter an observation or a function identity.
// (lane hs-load-rest, design/hs-load-rest.md rule J) a function body that declares two functions of one name: legal at
// function level (the last one is the binding, both hoisted), a SyntaxError once statementMarks wraps the body in
// `try { }` under strict mode (block-level declarations of one name). Such a body's function declarations stand before
// the `try`, where the language hoists them anyway; `declarationsFirst` reorders the unmarked emit the same way, so
// the two emits list their functions in one order (exec/run.mjs pairs them by place). LEAN_BREAK=hs-duplicate-declarations
export const twiceDeclared = (ts, statements) => { if (broken('hs-duplicate-declarations')) return false; const seen = new Set(); for (const st of statements) if (ts.isFunctionDeclaration(st) && st.body && st.name) { if (seen.has(st.name.text)) return true; seen.add(st.name.text); } return false; };
const declaredFirst = (ts, statements) => { const lead = []; let i = 0; while (i < statements.length && ts.isExpressionStatement(statements[i]) && ts.isStringLiteral(statements[i].expression)) lead.push(statements[i++]); const rest = statements.slice(i); return [...lead, ...rest.filter((st) => ts.isFunctionDeclaration(st)), ...rest.filter((st) => !ts.isFunctionDeclaration(st))]; };
export const declarationsFirst = (ts) => (context) => {
  const f = context.factory;
  const visit = (node) => {
    const n = ts.visitEachChild(node, visit, context);
    if (ts.isFunctionLike(n) && n.body && ts.isBlock(n.body) && twiceDeclared(ts, n.body.statements)) return ts.visitEachChild(n, (c) => (c === n.body ? f.updateBlock(n.body, declaredFirst(ts, n.body.statements)) : c), context);
    return n;
  };
  return (sf) => ts.visitNode(sf, visit);
};
export function statementMarks(ts, file, sites, stateName = '__lean_site', callbackBodies = false) {
  return (context) => {
    const f = context.factory;
    const state = () => f.createIdentifier(stateName);
    const prop = (o, k) => f.createPropertyAccessExpression(o, k);
    const assign = (a, b) => f.createBinaryExpression(a, ts.SyntaxKind.EqualsToken, b);
    const stmt = (e) => f.createExpressionStatement(e);
    const nil = () => f.createNull();
    const table = f.createUniqueName('__lean_sites');
    let sf, frame = null;
    const siteValue = (node, end = false) => {
      const pos = end ? node.end - 1 : node.getStart(sf);
      const value = { file, start: sf.getLineAndCharacterOfPosition(pos).line + 1, end: sf.getLineAndCharacterOfPosition(node.end - 1).line + 1 };
      Object.defineProperty(value, 'text', { value: sf.text.slice(pos, node.end).slice(0, 200) });
      return value;
    };
    const site = (node, end = false) => {
      const i = sites.length; sites.push(siteValue(node, end));
      return f.createElementAccessExpression(table, i);
    };
    const mark = (at) => [
      stmt(assign(prop(state(), 'current'), frame)),
      stmt(assign(prop(frame, 'site'), at)),
    ];
    // the rewritten return and await keep their source node as original (metadata only), so a later transform keyed on
    // original nodes (exec/search.mjs branchMarks) still meets them
    const returnAt = (expression, at, node) => ts.setOriginalNode(f.createReturnStatement(f.createParenthesizedExpression(f.createCommaListExpression([
      assign(prop(frame, 'value'), expression ?? f.createVoidZero()),
      assign(prop(frame, 'returned'), at),
      prop(frame, 'value'),
    ]))), node);
    const capture = (error) => f.createIfStatement(f.createBinaryExpression(f.createPrefixUnaryExpression(ts.SyntaxKind.ExclamationToken, prop(state(), 'fault')), ts.SyntaxKind.BarBarToken, f.createBinaryExpression(prop(prop(state(), 'fault'), 'value'), ts.SyntaxKind.ExclamationEqualsEqualsToken, error)),
      stmt(assign(prop(state(), 'fault'), f.createObjectLiteralExpression([f.createPropertyAssignment('value', error), f.createPropertyAssignment('site', prop(frame, 'site'))]))));
    const declaration = (name, value) => f.createVariableStatement(undefined, f.createVariableDeclarationList([f.createVariableDeclaration(name, undefined, undefined, value)], ts.NodeFlags.Const));
    const visit = (node) => {
      if (ts.isFunctionLike(node) && node.body) {
        const outer = frame;
        frame = f.createUniqueName('__lean_frame');
        const own = frame, saved = f.createUniqueName('__lean_saved'), error = f.createUniqueName('__lean_error');
        const body = node.body, end = site(body, ts.isBlock(body)), endAt = sites.length - 1;
        if (callbackBodies) Object.defineProperty(sites[endAt], 'span', { value: { file, start: body.getStart(sf), end: body.end } });
        Object.defineProperty(sites[endAt], 'params', { value: parameterReads(ts, node, sf, siteValue) }); // which trailing parameters a caller may leave out, and where each is first read (exec/run.mjs omittedForms)
        const start = [
          declaration(saved, prop(state(), 'current')),
          declaration(own, f.createObjectLiteralExpression([f.createPropertyAssignment('site', end), f.createPropertyAssignment('body', f.createElementAccessExpression(table, endAt)), f.createPropertyAssignment('savedFault', prop(state(), 'fault'))])),
        ];
        let statements;
        if (ts.isBlock(body)) statements = body.statements.flatMap(instrument);
        else statements = [...mark(site(body)), returnAt(ts.visitNode(body, visit), site(body))];
        const fault = prop(state(), 'fault');
        const caught = f.createCatchClause(f.createVariableDeclaration(error), f.createBlock([
          capture(error),
          stmt(assign(prop(own, 'failed'), f.createTrue())),
          f.createThrowStatement(error),
        ], true));
        const finish = f.createBlock([
          stmt(assign(prop(state(), 'completed'), f.createConditionalExpression(prop(own, 'failed'), undefined, prop(fault, 'site'), undefined, f.createBinaryExpression(prop(own, 'returned'), ts.SyntaxKind.QuestionQuestionToken, prop(own, 'site'))))),
          stmt(assign(fault, f.createConditionalExpression(prop(own, 'failed'), undefined, fault, undefined, prop(own, 'savedFault')))),
          stmt(assign(prop(state(), 'current'), saved)),
          stmt(assign(prop(state(), 'exited'), own)),
        ], true);
        const hoisted = ts.isBlock(body) && twiceDeclared(ts, body.statements) ? statements.filter((st) => ts.isFunctionDeclaration(st)) : []; // (rule J) declared before the try, as the language hoists them
        const wrapped = f.createBlock([...start, ...hoisted, f.createTryStatement(f.createBlock([...statements.filter((st) => !hoisted.includes(st)), ...mark(end), stmt(assign(prop(own, 'returned'), nil()))], true), caught, finish)], true);
        // Visit parameters and names too. Their nested functions have their own frames.
        const updated = ts.visitEachChild(node, (child) => child === body ? wrapped : ts.visitNode(child, visit), context);
        frame = outer;
        return updated;
      }
      if (frame && ts.isReturnStatement(node)) return returnAt(ts.visitNode(node.expression, visit), site(node), node);
      if (frame && ts.isCatchClause(node)) {
        const block = ts.visitNode(node.block, visit);
        return f.updateCatchClause(node, node.variableDeclaration, f.updateBlock(block, [stmt(assign(prop(state(), 'fault'), nil())), ...block.statements]));
      }
      if (frame && ts.isTryStatement(node)) {
        const updated = ts.visitEachChild(node, visit, context);
        const error = f.createUniqueName('__lean_error');
        const caught = f.createCatchClause(f.createVariableDeclaration(error), f.createBlock([capture(error), f.createThrowStatement(error)], true));
        return f.updateTryStatement(updated, f.createBlock([f.createTryStatement(updated.tryBlock, caught, undefined)], true), updated.catchClause, updated.finallyBlock);
      }
      if (frame && ts.isAwaitExpression(node)) {
        return ts.setOriginalNode(f.createParenthesizedExpression(f.createCommaListExpression([
          assign(prop(frame, 'value'), f.updateAwaitExpression(node, ts.visitNode(node.expression, visit))),
          assign(prop(state(), 'current'), frame),
          prop(frame, 'value'),
        ])), node);
      }
      if (frame && ts.isBlock(node)) return f.updateBlock(node, node.statements.flatMap(instrument));
      if (frame && ts.isCaseClause(node)) return f.updateCaseClause(node, ts.visitNode(node.expression, visit), node.statements.flatMap(instrument));
      if (frame && ts.isDefaultClause(node)) return f.updateDefaultClause(node, node.statements.flatMap(instrument));
      // A single branch body needs a block so its marker follows the branch.
      return ts.visitEachChild(node, (child) => frame && !ts.isLabeledStatement(node) && ts.isStatement(child) && !ts.isBlock(child) && !ts.isFunctionDeclaration(child)
        ? f.createBlock(instrument(child), true) : ts.visitNode(child, visit), context);
    };
    const instrument = (node) => {
      if (ts.isFunctionDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return [ts.visitNode(node, visit)];
      // Keep directive prologues intact.
      if (ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression)) return [node];
      return [...mark(site(node)), ts.visitNode(node, visit)];
    };
    return (source) => {
      sf = source;
      const out = ts.visitNode(source, visit);
      return f.updateSourceFile(out, [declaration(table, f.createElementAccessExpression(prop(state(), 'files'), f.createStringLiteral(file))), ...out.statements]);
    };
  };
}
