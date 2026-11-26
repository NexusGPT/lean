// An input's method returned an indexed object. Its declared index signature
// and the unit's test of a field admit a concrete answer on that call.
import { ts } from '../common.mjs';
import { member } from './declared.mjs';

const values = new Map([['string', ''], ['number', 0], ['boolean', false]]);
function ungroup(node) {
  while (node && ts.isParenthesizedExpression(node)) node = node.expression;
  return node;
}

export function guardedFields(unit, checker) {
  if (!unit?.body) return [];
  const symbol = n => n && ts.isIdentifier(n) ? checker.getSymbolAtLocation(n) : null;
  const params = new Map(unit.params.map((p, i) => [symbol(p.name), i]).filter(([s]) => s));
  const uses = [];
  function add(test, literal) {
    if (!ts.isTypeOfExpression(test) || !ts.isStringLiteralLike(literal) || !values.has(literal.text)) return;
    const field = ungroup(test.expression);
    if (!ts.isPropertyAccessExpression(field) || Object.hasOwn(Object.prototype, field.name.text)) return;
    const local = symbol(field.expression)?.valueDeclaration;
    if (!local || !ts.isVariableDeclaration(local) || !(local.parent.flags & ts.NodeFlags.Const) || !local.initializer) return;
    const init = ungroup(local.initializer), awaited = ts.isAwaitExpression(init);
    const call = awaited ? ungroup(init.expression) : init;
    if (!ts.isCallExpression(call)) return;
    const access = ungroup(call.expression);
    if (!ts.isPropertyAccessExpression(access)) return;
    const index = params.get(symbol(access.expression)), sig = checker.getResolvedSignature(call);
    if (index === undefined || !sig) return;
    const returned = checker.getReturnTypeOfSignature(sig);
    const shape = awaited ? checker.getAwaitedType(returned) : returned;
    const element = shape && checker.getIndexInfoOfType(shape, ts.IndexKind.String)?.type;
    if (!element || element.flags & ts.TypeFlags.Any || checker.getPropertiesOfType(shape).length) return;
    const primitive = literal.text === 'string' ? checker.getStringType() : literal.text === 'number' ? checker.getNumberType() : checker.getBooleanType();
    if (checker.isTypeAssignableTo(primitive, element)) uses.push({ call: index, method: access.name.text, field: field.name.text, type: literal.text });
  }
  function condition(expression) {
    const e = ungroup(expression);
    if (!ts.isBinaryExpression(e)) return;
    if ([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(e.operatorToken.kind)) {
      condition(e.left); condition(e.right);
    } else if ([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(e.operatorToken.kind)) {
      add(e.left, e.right); add(e.right, e.left);
    }
  }
  function visit(node) {
    if (ts.isIfStatement(node) || ts.isConditionalExpression(node)) condition(node.condition ?? node.expression);
    ts.forEachChild(node, visit);
  }
  visit(unit.body);
  return uses;
}

export function guardedFieldChange(use, sides, tier) {
  const value = values.get(use.type);
  let path;
  for (const side of [sides.parent, sides.candidate]) {
    const input = side.inputs[use.call];
    if (!input?.__isFake || side.env.cache.get(input.__fakePath) !== input) return null;
    const method = input.__fakePath + '.' + use.method;
    // The driver can call a returned operation again. Consider only the first observed reply.
    if (!(side.env.calls.get(method) >= 1)) return null;
    const at = method + '()#1';
    if (path && path !== at) return null;
    path = at;
    const held = side.env.cache.get(at), shape = side.env.typedSpecs?.get(at);
    if (shape?.kind !== 'dict' || !held || Object.getPrototypeOf(held) !== Object.prototype ||
        member(shape.value, value, side.env.shapes.defs, { side: 'input' }) !== 'yes') return null;
  }
  return { at: ['world', path, use.field], op: 'world', value, tier, meet: true, unblock: true,
    reply: { parameter: use.call, method: use.method, field: [use.field], type: use.type, value } };
}
