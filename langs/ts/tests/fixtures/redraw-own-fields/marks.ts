// a stand-in (helper h34-ownacts, round 3): a mark built from a value whose type lean cannot read (plan-kit: declared, not
// installed), numbered by a module counter, holding an instance of a class whose prototype carries a data field. The
// handle's member is a function, the test's literal an object, so the test fails once and its value is re-drawn.
import type { Plan } from 'plan-kit';

let count = 0;

class Spot {
  x: number; y: number;
  constructor(x: number, y: number) { this.x = x; this.y = y; }
}
(Spot.prototype as unknown as { isSpot: boolean }).isSpot = true;

export class Pin {
  u: number;
  constructor(u: number) { this.u = u; }
}
(Pin.prototype as unknown as { isPin: boolean }).isPin = true;

export function markOf(plan: Plan) {
  const id = ++count;
  const kind = plan.kind;
  if (kind && !Array.isArray(kind) && typeof kind !== 'boolean') {
    return { id, of: typeof kind, at: new Spot(0, 0) };
  }
  return { id, of: 'none' };
}

export function pinOf(plan: Plan) {
  const id = ++count;
  const kind = plan.kind;
  if (kind && !Array.isArray(kind) && typeof kind !== 'boolean') {
    return { id, of: typeof kind, at: new Pin(0) };
  }
  return { id, of: 'none' };
}

export function bareOf(plan: Plan) {
  const id = ++count;
  const kind = plan.kind;
  if (kind && !Array.isArray(kind) && typeof kind !== 'boolean') {
    return { id, of: typeof kind };
  }
  return { id, of: 'none' };
}
