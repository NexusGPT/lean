// a top-level unit no export names and no exported caller reaches: its own draws are the test's cases under the export
// the proposal adds (needs.export); a statement behind a conjunction of literal compares the draws never meet together
// is reached by the writer's reach search on the unit's own statements (design/hs-writer-reach.md)
interface Plan { region: string; tier: string; seats: number; trial: boolean }
function quoteFor(plan: Plan): string {
  if (plan.region === 'eu-west' && plan.tier === 'gold' && plan.seats === 12 && !plan.trial) {
    const total = plan.seats * 40;
    return `quote:${total}`;
  }
  return 'list price';
}
export function describeOrder(id: string): string {
  return `order ${id}`;
}
