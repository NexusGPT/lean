import type { Consumer } from './types';
export function getWorkflowConsumerIds(requirement: { usedBy: Consumer[] }): string[] {
  return requirement.usedBy.filter((c) => c.kind === 'workflow').map(({ id }) => id);
}
