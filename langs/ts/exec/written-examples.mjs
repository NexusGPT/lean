import { ts, topLevelFunctions } from '../common.mjs';
import { chainOf, rootsOf } from './hunk-proposals.mjs';

export const EXTRA_EXAMPLES = 3;
export const EXAMPLE_SHARE = 0.1;

// Only data that can be printed literally with the same runtime meaning.
export function literalData(v) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0);
  if (Array.isArray(v)) return v.every(literalData);
  return !!v && typeof v === 'object' && [null, Object.prototype].includes(Object.getPrototypeOf(v)) &&
    Object.entries(v).every(([k, x]) => !k.startsWith('$') && k !== '__proto__' && literalData(x));
}

// The runner renders an actual undefined return with this tag. A host error
// has no observed assertion operand and comes back as bare undefined.
export const observedReturn = v => literalData(v) || (v?.$undefined === true && Object.keys(v).length === 1);

// Only code-defined reason words enter these counts. No argument, outcome or
// exception text is retained. The number of buckets is independent of the input.
export function searchCounts() {
  const counts = {outcomes:{}, skips:{}, stops:{}};
  const increment = (group, reason, n = 1) => {
    if (n) group[reason] = (group[reason] ?? 0) + n;
  };
  return {counts, outcome:(reason, n) => increment(counts.outcomes, reason, n),
    skip:reason => increment(counts.skips, reason), stop:reason => { counts.stops[reason] = true; }};
}

export async function separatingValue(observe, expired, rejected) {
  let failure;
  const read = async (mutated) => {
    if (expired()) { failure = 'budget'; return; }
    try { return await observe(mutated); } catch { failure = 'probe-error'; return undefined; }
  };
  const miss = reason => { rejected?.(failure ?? reason); };
  const a = await read(false);
  if (!literalData(a)) return miss('original-not-literal');
  const b = await read(true);
  if (!observedReturn(b)) return miss('plant-not-observed');
  if (JSON.stringify(b) === JSON.stringify(a)) return miss('same-observation');
  const again = await read(false);
  if (JSON.stringify(again) === JSON.stringify(a)) return a;
  return miss('original-did-not-repeat');
}

export async function eachSurvivor(sites, expired, visit) {
  let kept = 0;
  for (const site of sites) {
    if (kept >= EXTRA_EXAMPLES || expired()) break;
    if (await visit(site)) kept++;
  }
}

// An array shape guard names both the path and an inhabitant shape. A plan
// only proposes a value: the normal draw must admit it and run the unit.
export function arrayMoves(sf, name, lines, args = []) {
  const st = sf && topLevelFunctions(sf).get(name);
  if (!st?.body) return [];
  const roots = rootsOf(st), moves = [];
  const visit = n => {
    const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    if (line >= lines[0] && line <= lines[1] && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) &&
        ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Array' &&
        n.expression.name.text === 'isArray' && n.arguments.length === 1) {
      const chain = chainOf(n.arguments[0]), root = chain && roots.get(chain.root);
      if (root) {
        const [index, ...keys] = [...root, ...chain.keys];
        if (keys.every(k => k !== '__proto__' && typeof k === 'string')) {
          const populate = (old, depth) => {
            if (depth === keys.length) return [1];
            const base = literalData(old) && old && typeof old === 'object' && !Array.isArray(old) ? old : {};
            const key = keys[depth];
            return {...base, [key]:populate(base[key], depth + 1)};
          };
          moves.push({at:[index], op:'set', value:populate(args[index], 0)});
        }
      }
    }
    if (!ts.isFunctionLike(n)) ts.forEachChild(n, visit);
  };
  visit(st.body);
  return moves;
}

const publicMember = n => !n.name?.getText().startsWith('#') && !n.modifiers?.some(m =>
  [ts.SyntaxKind.PrivateKeyword, ts.SyntaxKind.ProtectedKeyword, ts.SyntaxKind.StaticKeyword].includes(m.kind));

// Find state by checker symbol identity. A call on that state is a possible
// write; the before/after observation decides whether it actually changed it.
export function preparationRoutes(reading, unit, expired = () => false) {
  if (!reading?.checker || !reading.sf) return [];
  const {sf, checker} = reading, [top, method] = unit.split('.');
  const owner = sf.statements.find(n => n.name?.text === top);
  const target = method ? owner?.members?.find(n => n.name?.text === method && publicMember(n)) : owner;
  if (!target?.body || (method && owner.members.some(n => ts.isConstructorDeclaration(n) && !publicMember(n)))) return [];
  const symbol = n => checker.getSymbolAtLocation(n);
  const stateOf = (n, aliases = new Set()) => {
    if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword) return symbol(n.name) ?? 'this.' + n.name.text;
    if (ts.isIdentifier(n)) {
      const sym = symbol(n);
      const def = sym?.valueDeclaration;
      if (def?.parent?.parent?.parent === sf) return sym;
      if (def && ts.isVariableDeclaration(def) && def.initializer && (def.parent.flags & ts.NodeFlags.Const) && !aliases.has(sym)) {
        aliases.add(sym);
        return stateOf(def.initializer, aliases);
      }
    }
    if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) return stateOf(n.expression, aliases);
  };
  const visit = (n, see) => { if (expired()) return; see(n); if (!ts.isFunctionLike(n)) ts.forEachChild(n, child => visit(child, see)); };
  const reads = new Set();
  visit(target.body, n => { const sym = stateOf(n); if (sym) reads.add(sym); });
  const routes = [];
  for (const n of method ? owner.members : sf.statements) {
    if (expired()) break;
    if (n === target || !n.body || !n.name || !ts.isIdentifier(n.name) || !publicMember(n)) continue;
    if (method ? !ts.isMethodDeclaration(n) : !ts.isFunctionDeclaration(n) ||
        !n.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) ||
        n.modifiers?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)) continue;
    let writes = false;
    visit(n.body, x => {
      let receiver;
      if (ts.isBinaryExpression(x) && x.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
          x.operatorToken.kind <= ts.SyntaxKind.LastAssignment) receiver = x.left;
      if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression)) receiver = x.expression.expression;
      if (receiver && reads.has(stateOf(receiver))) writes = true;
    });
    if (writes) routes.push(n.name.text);
  }
  return routes;
}

// A reader indexing a constructor-owned dictionary relates two independent
// draws. Read the key from an actual constructor argument and still require
// admission by the method's declaration and a changed runtime observation.
export function constructorLookup(reading, unit) {
  const [className, methodName] = unit.split('.');
  if (!methodName) return;
  const cls = reading?.sf?.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === className);
  const ctor = cls?.members.find(ts.isConstructorDeclaration);
  const method = cls?.members.find(n => ts.isMethodDeclaration(n) && n.name.getText() === methodName);
  if (!ctor || !method?.body || !publicMember(ctor) || !publicMember(method)) return;
  const fields = new Map();
  for (const [i,p] of ctor.parameters.entries()) {
    if (ts.isIdentifier(p.name) && ts.isParameterPropertyDeclaration(p, ctor)) fields.set(p.name.text, i);
  }
  for (const s of ctor.body?.statements ?? []) {
    if (!ts.isExpressionStatement(s) || !ts.isBinaryExpression(s.expression)) continue;
    const {left, right, operatorToken} = s.expression;
    if (operatorToken.kind !== ts.SyntaxKind.EqualsToken || !ts.isPropertyAccessExpression(left) ||
        left.expression.kind !== ts.SyntaxKind.ThisKeyword || !ts.isIdentifier(right)) continue;
    const i = ctor.parameters.findIndex(p => ts.isIdentifier(p.name) && p.name.text === right.text);
    if (i >= 0) fields.set(left.name.text, i);
  }
  let link;
  const walk = n => {
    if (ts.isElementAccessExpression(n) && ts.isPropertyAccessExpression(n.expression) &&
        n.expression.expression.kind === ts.SyntaxKind.ThisKeyword && ts.isIdentifier(n.argumentExpression)) {
      const slot = fields.get(n.expression.name.text);
      const param = method.parameters.findIndex(p => ts.isIdentifier(p.name) && p.name.text === n.argumentExpression.text);
      if (slot !== undefined && param >= 0) link = {slot,param};
    }
    if (!ts.isFunctionLike(n)) ts.forEachChild(n,walk);
  };
  walk(method.body);
  return link;
}

// Candidate observers must name storage also referenced by the command. The
// generated test must still distinguish the command from omitting it and from
// a plant. Symbol overlap alone cannot establish either property.
export function stateObservers(reading, unit, expired) {
  if (!reading?.checker || !reading.sf) return [];
  const {sf, checker} = reading;
  const [name, member] = unit.split('.');
  const owner = sf.statements.find(s => s.name?.text === name);
  const target = member ? owner?.members?.find(s => s.name?.text === member && publicMember(s)) : owner;
  if (!target?.body) return [];
  const operations = (member ? owner.members : sf.statements).filter(s => s.body && s.name && ts.isIdentifier(s.name) &&
    publicMember(s) && (member ? ts.isMethodDeclaration(s) : ts.isFunctionDeclaration(s) &&
      s.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) && !s.modifiers?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)));
  const refs = s => {
    const symbols = new Set();
    const visit = n => {
      if (expired() || ts.isFunctionLike(n)) return;
      if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
        const sym = checker.getSymbolAtLocation(n);
        const decl = sym?.valueDeclaration;
        if (decl && (decl.parent?.parent?.parent === sf || (decl.parent === owner && member) ||
            (decl.parent === sf && ts.isFunctionDeclaration(decl) && decl.parameters.length === 0))) symbols.add(sym);
      }
      ts.forEachChild(n,visit);
    };
    visit(s.body);
    return symbols;
  };
  // Readers that already supply literal outcomes have no need for another
  // operation unless their body may also write observable storage.
  let writes = false;
  const findWrite = n => {
    if (writes || expired() || ts.isFunctionLike(n)) return;
    if ((ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) || ts.isDeleteExpression(n) ||
        (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression))) writes = true;
    else ts.forEachChild(n, findWrite);
  };
  findWrite(target.body);
  if (!writes) return [];
  const used = refs(target);
  const implicitCtor = !!member && !owner.heritageClauses?.length && !owner.members.some(ts.isConstructorDeclaration);
  return operations.filter(s => s !== target && [...refs(s)].some(id => used.has(id)))
    .map(s => ({
      name: s.name.text,
      implicitCtor,
      option: predicateOptions(s.parameters.at(-1)?.type),
      seeds: preparationRoutes(reading, member ? name + '.' + s.name.text : s.name.text, expired)
        .filter(n => n !== target.name.text && n !== s.name.text),
    }));
}

// A closed, inline option type can require a predicate even when the reader
// short-circuits before calling it. A total boolean function inhabits precisely
// this signature. Other callable, intersection and named types keep their draw.
function predicateOptions(node) {
  if (!node || !ts.isTypeLiteralNode(node)) return null;
  const fields = [];
  let predicate = false;
  for (const m of node.members) {
    if (!ts.isPropertySignature(m) || !ts.isIdentifier(m.name) || m.name.text === '__proto__') return null;
    const t = m.type;
    if (t?.kind === ts.SyntaxKind.BooleanKeyword) fields.push(JSON.stringify(m.name.text) + ': false');
    else if (t && ts.isFunctionTypeNode(t) && !t.typeParameters && t.type.kind === ts.SyntaxKind.BooleanKeyword) {
      fields.push(JSON.stringify(m.name.text) + ': () => false');
      predicate = true;
    } else return null;
  }
  return predicate ? '{' + fields.join(', ') + '}' : null;
}
