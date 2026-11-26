// A rejecting condition can describe several fields of the same argument. Keep
// those fields together when proposing a draw. Admission and the actual call
// still decide whether the input is usable.
import {ts} from '../common.mjs';
import {member} from './declared.mjs';

export const GUARD_TARGETS_MAX = 8;

export function recordGuards(sf, checker, unit, declarations, defs, constOf) {
  const shapes = new Map();
  const symbol = node => checker.getSymbolAtLocation(node);
  const root = new Map(unit.params.map((p, i) => [symbol(p.name), i]).filter(([key]) => key));
  const read = (fn, bindings, atCaller = null) => {
    const field = node => {
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression))
        return [bindings.get(symbol(node.expression)), node.name.text];
      if (!ts.isIdentifier(node)) return [];
      const decl = symbol(node)?.valueDeclaration;
      if (!decl || !ts.isBindingElement(decl) || decl.dotDotDotToken || decl.initializer ||
          !ts.isObjectBindingPattern(decl.parent)) return [];
      const source = decl.parent.parent;
      if (!ts.isVariableDeclaration(source) || !(source.parent.flags & ts.NodeFlags.Const) ||
          !source.initializer || !ts.isIdentifier(source.initializer)) return [];
      const name = decl.propertyName ?? decl.name;
      return ts.isIdentifier(name) ? [bindings.get(symbol(source.initializer)), name.text] : [];
    };
    const condition = expr => {
      if (ts.isParenthesizedExpression(expr)) return condition(expr.expression);
      if (!ts.isBinaryExpression(expr)) return;
      if (expr.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
        condition(expr.left); condition(expr.right); return;
      }
      if (expr.operatorToken.kind !== ts.SyntaxKind.ExclamationEqualsEqualsToken) return;
      for (const [left, right] of [[expr.left,expr.right],[expr.right,expr.left]]) {
        const byType = ts.isTypeOfExpression(left);
        const [index,key] = field(byType ? left.expression : left);
        if (index === undefined || ['__proto__','prototype','constructor'].includes(key)) continue;
        let value;
        if (byType && ts.isStringLiteral(right)) {
          if (right.text === 'string') value = 'x';
          if (right.text === 'number') value = 1;
          if (right.text === 'boolean') value = true;
        } else if (!byType) {
          if (ts.isStringLiteral(right)) value = right.text;
          else if (ts.isNumericLiteral(right)) value = Number(right.text);
          else value = constOf(right) ?? undefined;
        }
        if (value === undefined) continue;
        if (!shapes.has(index)) shapes.set(index, {fields:new Map(), lines:new Set()});
        const shape = shapes.get(index);
        if (shape.fields.size >= GUARD_TARGETS_MAX && !shape.fields.has(key)) { shape.invalid = true; continue; }
        if (shape.fields.has(key) && shape.fields.get(key) !== value) { shape.invalid = true; continue; }
        shape.fields.set(key, value);
        shape.lines.add(sf.getLineAndCharacterOfPosition((atCaller ?? expr).getStart(sf)).line + 1);
      }
    };
    const visit = n => {
      if (ts.isFunctionLike(n)) return;
      if (ts.isIfStatement(n)) {
        const statements = ts.isBlock(n.thenStatement) ? n.thenStatement.statements : [n.thenStatement];
        if (statements.length === 1 && ts.isThrowStatement(statements[0])) condition(n.expression);
      }
      if (!atCaller && ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const callee = symbol(n.expression)?.valueDeclaration;
        if (callee && ts.isFunctionDeclaration(callee) && callee.body && callee.getSourceFile() === sf) {
          const forwarded = new Map();
          n.arguments.forEach((arg,i) => {
            const param = callee.parameters[i];
            if (!param || !ts.isIdentifier(param.name) || !ts.isIdentifier(arg)) return;
            const index = bindings.get(symbol(arg));
            if (index !== undefined) forwarded.set(symbol(param.name),index);
          });
          if (forwarded.size) read(callee.body,forwarded,n);
        }
      }
      ts.forEachChild(n,visit);
    };
    visit(fn);
  };
  if (unit.body) read(unit.body, root);
  const targets = [];
  for (const [param, shape] of shapes) {
    if (shape.invalid || declarations[param]?.rest) continue;
    const recordFields = [...shape.fields];
    if (member(declarations[param]?.spec,Object.fromEntries(recordFields),defs,{side:'input'}) !== 'yes') continue;
    targets.push({at:{param,chain:[],length:false}, recordFields, lines:[...shape.lines]});
  }
  return targets;
}
