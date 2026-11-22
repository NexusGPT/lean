// (lane hs-planted-reach, design/hs-planted-reach.md) The program-set state of a unit's own module: a top-level `let` or
// `var` of the file that a function of the file assigns (`let nestedUpdateCount = 0` a scheduler bumps, `let
// hydrate_node` a setter installs, `let depth = 0` an enter/leave pair keeps). At a call of the unit it holds what the
// program set before the call, which lane B does not know: every input read it at its load value, so a condition on it
// (`nestedUpdateCount > NESTED_UPDATE_LIMIT`, `node.nodeType === COMMENT_NODE` past `node = hydrate_node`) never took
// its other outcome. The w9bm rule answers an imported module's exported cells through its exports; a binding the
// module's own code reads is no member of anything, so this is a load transform of the module's reads.
//
// cellsOf(sf): the cells, by name. Syntax only. A name the file binds anywhere else (a parameter, a nested declaration,
// a catch, an import), or assigns by destructuring or as a for-in/of target, is left out: its reads are not all the
// cell's. A binding that holds a function or a class is never a cell.
// cellMarks(cells, file, stateName): inside a function, a read of a cell becomes `(state.cf(file, "x") && (x =
// state.ca(file, "x", x)), x)` and a write `(state.cw(file, "x"), x = e)` (a compound write and `++`/`--` read first):
// the first read of the call, while the program has written none, takes the world's answer for the cell into the
// binding (fake.mjs cell: the load value unless the search set another), and from then on the binding is the program's.
// LEAN_BREAK=hs-planted-reach-cells: no cell, every read the load value as before
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';

const FN_VALUE = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression?.(e))) e = e.expression; return !!e && (ts.isFunctionExpression(e) || ts.isArrowFunction(e) || ts.isClassExpression(e)); };
const ASSIGN = (k) => k >= ts.SyntaxKind.FirstAssignment && k <= ts.SyntaxKind.LastAssignment;
const STEP = new Set([ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken]);

export function cellsOf(sf) {
  if (broken('hs-planted-reach-cells')) return [];
  const top = new Map(); // name -> its top-level declaration's name node
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st) || (st.declarationList.flags & (ts.NodeFlags.Const | ts.NodeFlags.Using))) continue;
    if (st.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) continue;
    for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && !FN_VALUE(d.initializer)) top.set(d.name.text, d.name);
  }
  if (!top.size) return [];
  const assigned = new Set(), out = new Set();
  const bindsName = (n) => (ts.isIdentifier(n) && top.has(n.text) && top.get(n.text) !== n ? out.add(n.text) : ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n) ? n.elements.forEach((e) => !ts.isOmittedExpression(e) && bindsName(e.name)) : null);
  const targets = (e) => { // the names an assignment pattern writes (`[a, b] = …`, `({ a } = …)`)
    if (ts.isIdentifier(e)) { if (top.has(e.text)) out.add(e.text); return; }
    if (ts.isParenthesizedExpression(e)) return targets(e.expression);
    if (ts.isArrayLiteralExpression(e)) return e.elements.forEach((x) => targets(ts.isSpreadElement(x) ? x.expression : x));
    if (ts.isObjectLiteralExpression(e)) for (const p of e.properties) { if (ts.isShorthandPropertyAssignment(p)) targets(p.name); else if (ts.isPropertyAssignment(p)) targets(p.initializer); else if (ts.isSpreadAssignment(p)) targets(p.expression); }
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.EqualsToken) targets(e.left);
  };
  const walk = (n, inFn) => {
    if (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) bindsName(n.name);
    if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassExpression(n)) && n.name) bindsName(n.name);
    if (ts.isImportClause(n) && n.name) bindsName(n.name);
    if (ts.isImportSpecifier(n) || ts.isNamespaceImport(n) || ts.isImportEqualsDeclaration(n)) bindsName(n.name);
    if (ts.isCatchClause(n) && n.variableDeclaration) bindsName(n.variableDeclaration.name);
    if (ts.isEnumDeclaration(n) || ts.isModuleDeclaration(n)) { if (ts.isIdentifier(n.name)) bindsName(n.name); }
    if (ts.isBinaryExpression(n) && ASSIGN(n.operatorToken.kind)) {
      const l = n.left;
      if (ts.isIdentifier(l)) { if (inFn && top.has(l.text)) assigned.add(l.text); }
      else if (n.operatorToken.kind === ts.SyntaxKind.EqualsToken) targets(l);
    }
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && STEP.has(n.operator) && ts.isIdentifier(n.operand) && inFn && top.has(n.operand.text)) assigned.add(n.operand.text);
    if ((ts.isForInStatement(n) || ts.isForOfStatement(n)) && !ts.isVariableDeclarationList(n.initializer)) targets(n.initializer);
    ts.forEachChild(n, (c) => walk(c, inFn || ts.isFunctionLike(n)));
  };
  walk(sf, false);
  return [...assigned].filter((x) => !out.has(x)).sort();
}

// (m-hard-ask, design/cell-writes.md) cellWrites(sf): per cell, the values the module's own code writes to it with a plain
// `=`, as the search's world values: a literal its own (`lit:` and its JSON: true, false, a number, a string, null), a
// value the code computes (`fake`: a handle of the world, truthy). A compound write (`+=`, `++`) gives no value: the
// meets set a counter. A value no code of the module writes is never one. LEAN_BREAK=cell-writes: none
export function cellWrites(sf) {
  if (broken('cell-writes')) return new Map();
  const cells = new Set(cellsOf(sf)), out = new Map();
  if (!cells.size) return out;
  const lit = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e))) e = e.expression; if (!e) return null; if (e.kind === ts.SyntaxKind.TrueKeyword) return 'lit:true'; if (e.kind === ts.SyntaxKind.FalseKeyword) return 'lit:false'; if (e.kind === ts.SyntaxKind.NullKeyword) return 'lit:null'; if (ts.isNumericLiteral(e)) return `lit:${Number(e.text)}`; if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand)) return `lit:${-Number(e.operand.text)}`; if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return `lit:${JSON.stringify(e.text)}`; if (ts.isIdentifier(e) && e.text === 'undefined') return null; return 'fake'; };
  const walk = (n, inFn) => {
    if (inFn && ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && cells.has(n.left.text)) { const v = lit(n.right); if (v) (out.get(n.left.text) ?? out.set(n.left.text, new Set()).get(n.left.text)).add(v); }
    ts.forEachChild(n, (c) => walk(c, inFn || ts.isFunctionLike(n)));
  };
  walk(sf, false);
  return out;
}

// an identifier in a place that is no read of the binding: a member's name, a declaration's name, a label, a key
const notRead = (n) => {
  const p = n.parent;
  if (!p) return true;
  if ((ts.isPropertyAccessExpression(p) || ts.isPropertyAccessChain?.(p)) && p.name === n) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isPropertySignature(p) || ts.isEnumMember(p)) && p.name === n) return true;
  if ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isBindingElement(p) || ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p)) && (p.name === n || p.propertyName === n)) return true;
  if (ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) return true;
  if (ts.isExportSpecifier(p) || ts.isImportSpecifier(p) || ts.isTypeReferenceNode(p) || ts.isTypeQueryNode(p) || ts.isQualifiedName(p)) return true;
  return false;
};
export function cellMarks(cells, file, stateName) {
  const names = new Set(cells);
  return (context) => {
    const f = context.factory;
    const call = (m, name, ...rest) => f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), m), undefined, [f.createStringLiteral(file), f.createStringLiteral(name), ...rest]);
    // the binding by the program's own name node, so the emit binds it as it binds the program's reads (an exported
    // `let` is `exports.x` under the CommonJS emit; a fresh identifier would be a free name there)
    const ref = (orig) => ts.setOriginalNode(f.createIdentifier(orig.text), orig);
    const take = (orig) => f.createLogicalAnd(call('cf', orig.text), f.createParenthesizedExpression(f.createAssignment(ref(orig), call('ca', orig.text, ref(orig))))); // the call's first read: the world's answer into the binding
    const visit = (n, inFn) => {
      const fn = inFn || ts.isFunctionLike(n);
      if (fn && ts.isBinaryExpression(n) && ASSIGN(n.operatorToken.kind) && ts.isIdentifier(n.left) && names.has(n.left.text)) {
        const name = n.left.text, right = ts.visitNode(n.right, (c) => visit(c, fn));
        const write = f.updateBinaryExpression(n, n.left, n.operatorToken, right);
        const plain = n.operatorToken.kind === ts.SyntaxKind.EqualsToken;
        return f.createParenthesizedExpression(f.inlineExpressions([...(plain ? [] : [take(n.left)]), call('cw', name), write]));
      }
      if (fn && (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && STEP.has(n.operator) && ts.isIdentifier(n.operand) && names.has(n.operand.text)) {
        const name = n.operand.text;
        return f.createParenthesizedExpression(f.inlineExpressions([take(n.operand), call('cw', name), n]));
      }
      if (fn && ts.isShorthandPropertyAssignment(n) && names.has(n.name.text) && !n.objectAssignmentInitializer) return f.createPropertyAssignment(n.name.text, f.createParenthesizedExpression(f.inlineExpressions([take(n.name), ref(n.name)])));
      if (fn && ts.isIdentifier(n) && names.has(n.text) && !notRead(n)) return f.createParenthesizedExpression(f.inlineExpressions([take(n), n]));
      return ts.visitEachChild(n, (c) => visit(c, fn), context);
    };
    return (sf) => (cells.length ? ts.visitEachChild(sf, (c) => visit(c, false), context) : sf);
  };
}
