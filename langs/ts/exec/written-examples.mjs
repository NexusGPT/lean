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

export async function separatingValue(observe, expired) {
  const read = async (mutated) => {
    if (expired()) return;
    try { return await observe(mutated); } catch { return undefined; }
  };
  const a = await read(false);
  if (!literalData(a)) return;
  const b = await read(true);
  if (!literalData(b) || JSON.stringify(b) === JSON.stringify(a)) return;
  const again = await read(false);
  if (JSON.stringify(again) === JSON.stringify(a)) return a;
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
