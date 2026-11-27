import type { Consumer } from './types';
export function getWorkflowConsumerIds(requirement: { usedBy: Consumer[] }): string[] {
  return requirement.usedBy.filter(({ kind }) => kind === 'workflow').map(({ id }) => id);
}
