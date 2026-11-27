import type { Consumer } from './types';
export function getWorkflowConsumerIds(requirement: { usedBy: Consumer[] }): string[] {
  return requirement.usedBy.map(({ id }) => id);
}
