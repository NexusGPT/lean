// A unit no parent holds whose branch only a changed input reaches (lane w3d, design/w3d-writer-reach.md): the seeded
// draws hold the unit's literals leaf by leaf, never the three together that one condition tests, so a test from them
// alone leaves the branch's statements uncompleted
export interface Order { code: string; qty: number; tags: string[] }

export function route(order: Order): string {
  if (order.code === 'refund-request' && order.tags.includes('priority-lane') && order.qty === 0) {
    const label = order.tags.length > 1 ? 'bulk' : 'single';
    return `escalate:${label}`;
  }
  if (order.qty < 0) {
    return 'invalid';
  }
  return 'normal';
}
