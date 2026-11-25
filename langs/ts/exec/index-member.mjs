// Literal reads of string-indexed data. The same source read on both sides
// supplies the key. The element value must belong to both index signatures.
import { ts } from '../common.mjs';
import { edgeValues, freshInput, member } from './declared.mjs';

export function indexSites(body, checker) {
  const byType = new Map();
  const visit = node => {
    if (ts.isFunctionLike(node) && node !== body) return;
    const field = ts.isPropertyAccessExpression(node) ? node.name.text :
      ts.isElementAccessExpression(node) && node.argumentExpression && ts.isStringLiteralLike(node.argumentExpression)
        ? node.argumentExpression.text : null;
    if (field !== null && !Object.hasOwn(Object.prototype, field)) {
      const receiver = checker.getNonNullableType(checker.getTypeAtLocation(node.expression));
      if (checker.getIndexInfoOfType(receiver, ts.IndexKind.String)) {
        const sites = byType.get(receiver) ?? new Map();
        sites.set(node.getText(), field);
        byType.set(receiver, sites);
      }
    }
    ts.forEachChild(node, visit);
  };
  if (body) visit(body);
  return byType;
}

const examples = new WeakMap();
export function pairIndexReads(current, previous, currentDefs, previousDefs) {
  for (const [dict, sites] of current) {
    const candidates = [];
    for (const [site, key] of sites) {
      const peers = previous.filter(([, reads]) => reads.has(site));
      if (peers.length !== 1 || candidates.some(c => c.key === key)) continue;
      const old = peers[0][0].value;
      if ([old, dict.value].some(s => !s || s.all || s.narrowed || s.kind === 'opaque' || s.kind === 'tparam')) continue;
      const value = edgeValues(dict.value, currentDefs).find(v => v !== undefined &&
        member(old, v, previousDefs, { side: 'input', exactOptional: true }) === 'yes' &&
        member(dict.value, v, currentDefs, { side: 'input', exactOptional: true }) === 'yes');
      if (value !== undefined) candidates.push({ key, value });
    }
    if (candidates.length) examples.set(dict, candidates);
  }
}

export function fillIndexedMember(dict, seed, drawn) {
  const items = examples.get(dict);
  if (!items?.length || !(seed & 1)) return;
  const { key, value } = items[(seed >>> 1) % items.length];
  if (!Object.hasOwn(drawn, key)) drawn[key] = freshInput(value);
}
