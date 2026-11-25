// Diagnostic facts from the same parsed source, statement probes and side observations as the behaviour record.
import { ts, unitNamed } from '../common.mjs';
export const TARGET_LIMIT = 256;
const saved = new WeakMap();
export function rememberTargets(record, sf, statements, branches) {
  saved.set(record, { unit:record.unit, sf, statements, branches, searchHits: new Map(), calls: new Set(), searches: 0, throws: 0, firstThrow: null });
}
export const throwClass = e => typeof e === 'object' && e !== null ? String(e.$error ?? 'object').slice(0, 120) : typeof e;
export function collectCallNames(calls, observation) {
  // Only call identifiers, never the answer, its arguments, or a thrown message.
  for (const e of observation.trace ?? []) if (e.op === 'call' && typeof e.path === 'string' && e.path.length <= 120 && calls.size < TARGET_LIMIT) calls.add(e.path);
}
export function noteTargetObservation(record, env, observation, search) {
  const facts = saved.get(record);
  if (!facts) return;
  collectCallNames(facts.calls, observation);
  if (!search) return;
  facts.searches++;
  if (Object.hasOwn(observation.outcome ?? {}, 'threw')) {
    facts.throws++; facts.firstThrow ??= throwClass(observation.outcome.threw);
  }
  for (const key of env?.siteState?.hits ?? []) facts.searchHits.set(key, (facts.searchHits.get(key) ?? 0) + 1);
}

function indexSyntax(facts) {
  const {sf} = facts;
  const nodes = new Map(), statementStarts = new Map();
  const walk = n => {
    nodes.set(n.pos + ':' + n.end, n);
    if (ts.isStatement(n) && !ts.isBlock(n)) {
      const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
      statementStarts.set(line, (statementStarts.get(line) ?? 0) + 1);
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  // Bind the parsed syntax in memory. Lexical declarations suffice; no type program
  // or library load is needed to distinguish a parameter, a catch binding or a shadow.
  ts.bindSourceFile(sf, {target:ts.ScriptTarget.Latest});
  const unit = facts.unit === '(module)' ? null : unitNamed(sf, facts.unit);
  return {nodes, statementStarts, owner:unit?.node ?? unit?.fn};

}
function guardReads(facts, branch) {
  try { return sourceReads(facts, branch); }
  catch { return {origin:'not known'}; }
}
function sourceReads(facts, branch) {
  const {sf} = facts;
  facts.index ??= indexSyntax(facts);
  const {nodes, owner} = facts.index, reads = new Map();
  const binding = id => {
    for (let n = id.parent; n; n = n.parent) {
      const symbol = n.locals?.get(id.escapedText);
      if (symbol) return symbol.valueDeclaration ?? symbol.declarations?.[0];
    }
    return null;
  };
  const put = (origin, call) => reads.set(origin + (call ?? ''), call ? {origin, call} : {origin});
  const aliases = new Set();
  function visit(n) {
    if (!n) return;
    if (ts.isCallExpression(n)) {
      const name = n.expression.getText(sf);
      let base = n.expression;
      while (ts.isPropertyAccessExpression(base)) base = base.expression;
      const decl = ts.isIdentifier(base) ? binding(base) : null;
      let path = null;
      if (!decl && ts.isIdentifier(base)) path = name;
      else if (decl && (ts.isImportSpecifier(decl) || ts.isNamespaceImport(decl))) {
        let source = decl.parent;
        while (source && !ts.isImportDeclaration(source)) source = source.parent;
        if (source && ts.isStringLiteral(source.moduleSpecifier)) {
          const field = ts.isImportSpecifier(decl) ? '.' + (decl.propertyName ?? decl.name).text : '';
          path = 'module:' + source.moduleSpecifier.text + field + name.slice(base.getText(sf).length);
        }
      }
      if (path && facts.calls.has(path)) put('world call', path);
      else put('not known');
      return;
    }
    if (ts.isPropertyAccessExpression(n)) { visit(n.expression); return; }
    if (n.kind === ts.SyntaxKind.ThisKeyword) {
      let owner = n.parent;
      while (owner && (!ts.isFunctionLike(owner) || ts.isArrowFunction(owner))) owner = owner.parent;
      put(owner && ts.isClassLike(owner.parent) && !owner.modifiers?.some(m => m.kind === ts.SyntaxKind.StaticKeyword) ? 'instance state' : 'not known');
      return;
    }
    if (ts.isIdentifier(n)) {
      let decl = binding(n);
      while (decl && ts.isBindingElement(decl)) decl = decl.parent.parent;
      if (decl && ts.isParameter(decl) && decl.parent === owner) put('drawn argument');
      else if (decl && ts.isVariableDeclaration(decl) && ts.isCatchClause(decl.parent)) put('caught error');
      else if (decl && ts.isVariableDeclaration(decl) && ts.isSourceFile(decl.parent.parent.parent)) put('module state');
      else if (decl && ts.isVariableDeclaration(decl) && decl.initializer && (decl.parent.flags & ts.NodeFlags.Const) && !aliases.has(decl) && aliases.size < 8) {
        aliases.add(decl); visit(decl.initializer); aliases.delete(decl);
      } else put('not known');
      return;
    }
    ts.forEachChild(n, visit);
  }
  visit(nodes.get(branch.cs + ':' + branch.ce));
  const values = [...reads.values()];
  return {origin: values.length === 1 ? values[0].origin : 'not known', ...(values[0]?.call && values.length === 1 ? {call:values[0].call} : {}), ...(values.length > 1 ? {reads:values.slice(0, 6), ...(values.length > 6 ? {moreReads:values.length-6} : {})} : {})};
}
export function targetFacts(record, statement, guardOf) {
  const facts = saved.get(record);
  if (!facts) return null;
  const id = statement.id, raw = facts.statements.find(r => record.tag + ':s' + r.id === id);
  const kind = raw?.kind ?? 'not known';
  const inputs = statement.inputs.filter(i => i !== 'search').length + (facts.searchHits.get(id) ?? 0);
  if (inputs) return {id,kind,inputs};
  const observed = record.inputs.filter(e => Array.isArray(e.completed));
  const thrown = observed.filter(e => Object.hasOwn(e.outcome, 'threw'));
  const guard = guardOf(record, statement);
  let condition = null;
  if (guard) {
    const b = facts.branches.find(b => b.k === guard.k);
    const taken = Object.keys(b.arms).filter(o => { const tag = record.tag + ':' + b.k + o; return facts.searchHits.has(tag) || observed.some(e => e.taken?.includes(tag)); });
    condition = {line:guard.line, condition:guard.text, required:guard.outcome, taken, neverTaken:Object.keys(b.arms).filter(o => !taken.includes(o)), ...guardReads(facts,b)};
  }
  return {id,kind,inputs,guard:condition,everyInputThrew:observed.length + facts.searches ? thrown.length + facts.throws === observed.length + facts.searches : null,
    firstThrow:thrown.length ? throwClass(thrown[0].outcome.threw) : facts.firstThrow};
}

// Top-level execution has entry marks for individual statements in blocks, not a
// boolean branch probe. Only report an observed arm when its first mark is unambiguous.
export function moduleGuard(node, facts, loads) {
  for (let child = node; child?.parent; child = child.parent) {
    const parent = child.parent;
    const conditional = ts.isIfStatement(parent);
    const loop = ts.isWhileStatement(parent) || (ts.isForStatement(parent) && parent.condition);
    if (!conditional && !loop) continue;
    const yes = conditional ? parent.thenStatement : parent.statement, no = conditional ? parent.elseStatement : null;
    const required = child === yes ? 'T' : child === no ? 'F' : null;
    if (!required) continue;
    const {sf} = facts, expr = ts.isForStatement(parent) ? parent.condition : parent.expression;
    const result = {line:sf.getLineAndCharacterOfPosition(expr.getStart(sf)).line + 1, condition:expr.getText(sf).slice(0,80),
      required, taken:[], neverTaken:[], unmeasured:[], ...guardReads(facts,{cs:expr.pos,ce:expr.end})};
    for (const [arm,block] of [['T',yes],['F',no]]) {
      const first = block && ts.isBlock(block) && block.statements.find(st => !ts.isFunctionDeclaration(st) && !ts.isClassDeclaration(st) && !ts.isEmptyStatement(st));
      const line = first && sf.getLineAndCharacterOfPosition(first.getStart(sf)).line + 1;
      if (!line || facts.index?.statementStarts.get(line) !== 1) result.unmeasured.push(arm);
      else if (loads.get('n'+line)) result.taken.push(arm);
      else result.neverTaken.push(arm);
    }
    return result;
  }
  return null;
}
