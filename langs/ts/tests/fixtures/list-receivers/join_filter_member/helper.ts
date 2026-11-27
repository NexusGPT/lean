import { getWorkflowConsumerIds } from './consumers';
import type { Requirement } from './types';
export function workflowsBlockedFromPublish(requirements: Requirement[] | undefined, sourceIds: ReadonlySet<string>): Set<string> {
  const blocked = new Set<string>();
  for (const requirement of requirements ?? []) {
    if (!sourceIds.has(requirement.id)) continue;
    for (const sourceWorkflowId of getWorkflowConsumerIds(requirement)) {
      blocked.add(sourceWorkflowId);
    }
  }
  return blocked;
}
