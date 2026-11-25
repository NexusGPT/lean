// Positional inputs to two different declarations. A shared edge is proposed by
// the declared value generator. Its membership and the actual call are separate checks.
import { types } from 'node:util';
import { admitted, edgeValues, freshInput, member } from './declared.mjs';

function sameData(left, right, seenLeft = new Map(), seenRight = new Map()) {
  if (left === null || typeof left !== 'object') {
    return typeof left !== 'function' && typeof left !== 'symbol' && Object.is(left, right);
  }
  if (!right || typeof right !== 'object' || types.isProxy(left) || types.isProxy(right)) return false;
  if (seenLeft.has(left) || seenRight.has(right)) return seenLeft.get(left) === right && seenRight.get(right) === left;
  const proto = Object.getPrototypeOf(left);
  if (Object.isExtensible(left) !== Object.isExtensible(right) || proto !== Object.getPrototypeOf(right) || ![null, Object.prototype, Array.prototype].includes(proto)) return false;
  seenLeft.set(left, right);
  seenRight.set(right, left);
  const keys = Reflect.ownKeys(left), other = Reflect.ownKeys(right);
  if (keys.length !== other.length || keys.some((key, i) => typeof key !== 'string' || key !== other[i])) return false;
  return keys.every(key => {
    const a = Object.getOwnPropertyDescriptor(left, key), b = Object.getOwnPropertyDescriptor(right, key);
    return Object.hasOwn(a, 'value') && Object.hasOwn(b, 'value') && a.enumerable === b.enumerable &&
      a.writable === b.writable && a.configurable === b.configurable && sameData(a.value, b.value, seenLeft, seenRight);
  });
}

const opts = { side: 'input', exactOptional: true };
function accepts(decl, i, value) {
  const p = decl.params[i];
  return p.optional && value === undefined || member(p.spec, value, decl.defs, opts) === 'yes';
}

export function positionalDomain(P, C, sig, left, right) {
  if (P.length !== C.length || left?.params.length !== P.length || right?.params.length !== C.length || !sig.total || !sig.map.some(m => m.drawn) ||
      !sig.map.every((m, i) => !m.keys && (m.from === null || m.from === i))) return null;
  const edges = [], positions = [];
  for (let i = 0; i < P.length; i++) {
    if ([P[i], C[i]].some(p => !p.name || !p.type || p.rest) || P[i].optional !== C[i].optional) return null;
    const samples = [];
    for (const decl of [right, left]) {
      const spec = decl.params[i]?.spec;
      if (!spec || spec.all || spec.unresolved || ['opaque', 'tparam'].includes(spec.kind)) return null;
      samples.push(...edgeValues(spec, decl.defs));
    }
    const shared = samples.filter(v => sameData(v, v) && accepts(left, i, v) && accepts(right, i, v));
    if (!shared.length) return null;
    edges.push(shared);
    positions.push({ index: i, parent: P[i].type, candidate: C[i].type });
  }
  return {
    positions,
    draw(args, index) {
      if (args.length > edges.length) return args;
      return args.map((v, i) => sameData(v, v) && accepts(left, i, v) && accepts(right, i, v)
        ? v : freshInput(edges[i][index % edges[i].length]));
    },
    acceptsPair(a, b) {
      return a.length <= P.length && sameData(a, b) && admitted(left, a, opts) === 'yes' && admitted(right, b, opts) === 'yes';
    }
  };
}
