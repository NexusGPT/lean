// A parsed reply is a world input only when its source is a parameter call.
// Symbols distinguish the unit's arguments from locals with the same spelling.
import { ts } from '../common.mjs';
import { member } from './declared.mjs';
import { guardedFields, guardedFieldChange } from './guarded-field.mjs';

function bare(n) {
  while (n && (ts.isParenthesizedExpression(n) || ts.isAwaitExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n))) n = n.expression;
  return n;
}

function stringReply(call, checker) {
  const signature = checker.getResolvedSignature(call);
  if (!signature) return null;
  const type = checker.getAwaitedType(checker.getReturnTypeOfSignature(signature));
  if (!type) return null;
  if (type.flags & ts.TypeFlags.String) return { kind: 'string' };
  const types = type.isUnion() ? type.types : [type];
  if (types.every(t => t.flags & ts.TypeFlags.StringLiteral)) return { kind: 'literal', values: types.map(t => t.value) };
  return null;
}

export function replyUses(unit, checker) {
  if (!unit?.body) return [];
  const params = new Map();
  unit.params.forEach((p, i) => { if (ts.isIdentifier(p.name)) params.set(checker.getSymbolAtLocation(p.name), i); });
  const parsed = new Map(), tests = [], writes = new Map();
  const symbol = n => n && ts.isIdentifier(n) ? checker.getSymbolAtLocation(n) : null;
  const visit = node => {
    if (ts.isFunctionLike(node) && node !== unit.body) return;
    const assignment = ts.isVariableDeclaration(node) && node.initializer ? [node.name, node.initializer] :
      ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken ? [node.left, node.right] : null;
    if (assignment) {
      const dest = symbol(assignment[0]), call = bare(assignment[1]);
      if (dest) writes.set(dest, (writes.get(dest) ?? 0) + 1);
      if (dest && ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression) &&
          call.expression.name.text === 'parse' && ts.isIdentifier(call.expression.expression) && call.expression.expression.text === 'JSON' &&
          symbol(call.expression.expression)?.declarations?.every(d => d.getSourceFile().isDeclarationFile)) {
        const input = bare(call.arguments[0]);
        if (input && ts.isCallExpression(input)) {
          const index = params.get(symbol(input.expression));
          const returns = stringReply(input, checker);
          if (index !== undefined && returns) parsed.set(dest, { index, returns });
        }
      }
    }
    if (ts.isIfStatement(node) || ts.isConditionalExpression(node)) tests.push(node.condition ?? node.expression);
    ts.forEachChild(node, visit);
  };
  visit(unit.body);
  const uses = guardedFields(unit, checker);
  function read(e) {
    e = bare(e);
    if (!ts.isBinaryExpression(e)) return;
    if (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) { read(e.left); read(e.right); return; }
    if (e.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken) return;
    for (const [field, value] of [[e.left, e.right], [e.right, e.left]]) {
      const arg = params.get(symbol(bare(value)));
      if (arg === undefined) continue;
      let n = bare(field); const keys = [];
      while (ts.isPropertyAccessExpression(n)) { keys.unshift(n.name.text); n = bare(n.expression); }
      const root = symbol(n), call = parsed.get(root);
      if (call !== undefined && writes.get(root) === 1 && !writes.has(symbol(bare(value))) && keys.length)
        uses.push({ call: call.index, arg, keys, returns: call.returns });
    }
  }
  tests.forEach(read);
  return uses;
}

export function replyChangesForInput(uses, sides, tier) {
  if (!uses?.length || !sides.parent || !sides.candidate || sides.parent.observed || sides.candidate.observed) return [];
  const out = [];
  for (const use of uses) {
    if (use.method !== undefined) {
      const change = guardedFieldChange(use, sides, tier);
      if (change) out.push(change);
      continue;
    }
    const { call, arg, keys, returns } = use;
    const p = sides.parent, c = sides.candidate, v = p.inputs[arg];
    if (!(typeof v === 'string' || typeof v === 'boolean' || Number.isFinite(v)) || !Object.is(v, c.inputs[arg])) continue;
    const f = p.inputs[call], g = c.inputs[call];
    if (!f?.__isFake || !g?.__isFake || f.__fakePath !== g.__fakePath) continue;
    const path = f.__fakePath;
    if (p.env.cache.get(path) !== f || c.env.cache.get(path) !== g ||
        p.env.calls.get(path) !== 1 || c.env.calls.get(path) !== 1) continue;
    const at = path + '()#1';
    if ([p,c].some(s => typeof s.env.cache.get(at) !== 'string' || !s.env.typedSpecs?.has(at))) continue;
    const body = keys.reduceRight((inner, key) => ({ [key]: inner }), v);
    const text = JSON.stringify(body);
    if (member(returns, text) !== 'yes') continue;
    if (![p,c].every(s => member(s.env.typedSpecs.get(at), text, s.env.shapes.defs, { side: 'input' }) === 'yes')) continue;
    out.push({ at: ['world', at], op: 'world', value: text, tier, meet: true, unblock: true,
      reply: { parameter: call, field: keys, equalsArgument: arg } });
  }
  return out;
}
