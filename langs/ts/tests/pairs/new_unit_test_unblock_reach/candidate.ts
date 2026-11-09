// a unit no parent holds whose input is of a type lean cannot read (a stand-in: lean's handle), each step a call on
// what the last one answered: a draw stops at the first call the world faults or answers with no member to call, and
// the statements past it stay unreached until the writer's reach search takes that answer back (design/hs-writer-reach.md)
import type { Layer } from './layer-types';
export function blendLayers(root: Layer, levels: number): number {
  const base = root.layer(0).sample(levels).clamp(0, 1).weight(levels).scale(2).bias(1);
  const top = base.mix(root.layer(1)).sample(levels).clamp(0, 1).weight(levels).scale(3).bias(2);
  const out = top.mix(base).sample(levels).clamp(0, 1).weight(levels).scale(4).bias(3);
  return out.value(levels);
}
