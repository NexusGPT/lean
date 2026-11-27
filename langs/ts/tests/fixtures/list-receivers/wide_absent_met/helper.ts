import { getWorkflowConsumerIds } from './consumers';
import type { PackageRequirement } from '@scope/api-types';
import type { Consumer } from './types';
export function workflowsBlockedFromPublish(requirements: PackageRequirement[] | undefined, sourceIds: ReadonlySet<string>): Set<string> {
  const blocked = new Set<string>();
  for (const requirement of requirements ?? []) {
    if (!sourceIds.has(requirement.id)) continue;
    for (const sourceWorkflowId of getWorkflowConsumerIds(requirement)) {
      blocked.add(sourceWorkflowId);
    }
  }
  return blocked;
}
export function workflowsWithMissingNodeTypes(missing: { type: string; usedBy: Consumer[] }[]): Set<string> {
  const out = new Set<string>();
  for (const m of missing) for (const c of m.usedBy) out.add(c.id);
  return out;
}
